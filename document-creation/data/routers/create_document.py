from fastapi import APIRouter, File, UploadFile, Form, HTTPException, status, Request
from fastapi.responses import FileResponse
import json
from services.populate_fields import populate_fields, apply_replacement_rules
import os
from fastapi import BackgroundTasks
import httpx
from typing import Optional
from log.monitoring import write_log
import aiofiles
from typing import Annotated
import asyncio


class TempUploadFile:
    def __init__(self, filename: str, content: bytes):
        self.filename = filename
        self._content = content

    async def read(self):
        await asyncio.sleep(0)
        return self._content


router = APIRouter(prefix="/document")
DOCX_EXT = '.docx'
VALID_EXTENSIONS = ('.docx', '.csv', '.xls', '.xlsx')


def _resolve_mime_type(filename: str) -> tuple[str, str]:
    ext = os.path.splitext(filename)[1].lower() or DOCX_EXT
    mime_type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    if ext == '.csv':
        mime_type = 'text/csv'
    elif ext == '.xls':
        mime_type = 'application/vnd.ms-excel'
    elif ext == '.xlsx':
        mime_type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    return ext, mime_type


def _parse_payload_data(data: str) -> dict:
    try:
        return json.loads(data)
    except json.JSONDecodeError:
        write_log("ERROR", "Invalid JSON format in 'data' field.")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid JSON format in 'data' field."
        )


def _validate_file_extension(filename: str) -> None:
    if not filename.lower().endswith(VALID_EXTENSIONS):
        write_log("ERROR", f"Unsupported file type '{filename}'. Accepts: {', '.join(VALID_EXTENSIONS)}.")
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{filename}'. Accepts: {', '.join(VALID_EXTENSIONS)}."
        )


def _parse_replacement_rules(replacement_rules_raw: Optional[str]) -> list[dict]:
    if not replacement_rules_raw:
        return []

    try:
        parsed = json.loads(replacement_rules_raw)
        if not isinstance(parsed, list):
            raise ValueError("replacementRules must be an array")

        replacement_rules: list[dict] = []
        for idx, rule in enumerate(parsed):
            if not isinstance(rule, dict):
                raise ValueError(f"replacementRules[{idx}] must be an object")

            from_value = rule.get("from")
            to_value = rule.get("to")
            occurrence_value = rule.get("occurrence", 1)

            if not isinstance(from_value, str) or not from_value.strip():
                raise ValueError(f"replacementRules[{idx}].from must be a non-empty string")
            if not isinstance(to_value, str):
                raise ValueError(f"replacementRules[{idx}].to must be a string")

            occurrence_int = int(occurrence_value)
            if occurrence_int < 1:
                raise ValueError(f"replacementRules[{idx}].occurrence must be >= 1")

            replacement_rules.append({
                "from": from_value,
                "to": to_value,
                "occurrence": occurrence_int,
            })

        return replacement_rules
    except (ValueError, TypeError) as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid replacementRules: {str(err)}"
        )


def _normalize_tmp_file_path(path_or_set):
    if isinstance(path_or_set, set):
        return next(iter(path_or_set), None)
    return path_or_set


async def _build_temp_upload(filename: str, tmp_path: str) -> TempUploadFile:
    async with aiofiles.open(tmp_path, "rb") as replaced_file:
        replaced_content = await replaced_file.read()
    return TempUploadFile(filename, replaced_content)


async def _prepare_file_for_population(file: UploadFile, replacement_rules: list[dict]):
    if not replacement_rules:
        return file, None

    replacement_result = await apply_replacement_rules(file, replacement_rules)
    replacement_tmp_file_path = _normalize_tmp_file_path(replacement_result)
    if not replacement_tmp_file_path or not os.path.exists(replacement_tmp_file_path):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to apply replacement rules"
        )

    return await _build_temp_upload(file.filename, replacement_tmp_file_path), replacement_tmp_file_path


async def _store_document_if_needed(
    request: Request,
    preview_only: bool,
    tmp_file_path: str,
    document_name: str,
    user_id: int,
    project_id: Optional[str],
    parent_id: Optional[str],
) -> None:
    if preview_only:
        write_log("INFO", "Preview-only request: skipping backend storage.")
        return

    cookies = dict(request.cookies)
    write_log("INFO", f"Forwarding cookies to backend: {list(cookies.keys())}")
    storage_success = await send_document_to_backend(
        tmp_file_path,
        document_name,
        user_id,
        cookies,
        project_id,
        parent_id,
    )

    if not storage_success:
        write_log("WARNING", "Document not stored in backend.")

