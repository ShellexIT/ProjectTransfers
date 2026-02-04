from fastapi import APIRouter, HTTPException, Query
from typing import Optional
import os

from log.monitoring import write_log
from services.template_operations import validate_and_resolve_path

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
    # Validate and resolve the file path (includes all security checks)
    canonical_path = validate_and_resolve_path(filename, relative_path)
    filename_clean = os.path.basename(filename)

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
