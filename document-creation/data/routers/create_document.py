from fastapi import APIRouter, File, UploadFile, Form, HTTPException, status
from fastapi.responses import FileResponse
import json
from services.populate_fields import populate_fields
import os
from fastapi import BackgroundTasks
# In here we have the endpoint to create a document

router = APIRouter(prefix="/document")

@router.post("/create")
async def create_document(document_name: str = Form(...), file: UploadFile = File(...), data: str = Form(...)   ):
    """
    This endpoint accepts:
    - A document name (string) 
    - A document template (.doc, .docx)(via multipart/form-data)
    - A list of placeholders and their values (JSON) (as a string in a form field)
    """

    # Validate the JSON data and parse it
    try:
        data_dict = json.loads(data)
    except json.JSONDecodeError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid JSON format in 'data' field."
        )


    # Validate file type
    if not file.filename.endswith(('.docx')):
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
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Temp file not found"
        )

    #The file will be deleted after sending it to the user
    background_tasks = BackgroundTasks()
    background_tasks.add_task(os.remove, tmp_file_path)

    return FileResponse(
        path=tmp_file_path,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",  # Correct MIME type
        filename=f"{document_name}.docx",
        background=background_tasks
    )