import os
import pytest
from unittest.mock import patch, MagicMock, AsyncMock
import tempfile
from routers.create_document import send_document_to_backend, create_document
from fastapi.responses import FileResponse
import json

@pytest.fixture(autouse=True)
def patch_write_log():
    with patch("routers.create_document.write_log") as _mock:
        yield _mock

@pytest.fixture
def mock_request():
    mock_req = MagicMock()
    mock_req.cookies = {}
    return mock_req

class DummyUploadFile:
    def __init__(self, filename: str, content: bytes = b""):
        self.filename = filename
        self._content = content
    async def read(self):
        return self._content

@pytest.mark.asyncio
async def test_send_document_to_backend_success():
    with tempfile.NamedTemporaryFile(suffix=".docx", delete=False) as tmp:
        tmp_path = tmp.name
        tmp.write(b"content")
    
    try:
        mock_response = MagicMock()
        mock_response.status_code = 201
        mock_response.text = "Success"
        
        with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
            mock_post.return_value = mock_response
            
            result = await send_document_to_backend(tmp_path, "doc", 123, {"session": "abc"})
            assert result is True
            mock_post.assert_called_once()
    finally:
        os.remove(tmp_path)

@pytest.mark.asyncio
async def test_send_document_to_backend_mime_types():
    extensions = [".csv", ".xls", ".xlsx"]
    expected_mimes = [
        "text/csv", 
        "application/vnd.ms-excel", 
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    ]
    
    for ext, mime in zip(extensions, expected_mimes):
        with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
            tmp_path = tmp.name
        try:
            mock_response = MagicMock()
            mock_response.status_code = 201
            with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
                mock_post.return_value = mock_response
                await send_document_to_backend(tmp_path, "doc", 123, {})
                
                # Check that mime type was correctly assigned
                args, kwargs = mock_post.call_args
                files = kwargs['files']
                assert files['file'][2] == mime
        finally:
            os.remove(tmp_path)

@pytest.mark.asyncio
async def test_send_document_to_backend_failure():
    with tempfile.NamedTemporaryFile(suffix=".docx", delete=False) as tmp:
        tmp_path = tmp.name
    try:
        mock_response = MagicMock()
        mock_response.status_code = 500
        mock_response.text = "Error"
        with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
            mock_post.return_value = mock_response
            result = await send_document_to_backend(tmp_path, "doc", 123, {})
            assert result is False
    finally:
        os.remove(tmp_path)

@pytest.mark.asyncio
async def test_send_document_to_backend_exception():
    with patch("httpx.AsyncClient.post", side_effect=Exception("Connection error")):
        result = await send_document_to_backend("missing.docx", "doc", 123, {})
        assert result is False

@pytest.mark.asyncio
async def test_create_document_backend_failure_still_returns_file(mock_request):
    # This test ensures line 131 is covered (warning when storage fails)
    good_json = json.dumps({})
    file = DummyUploadFile("template.docx", b"content")
    
    with tempfile.NamedTemporaryFile(suffix=".docx", delete=False) as tmp:
        tmp_path = tmp.name
    
    try:
        with patch("routers.create_document.populate_fields", return_value=tmp_path):
            with patch("routers.create_document.send_document_to_backend", return_value=False) as mock_send:
                # Need to mock os.path.exists for the tmp_file_path check
                with patch("routers.create_document.os.path.exists", return_value=True):
                    response = await create_document(
                        request=mock_request,
                        document_name="out",
                        file=file,
                        data=good_json,
                        userId=123
                    )
                    assert isinstance(response, FileResponse)
                    assert mock_send.called
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
