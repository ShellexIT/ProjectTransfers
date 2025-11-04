import sys
import os
import pytest
from unittest.mock import patch
# # Ensure the 'data' directory is on the import path so imports in the service/router work
# sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data")))

from services.populate_fields import populate_fields, _replace_keep_formatting, _scan_table
from fastapi import HTTPException
from docx import Document

# This patches the write_log used in the service to avoid side effects during testing
@pytest.fixture(autouse=True)
def patch_write_log():
    with patch("services.populate_fields.write_log") as _mock:
        yield _mock

class DummyUploadFile:
    def __init__(self, content: bytes, filename: str):
        self._content = content
        self.filename = filename

    async def read(self):
        return self._content


# Checks the positive case
@pytest.mark.asyncio
async def test_populate_fields_replaces_placeholder_and_returns_tmp_path(tmp_path):
    # Create a simple .docx with a placeholder ${name}
    doc = Document()
    doc.add_paragraph("Hello ${name}")
    tmp_doc = tmp_path / "template.docx"
    doc.save(tmp_doc)

    content = tmp_doc.read_bytes()
    upload = DummyUploadFile(content, "template.docx")
    data = {"name": "Alice"}

    result = await populate_fields(upload, data)

    assert isinstance(result, set)
    tmp_file = next(iter(result))
    assert os.path.exists(tmp_file)

    # Verify the placeholder was replaced
    doc2 = Document(tmp_file)
    texts = "\n".join([p.text for p in doc2.paragraphs])
    assert "Alice" in texts

    # Cleanup
    os.remove(tmp_file)

# Checks invalid docx raises HTTPException
@pytest.mark.asyncio
async def test_populate_fields_invalid_doc_raises_http_exception():
    upload = DummyUploadFile(b"not a docx", "bad.docx")
    with pytest.raises(HTTPException) as excinfo:
        await populate_fields(upload, {})
    # service wraps parsing errors as HTTPException with status 500
    assert excinfo.value.status_code == 500


def test_replace_keep_formatting_simple():
    # Create a docx paragraph with runs as "${", "name", "}"
    from docx import Document
    doc = Document()
    para = doc.add_paragraph()
    # Simulate a field split across runs
    para.add_run("${")
    para.add_run("name")
    para.add_run("}")
    para.add_run(" and some more text") # leave this as untouched

    _replace_keep_formatting(para, "${name}", "Alice")
    result_text = "".join(run.text for run in para.runs)
    assert "Alice" in result_text
    assert "${" not in result_text
    assert "name" not in result_text
    assert "}" not in result_text
    assert " and some more text" in result_text

def test_replace_keep_formatting_inline_placeholder():
    # Handles a full placeholder existing in a single run
    doc = Document()
    para = doc.add_paragraph()
    para.add_run("User: ${name} is here")

    _replace_keep_formatting(para, "${name}", "Bob")
    result_text = "".join(run.text for run in para.runs)
    assert "Bob" in result_text
    assert "${name}" not in result_text

def test_scan_table_replaces_in_cells():
    doc = Document()
    table = doc.add_table(1, 1)
    cell = table.cell(0, 0)
    cell.text = "Dear ${name},\nBye"

    _scan_table(table, "${name}", "Sam")
    assert "Sam" in cell.text
    assert "${name}" not in cell.text
    assert "Bye" in cell.text