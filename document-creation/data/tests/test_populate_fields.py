import sys
import os
import pytest
from unittest.mock import patch
# # Ensure the 'data' directory is on the import path so imports in the service/router work
# sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data")))

from services.populate_fields import populate_fields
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
