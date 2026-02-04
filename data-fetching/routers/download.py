from fastapi import APIRouter, HTTPException, File, UploadFile, Query, status
from fastapi.responses import FileResponse
from typing import Optional
import os

from log.monitoring import write_log

router = APIRouter()


@router.get("/download-doc")
async def download_doc(
    filename: str = Query(..., description="Name of file to download"),
    relative_path: Optional[str] = Query(None, description="Relative path within network drive")
):
    """Download a .doc or .docx file from the network drive.

    Environmental configuration:
    - NETWORK_DRIVE_PATH: path to read files from (defaults to /sharedFiles)
    - MONITORING_LOG_PATH: path to monitoring log file (overridden inside monitoring module)
    """
    # Validate file extension
    filename_clean = os.path.basename(filename)
    if not filename_clean.lower().endswith(('.doc', '.docx')):
        write_log("ERROR", f"Unsupported file type '{filename_clean}'. Only .doc/.docx accepted.")
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{filename_clean}'. Only .doc/.docx accepted."
        )

    # Determine network drive path
    network_drive = os.getenv('NETWORK_DRIVE_PATH', "/sharedFiles")

    # Validate and sanitize relative_path if provided
    target_dir = network_drive
    if relative_path:
        # Reject absolute paths
        if os.path.isabs(relative_path):
            write_log("ERROR", f"Rejected absolute relative_path '{relative_path}' from request")
            raise HTTPException(status_code=400, detail="relative_path must be a relative path")

        # Normalize and prevent path traversal
        norm_rel = os.path.normpath(relative_path)
        parts = norm_rel.split(os.sep)
        if parts and (parts[0] == '..' or '..' in parts):
            write_log("ERROR", f"Rejected path traversal attempt in relative_path '{relative_path}'")
            raise HTTPException(status_code=400, detail="relative_path contains invalid path segments")

        # Build the final target directory inside the network drive
        norm_rel = norm_rel.lstrip('/\\')
        target_dir = os.path.join(network_drive, norm_rel)

    file_path = os.path.join(target_dir, filename_clean)

    # Check if file exists
    if not os.path.exists(file_path):
        write_log("ERROR", f"File not found: '{file_path}'")
        raise HTTPException(status_code=404, detail=f"File '{filename_clean}' not found")

    # Check if it's actually a file (not a directory)
    if not os.path.isfile(file_path):
        write_log("ERROR", f"Path is not a file: '{file_path}'")
        raise HTTPException(status_code=400, detail=f"'{filename_clean}' is not a file")

    write_log("INFO", f"Downloading file '{filename_clean}' from '{file_path}'")

    # Return file as download
    media_type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' if filename_clean.lower().endswith('.docx') else 'application/msword'
    
    return FileResponse(
        path=file_path,
        filename=filename_clean,
        media_type=media_type
    )
