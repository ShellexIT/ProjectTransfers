from fastapi import APIRouter, HTTPException, Query, status
from typing import Optional
import os

from log.monitoring import write_log

router = APIRouter()


@router.delete("/delete-doc")
async def delete_doc(
    filename: str = Query(..., description="Name of file to delete"),
    relative_path: Optional[str] = Query(None, description="Relative path within network drive")
):
    """Delete a .doc or .docx file from the network drive.

    Environmental configuration:
    - NETWORK_DRIVE_PATH: path to delete files from (defaults to /sharedFiles)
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

    try:
        # Delete the file
        os.remove(file_path)
        write_log("INFO", f"Successfully deleted file '{filename_clean}' from '{file_path}'")
        
        return {
            "message": "deleted",
            "filename": filename_clean,
            "path": file_path
        }
    except Exception as e:
        write_log("ERROR", f"Failed to delete file '{filename_clean}' at '{file_path}': {e}")
        raise HTTPException(status_code=500, detail=f"Failed to delete file: {str(e)}")
