from fastapi import APIRouter, HTTPException, File, UploadFile, status
from typing import List
from pydantic import BaseModel
import re
import os
import tempfile
import uuid
import anyio

from log.monitoring import write_log
from docx import Document


router = APIRouter()


class PlaceholdersResponse(BaseModel):
    """Response model for placeholder extraction"""
    placeholders: List[str]
    count: int
    message: str


async def extract_placeholders_from_document(file_content: bytes, filename: str) -> List[str]:
    """
    Extract unique placeholders in format ${placeholder_name} from a Word document.
    Searches in body paragraphs, headers, and footers.
    
    Args:
        file_content: The binary content of the document file
        filename: The name of the file (for logging)
        
    Returns:
        List of unique placeholder names (without ${} wrapper)
        
    Raises:
        HTTPException: If document cannot be parsed
    """
    placeholders_set = set()

    # helper: find placeholders in arbitrary text
    def _add_from_text(text: str):
        if not text:
            return
        for match in re.findall(r'\$\{([^}]+)\}', text):
            placeholders_set.add(match.strip())

    # helper: scan a table object
    def _scan_table(table):
        for row in table.rows:
            for cell in row.cells:
                _add_from_text(cell.text)

    tmp_path = None
    try:
        # create a deterministic temporary path and write asynchronously
        tmp_dir = tempfile.gettempdir()
        tmp_path = os.path.join(tmp_dir, f"sda-{uuid.uuid4().hex}.docx")

        async with await anyio.open_file(tmp_path, "wb") as f:  # write file asynchronously
            await f.write(file_content)

        # Load the document (python-docx operates synchronously)
        doc = Document(tmp_path)
        write_log("INFO", f"Document '{filename}' loaded successfully for placeholder extraction")

        # Scan body paragraphs
        for paragraph in doc.paragraphs:
            _add_from_text(paragraph.text)

        # Scan body tables
        for table in doc.tables:
            _scan_table(table)

        # Scan headers and footers per section
        for section in doc.sections:
            header = section.header
            for paragraph in header.paragraphs:
                _add_from_text(paragraph.text)
            for table in header.tables:
                _scan_table(table)

            footer = section.footer
            for paragraph in footer.paragraphs:
                _add_from_text(paragraph.text)
            for table in footer.tables:
                _scan_table(table)

        placeholders_list = sorted(placeholders_set)
        write_log("INFO", f"Extracted {len(placeholders_list)} unique placeholders from '{filename}': {placeholders_list}")
        return placeholders_list

    except Exception as e:
        write_log("ERROR", f"Failed to extract placeholders from document '{filename}': {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to parse document: {str(e)}"
        )
    finally:
        # Clean up temporary file if created
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass

@router.post("/extract-placeholders", response_model=PlaceholdersResponse)
async def extract_placeholders(file: UploadFile = File(...)):
    """
    Extract unique placeholders from a Word document (.doc or .docx).
    
    Searches for placeholders in the format ${placeholder_name} in:
    - Document body paragraphs
    - Headers
    - Footers
    
    Returns a list of unique placeholder names (without the ${} wrapper).
    
    *Request:*
    - file: Word document file (.doc or .docx) via multipart/form-data
    
    *Response:*
    - placeholders: List of unique placeholder names
    - count: Number of unique placeholders found
    - message: Status message
    """
    # Validate file extension
    filename = os.path.basename(file.filename or "")
    if not filename.lower().endswith(('.doc', '.docx')):
        write_log("ERROR", f"Unsupported file type '{filename}'. Only .doc/.docx accepted.")
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{filename}'. Only .doc/.docx accepted."
        )
    
    # Reject temporary files that start with ~ (e.g., ~$filename.docx created by Microsoft Office)
    if filename.startswith('~'):
        write_log("ERROR", f"Temporary file '{filename}' rejected (starts with ~). These are temporary files created by Microsoft Office and cannot be processed.")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Temporary file '{filename}' cannot be processed. Files starting with '~' are temporary files created by Microsoft Office and should not be uploaded."
        )
    
    # Note: .doc files (old format) may not be fully supported by python-docx
    # This service primarily supports .docx files
    if filename.lower().endswith('.doc'):
        write_log("WARNING", f"File '{filename}' is a .doc file. python-docx primarily supports .docx format.")
    
    try:
        # Read file content
        file_content = await file.read()
        
        if not file_content:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file is empty"
            )
        
        # Extract placeholders
        placeholders = await extract_placeholders_from_document(file_content, filename)
        
        return PlaceholdersResponse(
            placeholders=placeholders,
            count=len(placeholders),
            message=f"Successfully extracted {len(placeholders)} unique placeholder(s) from '{filename}'"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        write_log("ERROR", f"Unexpected error extracting placeholders from '{filename}': {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to extract placeholders: {str(e)}"
        )