async def send_document_to_backend(
    file_path: str, 
    document_name: str,
    userId: int,
    cookies: dict,
    projectId: Optional[int] = None,
    parentId: Optional[int] = None
) -> bool:
    """Send generated document to backend for storage"""
    try:
        backend_url = os.getenv("BACKEND_URL", "http://sda-back-end:3000")  # Use container name
        
        write_log("INFO", f"Sending document to backend: {backend_url}/api/documents/store")
        write_log("INFO", f"User ID: {userId}")  
        write_log("INFO", f"User ID type: {type(userId)}")  
        write_log("INFO", f"Full cookies being forwarded: {cookies}")
        write_log("INFO", f"Session cookie value: {cookies.get('session', 'NOT FOUND')}")
        
        async with httpx.AsyncClient() as client:
            # Use aiofiles for async file reading
            async with aiofiles.open(file_path, 'rb') as f:
                file_content = await f.read()
                ext, mime_type = _resolve_mime_type(file_path)
                    
                files = {
                    'file': (
                        f'{document_name}{ext}', 
                        file_content, 
                        mime_type
                    )
                }
                data = {'documentName': document_name, 'userId': str(userId)}
                if projectId:
                    data['projectId'] = projectId
                if parentId:
                    data['parentId'] = parentId
                write_log("INFO", f"Data being sent to backend: {data}")
                headers = {"X-Internal-Service": "document-creation-service"}
                response = await client.post(
                    f"{backend_url}/api/documents/store",
                    files=files,
                    data=data,
                    cookies=cookies,  # Forward cookies for session
                    headers=headers,
                    timeout=30.0
                )
                
                if response.status_code == 201:
                    write_log("INFO", f"Document successfully stored in backend: {response.text}")
                    return True
                else:
                    write_log("ERROR", f"Failed to store document in backend. Status: {response.status_code}, Response: {response.text}")
                    return False
                    
    except Exception as e:
        write_log("ERROR", f"Error sending document to backend: {str(e)}")
        return False

@router.post("/create")
async def create_document(request: Request, document_name: Annotated[str, Form(...)], file:  Annotated[UploadFile, File(...)], data: Annotated[str, Form(...)], userId: Annotated[int, Form(...)], projectId: Annotated[Optional[str], Form()] = None, parentId: Annotated[Optional[str], Form()] = None,
preview_only: Annotated[bool, Form(alias="previewOnly")] = False, replacement_rules_raw: Annotated[Optional[str], Form(alias="replacementRules")] = None):
    """
    This endpoint accepts:
    - A document name (string) 
    - A document template (.docx)(via multipart/form-data)
    - A list of placeholders and their values (JSON) (as a string in a form field)
    """
    try:
        write_log("INFO", f"Received request to create document '{document_name}' with template '{file.filename}' and data '{data}'.")
        data_dict = _parse_payload_data(data)
        _validate_file_extension(file.filename)
        replacement_rules = _parse_replacement_rules(replacement_rules_raw)

        replacement_tmp_file_path = None
        try:
            file_to_process, replacement_tmp_file_path = await _prepare_file_for_population(file, replacement_rules)
            tmp_file_path = _normalize_tmp_file_path(await populate_fields(file_to_process, data_dict))
        finally:
            if replacement_tmp_file_path and os.path.exists(replacement_tmp_file_path):
                os.remove(replacement_tmp_file_path)

        if not tmp_file_path or not os.path.exists(tmp_file_path):
            write_log("ERROR", "Temporary file not found after processing.")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Temp file not found"
            )

        await _store_document_if_needed(
            request,
            preview_only,
            tmp_file_path,
            document_name,
            userId,
            projectId,
            parentId,
        )
        

        # The file will be deleted after sending it to the user
        background_tasks = BackgroundTasks()
        background_tasks.add_task(os.remove, tmp_file_path)
        write_log("INFO", f"Document created successfully. Scheduling temporary file deletion: {tmp_file_path}")

        ext, mime_type = _resolve_mime_type(file.filename)

        return FileResponse(
            path=tmp_file_path,
            media_type=mime_type,
            filename=f"{document_name}{ext}",
            background=background_tasks
        )
    except HTTPException:
        # Re-raise HTTP exceptions as-is
        raise
    except Exception as e:
        write_log("ERROR", f"Unexpected error in create_document: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Internal server error: {str(e)}"
        )
