import tempfile
import os
from fastapi.testclient import TestClient
from docx import Document

import io
import csv
import openpyxl
import xlwt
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


def _build_csv_bytes(content: str):
    return content.encode("utf-8")

def _build_xlsx_bytes(cells: list):
    wb = openpyxl.Workbook()
    ws = wb.active
    for row_idx, row in enumerate(cells, start=1):
        for col_idx, val in enumerate(row, start=1):
            ws.cell(row=row_idx, column=col_idx, value=val)
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()

def _build_xls_bytes(cells: list):
    wb = xlwt.Workbook()
    ws = wb.add_sheet("Sheet 1")
    for row_idx, row in enumerate(cells):
        for col_idx, val in enumerate(row):
            ws.write(row_idx, col_idx, val)
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()

def test_extract_placeholders_csv():
    client = TestClient(app)
    csv_bytes = _build_csv_bytes("Header,${csv_ph1}\nRow,${csv_ph2}")
    files = {"file": ("test.csv", csv_bytes, "text/csv")}
    response = client.post("/extract-placeholders", files=files)
    assert response.status_code == 200
    data = response.json()
    assert set(data["placeholders"]) == {"csv_ph1", "csv_ph2"}
    assert data["count"] == 2

def test_extract_placeholders_xlsx():
    client = TestClient(app)
    xlsx_bytes = _build_xlsx_bytes([["${xlsx_ph1}", "text"], ["${xlsx_ph2}", "${xlsx_ph1}"]])
    files = {"file": ("test.xlsx", xlsx_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
    response = client.post("/extract-placeholders", files=files)
    assert response.status_code == 200
    data = response.json()
    assert set(data["placeholders"]) == {"xlsx_ph1", "xlsx_ph2"}
    assert data["count"] == 2

def test_extract_placeholders_xls():
    client = TestClient(app)
    xls_bytes = _build_xls_bytes([["${xls_ph1}", "text"], ["${xls_ph2}", ""]])
    files = {"file": ("test.xls", xls_bytes, "application/vnd.ms-excel")}
    response = client.post("/extract-placeholders", files=files)
    assert response.status_code == 200
    data = response.json()
    assert set(data["placeholders"]) == {"xls_ph1", "xls_ph2"}
    assert data["count"] == 2


def test_extract_placeholders_csv_no_placeholders():
    """CSV file with no placeholder syntax should return empty list."""
    client = TestClient(app)
    csv_bytes = _build_csv_bytes("Name,Value\nAlice,30")
    files = {"file": ("plain.csv", csv_bytes, "text/csv")}
    response = client.post("/extract-placeholders", files=files)
    assert response.status_code == 200
    data = response.json()
    assert data["placeholders"] == []
    assert data["count"] == 0


def test_extract_placeholders_xlsx_numeric_and_none_cells():
    """XLSX cells with numeric or None values should not cause errors."""
    client = TestClient(app)
    wb = openpyxl.Workbook()
    ws = wb.active
    ws["A1"] = 12345
    ws["A2"] = None
    ws["A3"] = "${numeric_neighbor}"
    out = io.BytesIO()
    wb.save(out)
    xlsx_bytes = out.getvalue()
    files = {"file": ("mixed.xlsx", xlsx_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
    response = client.post("/extract-placeholders", files=files)
    assert response.status_code == 200
    data = response.json()
    assert "numeric_neighbor" in data["placeholders"]


def test_extract_placeholders_xls_no_placeholders():
    """XLS file with no placeholder syntax should return empty list."""
    client = TestClient(app)
    xls_bytes = _build_xls_bytes([["Static text", "More text"]])
    files = {"file": ("static.xls", xls_bytes, "application/vnd.ms-excel")}
    response = client.post("/extract-placeholders", files=files)
    assert response.status_code == 200
    data = response.json()
    assert data["placeholders"] == []
    assert data["count"] == 0


def test_extract_placeholders_csv_multiple_placeholders_same_line():
    """Multiple placeholders on the same CSV line should all be found."""
    client = TestClient(app)
    csv_bytes = _build_csv_bytes("${first},${last},${email}")
    files = {"file": ("multi.csv", csv_bytes, "text/csv")}
    response = client.post("/extract-placeholders", files=files)
    assert response.status_code == 200
    data = response.json()
    assert set(data["placeholders"]) == {"first", "last", "email"}
    assert data["count"] == 3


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


def test_extract_placeholders_preserves_document_order():
    """Placeholders must be returned in first-appearance order, not alphabetically."""
    client = TestClient(app)

    # z_last comes before a_first in the document
    doc_bytes = _build_docx_bytes(paragraphs=["${z_last} then ${a_first}", "${middle}"])
    files = {"file": ("order.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    response = client.post("/extract-placeholders", files=files)

    assert response.status_code == 200
    data = response.json()
    assert data["placeholders"] == ["z_last", "a_first", "middle"]


def test_extract_placeholders_deduplicates_preserving_first_position():
    """A placeholder appearing more than once should only be returned once, at its first position."""
    client = TestClient(app)

    doc_bytes = _build_docx_bytes(paragraphs=["${alpha}", "${beta}", "${alpha} again"])
    files = {"file": ("dedup.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    response = client.post("/extract-placeholders", files=files)

    assert response.status_code == 200
    data = response.json()
    assert data["placeholders"] == ["alpha", "beta"]
    assert data["count"] == 2


def test_extract_placeholders_table_before_paragraph_order():
    """When a table precedes a paragraph, table placeholders should come first."""
    client = TestClient(app)

    with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
        tmp_path = tmp.name

    try:
        doc = Document()
        table = doc.add_table(rows=1, cols=1)
        table.cell(0, 0).text = "${from_table}"
        doc.add_paragraph("${from_paragraph}")
        doc.save(tmp_path)

        with open(tmp_path, "rb") as f:
            data = f.read()

        files = {"file": ("tbl_first.docx", data, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
        response = client.post("/extract-placeholders", files=files)

        assert response.status_code == 200
        resp = response.json()
        assert resp["placeholders"] == ["from_table", "from_paragraph"]
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass


def test_extract_placeholders_in_header_table():
    """Placeholders inside a table that lives in a section header must be extracted."""
    client = TestClient(app)

    with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
        tmp_path = tmp.name

    try:
        doc = Document()
        doc.add_paragraph("Body ${body_ph}")
        section = doc.sections[0]
        header = section.header
        tbl = header.add_table(rows=1, cols=1, width=doc.sections[0].page_width)
        tbl.cell(0, 0).text = "${header_table_ph}"
        doc.save(tmp_path)

        with open(tmp_path, "rb") as f:
            data = f.read()

        files = {"file": ("hdr_table.docx", data, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
        response = client.post("/extract-placeholders", files=files)

        assert response.status_code == 200
        resp = response.json()
        assert "body_ph" in resp["placeholders"]
        assert "header_table_ph" in resp["placeholders"]
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass


def test_extract_placeholders_in_footer_table():
    """Placeholders inside a table that lives in a section footer must be extracted."""
    client = TestClient(app)

    with tempfile.NamedTemporaryFile(delete=False, suffix=".docx") as tmp:
        tmp_path = tmp.name

    try:
        doc = Document()
        doc.add_paragraph("Body ${body_ph}")
        section = doc.sections[0]
        footer = section.footer
        tbl = footer.add_table(rows=1, cols=1, width=doc.sections[0].page_width)
        tbl.cell(0, 0).text = "${footer_table_ph}"
        doc.save(tmp_path)

        with open(tmp_path, "rb") as f:
            data = f.read()

        files = {"file": ("ftr_table.docx", data, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
        response = client.post("/extract-placeholders", files=files)

        assert response.status_code == 200
        resp = response.json()
        assert "body_ph" in resp["placeholders"]
        assert "footer_table_ph" in resp["placeholders"]
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass