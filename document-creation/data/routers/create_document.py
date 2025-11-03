from fastapi import APIRouter, File, UploadFile, Form, HTTPException, status
from fastapi.responses import FileResponse, JSONResponse
import json
from services.populate_fields import populate_fields
import os
from fastapi import BackgroundTasks

from log.monitoring import write_log


router = APIRouter(prefix="/document")

@router.post("/create")
async def create_document(document_name: str = Form(...), file: UploadFile = File(...), data: str = Form(...)   ):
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
        if not file.filename.endswith(('.docx')):
            write_log("ERROR", f"Unsupported file type '{file.filename}'. Only .docx is accepted.")
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=f"Unsupported file type '{file.filename}'. Only .docx is accepted."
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

        #The file will be deleted after sending it to the user
        background_tasks = BackgroundTasks()
        background_tasks.add_task(os.remove, tmp_file_path)
        write_log("INFO", f"Document created successfully. Scheduling temporary file deletion: {tmp_file_path}")

        return FileResponse(
            path=tmp_file_path,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",  # Correct MIME type
            filename=f"{document_name}.docx",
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