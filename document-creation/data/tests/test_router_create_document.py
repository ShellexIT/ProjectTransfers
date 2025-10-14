import sys
import os
import json
import pytest
from unittest.mock import patch

from routers.create_document import create_document
from fastapi import UploadFile, HTTPException

# This patches the write_log used in the service to avoid side effects during testing
@pytest.fixture(autouse=True)
def patch_write_log():
    with patch("routers.create_document.write_log") as _mock:
        yield _mock

class DummyUploadFile:
    def __init__(self, filename: str):
        self.filename = filename

    async def read(self):
        return b""


# Checks bad json and unsupported file types
@pytest.mark.asyncio
async def test_create_document_invalid_json_raises_400():
    bad_json = "{not: valid}"
    file = DummyUploadFile("template.docx")
    with pytest.raises(HTTPException) as excinfo:
        await create_document(document_name="out", file=file, data=bad_json)
    assert excinfo.value.status_code == 400


# Checks unsupported file types
@pytest.mark.asyncio
async def test_create_document_unsupported_file_type_raises_415():
    good_json = json.dumps({})
    file = DummyUploadFile("template.txt")
    with pytest.raises(HTTPException) as excinfo:
        await create_document(document_name="out", file=file, data=good_json)
    assert excinfo.value.status_code == 415
