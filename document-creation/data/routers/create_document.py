from fastapi import APIRouter, File, UploadFile, Form, HTTPException, status, Request
from fastapi.responses import FileResponse, JSONResponse
import json
from services.populate_fields import populate_fields
import os
from fastapi import BackgroundTasks
import httpx
from typing import Optional
from log.monitoring import write_log
import aiofiles
from typing import Annotated
from fastapi import Form


router = APIRouter(prefix="/document")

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
                ext = os.path.splitext(file_path)[1].lower() or '.docx'
                mime_type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                if ext == '.csv':
                    mime_type = 'text/csv'
                elif ext == '.xls':
                    mime_type = 'application/vnd.ms-excel'
                elif ext == '.xlsx':
                    mime_type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                    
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
previewOnly: Annotated[bool, Form()] = False):
    """
    This endpoint accepts:
    - A document name (string) 
    - A document template (.docx)(via multipart/form-data)
    - A list of placeholders and their values (JSON) (as a string in a form field)
    """
    try:
        write_log("INFO", f"Received request to create document '{document_name}' with template '{file.filename}' and data '{data}'.")

        # Validate the JSON data and parse it
        try:
            data_dict = json.loads(data)
        except json.JSONDecodeError:
            write_log("ERROR", "Invalid JSON format in 'data' field.")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid JSON format in 'data' field."
            )

        # Validate file type
        valid_extensions = ('.docx', '.csv', '.xls', '.xlsx')
        if not file.filename.lower().endswith(valid_extensions):
            write_log("ERROR", f"Unsupported file type '{file.filename}'. Accepts: {', '.join(valid_extensions)}.")
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=f"Unsupported file type '{file.filename}'. Accepts: {', '.join(valid_extensions)}."
            )

        # Process the document and populate fields
        tmp_file_path = await populate_fields(file, data_dict)
        if isinstance(tmp_file_path, set):
            # If populate_fields returns a set, get the first element
            tmp_file_path = next(iter(tmp_file_path), None)

        if not tmp_file_path or not os.path.exists(tmp_file_path):
            write_log("ERROR", "Temporary file not found after processing.")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Temp file not found"
            )

        if not previewOnly:
            # Extract cookies from the request and send to backend
            cookies = dict(request.cookies)
            write_log("INFO", f"Forwarding cookies to backend: {list(cookies.keys())}")

            # Send document to backend for storage (don't fail if storage fails)
            storage_success = await send_document_to_backend(tmp_file_path, document_name, userId, cookies, projectId, parentId)

            if not storage_success:
                write_log("WARNING", "Document not stored in backend.")
        else:
            write_log("INFO", "Preview-only request: skipping backend storage.") 
        

        # The file will be deleted after sending it to the user
        background_tasks = BackgroundTasks()
        background_tasks.add_task(os.remove, tmp_file_path)
        write_log("INFO", f"Document created successfully. Scheduling temporary file deletion: {tmp_file_path}")

        ext = os.path.splitext(file.filename)[1].lower()
        mime_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        if ext == '.csv':
            mime_type = "text/csv"
        elif ext == '.xls':
            mime_type = "application/vnd.ms-excel"
        elif ext == '.xlsx':
            mime_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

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