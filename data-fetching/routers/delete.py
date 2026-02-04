from fastapi import APIRouter, HTTPException, Query, status
from typing import Optional
import os
from pathlib import Path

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
    NETWORK_DRIVE = Path(os.getenv('NETWORK_DRIVE_PATH', "/sharedFiles"))

    # Build the file path using pathlib
    if relative_path:
        # Reject absolute paths
        if os.path.isabs(relative_path):
            write_log("ERROR", f"Rejected absolute relative_path '{relative_path}' from request")
            raise HTTPException(status_code=400, detail="relative_path must be a relative path")

        file_path = Path(NETWORK_DRIVE, relative_path, filename_clean)
    else:
        file_path = Path(NETWORK_DRIVE, filename_clean)

    # Resolve to canonical path and validate it's within NETWORK_DRIVE
    canonical_path = file_path.resolve()
    try:
        canonical_path.relative_to(NETWORK_DRIVE.resolve())
    except ValueError:
        write_log("ERROR", f"Rejected path traversal attempt - path is outside target directory: '{file_path}'")
        raise HTTPException(status_code=400, detail="relative_path contains invalid path segments")

    # Check if file exists
    if not canonical_path.exists():
        write_log("ERROR", f"File not found: '{canonical_path}'")
        raise HTTPException(status_code=404, detail=f"File '{filename_clean}' not found")

    # Check if it's actually a file (not a directory)
    if not canonical_path.is_file():
        write_log("ERROR", f"Path is not a file: '{canonical_path}'")
        raise HTTPException(status_code=400, detail=f"'{filename_clean}' is not a file")

    try:
        # Delete the file
        canonical_path.unlink()
        write_log("INFO", f"Successfully deleted file '{filename_clean}' from '{canonical_path}'")
        
        return {
            "message": "deleted",
            "filename": filename_clean,
            "path": str(canonical_path)
        }
    except Exception as e:
        write_log("ERROR", f"Failed to delete file '{filename_clean}' at '{canonical_path}': {e}")
        raise HTTPException(status_code=500, detail=f"Failed to delete file: {str(e)}")
