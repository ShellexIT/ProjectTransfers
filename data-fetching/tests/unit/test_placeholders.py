import tempfile
import os
from fastapi.testclient import TestClient
from docx import Document

from app import app


def _build_docx_bytes(paragraphs=None, header_text=None, footer_text=None):
    """Create an in-memory .docx file and return bytes."""
    paragraphs = paragraphs or []
    with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
        tmp_path = tmp.name

    try:
        doc = Document()
        for p in paragraphs:
            doc.add_paragraph(p)

        if header_text or footer_text:
            section = doc.sections[0]
            if header_text:
                header = section.header
                header.paragraphs[0].text = header_text
            if footer_text:
                footer = section.footer
                footer.paragraphs[0].text = footer_text

        doc.save(tmp_path)

        with open(tmp_path, "rb") as f:
            data = f.read()

        return data
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass


def test_extract_placeholders_happy_path():
    client = TestClient(app)

    doc_bytes = _build_docx_bytes(paragraphs=["Hello ${first_name} ${last_name}", "No placeholder here"], header_text="Header ${hdr}")

    files = {"file": ("test.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}

    response = client.post("/extract-placeholders", files=files)
    assert response.status_code == 200
    data = response.json()
    assert "placeholders" in data
    # should find all three unique placeholders
    assert set(data["placeholders"]) == {"first_name", "last_name", "hdr"}
    assert data["count"] == 3


def test_extract_placeholders_empty_file():
    client = TestClient(app)

    files = {"file": ("empty.docx", b"", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    response = client.post("/extract-placeholders", files=files)
    # empty file should produce a 400 Bad Request
    assert response.status_code == 400


def test_extract_placeholders_unsupported_extension():
    client = TestClient(app)

    # Upload a .txt file - service should reject with 415
    files = {"file": ("bad.txt", b"some text ${x}", "text/plain")}
    response = client.post("/extract-placeholders", files=files)
    assert response.status_code == 415


def test_extract_placeholders_doc_extension_with_docx_content():
    client = TestClient(app)

    # Use a .doc filename but with valid docx bytes - endpoint warns but proceeds
    doc_bytes = _build_docx_bytes(paragraphs=["Value ${v1}"])
    files = {"file": ("fake.doc", doc_bytes, "application/msword")}
    response = client.post("/extract-placeholders", files=files)
    assert response.status_code == 200
    data = response.json()
    assert data["count"] == 1
    assert data["placeholders"] == ["v1"]


def test_extract_placeholders_in_tables_and_footer():
    """Ensure placeholders inside tables and footers/headers are found"""
    client = TestClient(app)

    # Build a docx with a table cell placeholder and footer placeholder
    with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
        tmp_path = tmp.name

    try:
        doc = Document()
        # Add a table with a placeholder in a cell
        table = doc.add_table(rows=1, cols=2)
        table.cell(0, 0).text = "Cell ${table_ph}"
        table.cell(0, 1).text = "Other"

        # Add footer paragraph with placeholder
        section = doc.sections[0]
        footer = section.footer
        # Ensure a paragraph exists
        if not footer.paragraphs:
            footer.add_paragraph()
        footer.paragraphs[0].text = "Footer ${ft}"

        doc.save(tmp_path)

        with open(tmp_path, "rb") as f:
            data = f.read()

        files = {"file": ("tables.docx", data, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
        response = client.post("/extract-placeholders", files=files)
        assert response.status_code == 200
        resp = response.json()
        assert set(resp["placeholders"]) >= {"table_ph", "ft"}
        assert resp["count"] >= 2
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass


def test_extract_placeholders_parse_error_returns_500():
    """Send invalid bytes so python-docx fails; endpoint should return 500"""
    client = TestClient(app)

    files = {"file": ("broken.docx", b"not-a-docx-contents", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    response = client.post("/extract-placeholders", files=files)
    # Depending on parsing error, service should return 500
    assert response.status_code == 500


def test_extract_placeholders_rejects_temporary_files_starting_with_tilde():
    """Test that temporary files starting with ~ are rejected"""
    client = TestClient(app)

    # Create a valid docx file
    doc_bytes = _build_docx_bytes(paragraphs=["Hello ${name}"])

    # Try to upload a temporary file starting with ~ (Microsoft Office temporary file pattern)
    files = {"file": ("~$template.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    response = client.post("/extract-placeholders", files=files)
    
    # Should return 400 Bad Request
    assert response.status_code == 400
    data = response.json()
    # The app.py HTTPException handler returns error in "error" field, not "detail"
    error_message = data.get("error", data.get("detail", ""))
    assert "temporary file" in error_message.lower() or "~" in error_message
    
    # Try another pattern - file starting with ~
    files2 = {"file": ("~temp.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    response2 = client.post("/extract-placeholders", files=files2)
    
    # Should also return 400 Bad Request
    assert response2.status_code == 400
    data2 = response2.json()
    error_message2 = data2.get("error", data2.get("detail", ""))
    assert "temporary file" in error_message2.lower() or "~" in error_message2