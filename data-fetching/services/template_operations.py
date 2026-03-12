from fastapi import HTTPException, status
from typing import Optional
import os
from pathlib import Path

from log.monitoring import write_log


def validate_and_resolve_path(
    filename: str,
    relative_path: Optional[str] = None
) -> Path:
    """Validate and resolve a file path within the network drive.
    
    This function performs comprehensive validation and security checks:
    - Validates file extension (.doc or .docx)
    - Sanitizes filename to prevent path traversal
    - Rejects absolute paths in relative_path
    - Resolves to canonical path and validates it's within NETWORK_DRIVE
    - Checks file exists and is actually a file (not directory)
    
    Args:
        filename: Name of the file to validate
        relative_path: Optional relative path within network drive
        
    Returns:
        Path: Validated and resolved canonical path
        
    Raises:
        HTTPException: If validation fails at any step
    """
    # Validate file extension
    filename_clean = os.path.basename(filename)
    if not filename_clean.lower().endswith(('.doc', '.docx', '.csv', '.xls', '.xlsx')):
        write_log("ERROR", f"Unsupported file type '{filename_clean}'. Only .doc, .docx, .csv, .xls, and .xlsx are accepted.")
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{filename_clean}'. Only .doc, .docx, .csv, .xls, and .xlsx are accepted."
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

    return canonical_path
