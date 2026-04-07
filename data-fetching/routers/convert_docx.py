from fastapi import APIRouter, File, UploadFile, HTTPException
from typing import List, Annotated
from pydantic import BaseModel
from io import BytesIO
import base64
import mammoth
import tempfile
import docx
import os
import shutil
import uuid
import anyio
import re
from log.monitoring import write_log
from copy import deepcopy

# Import the existing placeholder extraction logic
# We might need to refactor placeholders.py to import the function cleanly if not already
from .placeholders import extract_placeholders_from_document

router = APIRouter()

class ConversionResponse(BaseModel):
    body_html: str
    header_html: str
    footer_html: str
    placeholders: List[str]
    message: str

def process_placeholders(html: str) -> str:
    """
    Replaces ${key} with Tiptap-compatible placeholder HTML spans.
    
    Includes all necessary attributes for TipTap to properly parse the placeholder:
    - data-key: The placeholder key
    - data-label: The display label (defaults to key)
    - data-field-type: The field type (defaults to "text")
    - data-required: Whether the field is required (defaults to "true")
    - data-default-value: Default value (defaults to empty string)
    - data-options: JSON array of options (defaults to empty array)
    - data-help-text: Help text (defaults to empty string)
    """
    if not html: return ""

    # Create a replacement function to build the full span with all attributes
    def replace_placeholder(match):
        key = match.group(1)
        return (
            f'<span data-type="placeholder" '
            f'data-key="{key}" '
            f'data-label="{key}" '
            f'data-field-type="text" '
            f'data-required="true" '
            f'data-default-value="" '
            f'data-options="[]" '
            f'data-help-text="">'
            f'${{{key}}}'
            f'</span>'
        )

    return re.sub(r'\$\{([^}]+)\}', replace_placeholder, html)

async def convert_part_to_html(original_doc_path: str, part_type: str) -> str:
    """
    Extracts header or footer from the first section of the document,
    creates a temporary docx with that content, and converts it to HTML using mammoth.
    """
    try:
        doc = docx.Document(original_doc_path)
        if not doc.sections:
            return ""

        section = doc.sections[0]
        part = None

        if part_type == "header":
            part = section.header
        elif part_type == "footer":
            part = section.footer

        if not part:
            return ""

        # Check if empty 
        if not part._element.getchildren():
             return ""

        # Create a new document to act as a container for the part content
        new_doc = docx.Document()
        # Clear any default content in the new document body
        new_doc._body.clear_content()

        # Copy content from the header/footer to the new document body
        # Hdr/Ftr elements contain block level elements like w:p, w:tbl which are valid in w:body
        if part._element is not None:
            for child in part._element.iterchildren():
                # specific check to avoid copying non-content elements if any
                # But usually deeply copying the child is enough
                new_doc._body._element.append(deepcopy(child))

        # Save temp file
        tmp_dir = tempfile.gettempdir()
        tmp_part_path = os.path.join(tmp_dir, f"part-{uuid.uuid4().hex}.docx")
        new_doc.save(tmp_part_path)

        # Convert with mammoth using async file API (async for happy sonar)
        # Read file as bytes first, then wrap in BytesIO for mammoth
        async with await anyio.open_file(tmp_part_path, "rb") as docx_file:
            docx_bytes = await docx_file.read()

        # Configure mammoth to preserve formatting and convert images to base64
        def convert_image_to_base64(image):
            """Convert image to base64 data URI"""
            try:
                with image.open() as image_bytes:
                    encoded = image_bytes.read()
                    b64 = base64.b64encode(encoded).decode('utf-8')
                    content_type = image.content_type or 'image/png'
                    write_log("INFO", f"Converting {part_type} image: type={content_type}, size={len(encoded)} bytes")
                    return {"src": f"data:{content_type};base64,{b64}"}
            except Exception as e:
                write_log("ERROR", f"Failed to convert {part_type} image: {str(e)}")
                return {"src": ""}

        result = mammoth.convert_to_html(
            BytesIO(docx_bytes),
            convert_image=mammoth.images.img_element(convert_image_to_base64),
            include_default_style_map=True,
            include_embedded_style_map=True,
        )
        html = result.value

        # Cleanup
        if os.path.exists(tmp_part_path):
            os.remove(tmp_part_path)

        return html
    except Exception as e:
        write_log("ERROR", f"Failed to convert {part_type}: {str(e)}")
        return ""

@router.post(
    "/convert-template",
    response_model=ConversionResponse,
    responses={
        400: {
            "description": "Invalid file format - only .docx files are supported",
            "content": {
                "application/json": {
                    "example": {"detail": "Only .docx files are supported for template import"}
                }
            }
        },
        500: {
            "description": "Conversion failed due to internal server error",
            "content": {
                "application/json": {
                    "example": {"detail": "Conversion failed: error details"}
                }
            }
        }
    }
)
async def convert_template(file: Annotated[UploadFile, File(...)]):
    """
    Convert a .docx template to HTML format for the template builder.

    Extracts:
    - Body content as HTML
    - Header content as HTML
    - Footer content as HTML
    - Placeholder fields in ${key} format

    Args:
        file: A .docx file to convert

    Returns:
        ConversionResponse with HTML content and extracted placeholders

    Raises:
        HTTPException 400: If file format is not .docx
        HTTPException 500: If conversion fails
    """
    if not file.filename.endswith(".docx"):
        raise HTTPException(status_code=400, detail="Only .docx files are supported for template import")

    tmp_path = None
    try:
        tmp_dir = tempfile.gettempdir()
        tmp_path = os.path.join(tmp_dir, f"upload-{uuid.uuid4().hex}.docx")

        # Save uploaded file
        async with await anyio.open_file(tmp_path, "wb") as f:
            content = await file.read()
            await f.write(content)

        # Extract Placeholders
        # We read the raw content for the existing function
        # But we already have the file on disk, the existing function takes 'bytes'
        # So we use the 'content' variable we just read
        placeholders = await extract_placeholders_from_document(content, file.filename)

        # Convert Body using async file API
        async with await anyio.open_file(tmp_path, "rb") as docx_file:
            docx_bytes = await docx_file.read()

        # Configure mammoth to preserve formatting and convert images to base64
        def convert_image_to_base64(image):
            """Convert image to base64 data URI"""
            try:
                with image.open() as image_bytes:
                    encoded = image_bytes.read()
                    b64 = base64.b64encode(encoded).decode('utf-8')
                    content_type = image.content_type or 'image/png'
                    write_log("INFO", f"Converting image: type={content_type}, size={len(encoded)} bytes")
                    return {"src": f"data:{content_type};base64,{b64}"}
            except Exception as e:
                write_log("ERROR", f"Failed to convert image: {str(e)}")
                return {"src": ""}

        result = mammoth.convert_to_html(
            BytesIO(docx_bytes),
            convert_image=mammoth.images.img_element(convert_image_to_base64),
            include_default_style_map=True,
            include_embedded_style_map=True,
        )
        body_html = process_placeholders(result.value)

        # Convert Header/Footer
        # We use the temp file path
        header_html = process_placeholders(await convert_part_to_html(tmp_path, "header"))
        footer_html = process_placeholders(await convert_part_to_html(tmp_path, "footer"))

        return ConversionResponse(
            body_html=body_html,
            header_html=header_html,
            footer_html=footer_html,
            placeholders=placeholders,
            message="Template imported successfully"
        )

    except Exception as e:
        write_log("ERROR", f"Template conversion failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Conversion failed: {str(e)}")
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)
