from fastapi import APIRouter, Query
from fastapi.responses import FileResponse
from typing import Optional
import os

from log.monitoring import write_log
from services.template_operations import validate_and_resolve_path

router = APIRouter()


@router.get("/download-doc")
async def download_doc(
    filename: str = Query(..., description="Name of file to download"),
    relative_path: Optional[str] = Query(None, description="Relative path within network drive")
):
    """Download a template file from the network drive.

    Environmental configuration:
    - NETWORK_DRIVE_PATH: path to read files from (defaults to /sharedFiles)
    - MONITORING_LOG_PATH: path to monitoring log file (overridden inside monitoring module)
    """
    # Validate and resolve the file path (includes all security checks)
    canonical_path = validate_and_resolve_path(filename, relative_path)
    filename_clean = os.path.basename(filename)

    write_log("INFO", f"Downloading file '{filename_clean}' from '{canonical_path}'")

    # Return file as download
    ext = filename_clean.lower().split('.')[-1]
    mime_type_map = {
        'csv': 'text/csv',
        'xls': 'application/vnd.ms-excel',
        'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'doc': 'application/msword',
        'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    }
    media_type = mime_type_map.get(ext, 'application/octet-stream')
    
    return FileResponse(
        path=str(canonical_path),
        filename=filename_clean,
        media_type=media_type
    )
