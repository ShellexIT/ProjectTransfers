import sys
import os
import json
import pytest
from unittest.mock import patch, MagicMock, AsyncMock
import tempfile

from routers.create_document import create_document
from fastapi import UploadFile, HTTPException
from fastapi.responses import FileResponse

# This patches the write_log used in the service to avoid side effects during testing
@pytest.fixture(autouse=True)
def patch_write_log():
    with patch("routers.create_document.write_log") as _mock:
        yield _mock

# Mock Request fixture for all tests
@pytest.fixture
def mock_request():
    """Create a mock Request object with cookies"""
    mock_req = MagicMock()
    mock_req.cookies = {}
    return mock_req

class DummyUploadFile:
    def __init__(self, filename: str, content: bytes = b""):
        self.filename = filename
        self._content = content

    async def read(self):
        return self._content


# Checks bad json and unsupported file types
@pytest.mark.asyncio
async def test_create_document_invalid_json_raises_400(mock_request):
    bad_json = "{not: valid}"
    file = DummyUploadFile("template.docx")
    with pytest.raises(HTTPException) as excinfo:
        await create_document(request=mock_request, document_name="out", file=file, data=bad_json, userId=123)
    assert excinfo.value.status_code == 400
    assert "Invalid JSON format" in excinfo.value.detail


# Checks unsupported file types
@pytest.mark.asyncio
async def test_create_document_unsupported_file_type_raises_415(mock_request):
    good_json = json.dumps({})
    file = DummyUploadFile("template.txt")
    with pytest.raises(HTTPException) as excinfo:
        await create_document(request=mock_request, document_name="out", file=file, data=good_json, userId=123)
    assert excinfo.value.status_code == 415
    assert "Unsupported file type" in excinfo.value.detail


# Test successful document creation with valid inputs
@pytest.mark.asyncio
async def test_create_document_success(mock_request):
    good_json = json.dumps({"field1": "value1", "field2": "value2"})
    file = DummyUploadFile("template.docx", b"dummy docx content")
    
    # Create a temporary file to simulate the result
    with tempfile.NamedTemporaryFile(mode='w', suffix='.docx', delete=False) as tmp:
        tmp_path = tmp.name
        tmp.write("test content")
    
    try:
        with patch("routers.create_document.populate_fields") as mock_populate:
            mock_populate.return_value = tmp_path
            
            with patch("routers.create_document.os.path.exists") as mock_exists:
                mock_exists.return_value = True
                
                with patch("routers.create_document.send_document_to_backend") as mock_send:
                    mock_send.return_value = True
                    
                    response = await create_document(
                        request=mock_request,
                        document_name="output_doc",
                        file=file,
                        data=good_json,
                        userId=123
                    )
                    
                    # Verify the response is a FileResponse
                    assert isinstance(response, FileResponse)
                    assert response.path == tmp_path
                    assert response.filename == "output_doc.docx"
                    assert response.media_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    
                    # Verify populate_fields was called with correct arguments
                    mock_populate.assert_called_once()
                    call_args = mock_populate.call_args[0]
                    assert call_args[0].filename == "template.docx"
                    assert call_args[1] == {"field1": "value1", "field2": "value2"}
    finally:
        # Clean up the temporary file
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# Test when populate_fields returns a set instead of a string
@pytest.mark.asyncio
async def test_create_document_populate_returns_set(mock_request):
    good_json = json.dumps({"field1": "value1"})
    file = DummyUploadFile("template.docx", b"dummy content")
    
    with tempfile.NamedTemporaryFile(mode='w', suffix='.docx', delete=False) as tmp:
        tmp_path = tmp.name
        tmp.write("test content")
    
    try:
        with patch("routers.create_document.populate_fields") as mock_populate:
            # Return a set instead of a string
            mock_populate.return_value = {tmp_path}
            
            with patch("routers.create_document.os.path.exists") as mock_exists:
                mock_exists.return_value = True
                
                with patch("routers.create_document.send_document_to_backend") as mock_send:
                    mock_send.return_value = True
                    
                    response = await create_document(
                        request=mock_request,
                        document_name="output_doc",
                        file=file,
                        data=good_json,
                        userId=123
                    )
                    
                    assert isinstance(response, FileResponse)
                    assert response.path == tmp_path
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# Test when temporary file is not found after processing
@pytest.mark.asyncio
async def test_create_document_temp_file_not_found_raises_404(mock_request):
    good_json = json.dumps({"field1": "value1"})
    file = DummyUploadFile("template.docx")
    
    with patch("routers.create_document.populate_fields") as mock_populate:
        mock_populate.return_value = "/nonexistent/path/file.docx"
        
        with patch("routers.create_document.os.path.exists") as mock_exists:
            mock_exists.return_value = False
            
            with pytest.raises(HTTPException) as excinfo:
                await create_document(
                    request=mock_request,
                    document_name="output_doc",
                    file=file,
                    data=good_json,
                    userId=123
                )
            
            assert excinfo.value.status_code == 404
            assert "Temp file not found" in excinfo.value.detail


# Test when populate_fields returns None
@pytest.mark.asyncio
async def test_create_document_populate_returns_none_raises_404(mock_request):
    good_json = json.dumps({"field1": "value1"})
    file = DummyUploadFile("template.docx")
    
    with patch("routers.create_document.populate_fields") as mock_populate:
        mock_populate.return_value = None
        
        with pytest.raises(HTTPException) as excinfo:
            await create_document(
                request=mock_request,
                document_name="output_doc",
                file=file,
                data=good_json,
                userId=123
            )
        
        assert excinfo.value.status_code == 404
        assert "Temp file not found" in excinfo.value.detail


# Test when populate_fields raises an unexpected exception
@pytest.mark.asyncio
async def test_create_document_unexpected_error_raises_500(mock_request):
    good_json = json.dumps({"field1": "value1"})
    file = DummyUploadFile("template.docx")
    
    with patch("routers.create_document.populate_fields") as mock_populate:
        mock_populate.side_effect = RuntimeError("Unexpected processing error")
        
        with pytest.raises(HTTPException) as excinfo:
            await create_document(
                request=mock_request,
                document_name="output_doc",
                file=file,
                data=good_json,
                userId=123
            )
        
        assert excinfo.value.status_code == 500
        assert "Internal server error" in excinfo.value.detail
        assert "Unexpected processing error" in excinfo.value.detail


# Test various invalid file extensions
@pytest.mark.asyncio
@pytest.mark.parametrize("filename", [
    "document.pdf",
    "document.doc",
    "document.pptx",
    "document",
    "document.DOCX.txt",
])
async def test_create_document_various_invalid_extensions(mock_request, filename):
    good_json = json.dumps({})
    file = DummyUploadFile(filename)
    
    with pytest.raises(HTTPException) as excinfo:
        await create_document(request=mock_request, document_name="out", file=file, data=good_json, userId=123)
    
    assert excinfo.value.status_code == 415


# Test that csv, xls, xlsx extensions are accepted as valid
@pytest.mark.asyncio
@pytest.mark.parametrize("filename,suffix", [
    ("template.csv", ".csv"),
    ("template.xls", ".xls"),
    ("template.xlsx", ".xlsx"),
])
async def test_create_document_csv_excel_extensions_accepted(mock_request, filename, suffix):
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile(filename, b"dummy content")

    with tempfile.NamedTemporaryFile(mode='wb', suffix=suffix, delete=False) as tmp:
        tmp_path = tmp.name
        tmp.write(b"test")

    try:
        with patch("routers.create_document.populate_fields") as mock_populate:
            mock_populate.return_value = tmp_path

            with patch("routers.create_document.os.path.exists") as mock_exists:
                mock_exists.return_value = True

                with patch("routers.create_document.send_document_to_backend") as mock_send:
                    mock_send.return_value = True

                    response = await create_document(
                        request=mock_request,
                        document_name="output_doc",
                        file=file,
                        data=good_json,
                        userId=123
                    )

                    assert isinstance(response, FileResponse)
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# Test valid JSON with different data structures
@pytest.mark.asyncio
@pytest.mark.parametrize("test_data", [
    {},  # Empty dict
    {"single_field": "value"},
    {"multiple": "fields", "with": "values", "and": "more"},
    {"nested": {"object": "value"}},
    {"array": ["item1", "item2"]},
])
async def test_create_document_various_valid_json(mock_request, test_data):
    good_json = json.dumps(test_data)
    file = DummyUploadFile("template.docx")
    
    with tempfile.NamedTemporaryFile(mode='w', suffix='.docx', delete=False) as tmp:
        tmp_path = tmp.name
        tmp.write("test")
    
    try:
        with patch("routers.create_document.populate_fields") as mock_populate:
            mock_populate.return_value = tmp_path
            
            with patch("routers.create_document.os.path.exists") as mock_exists:
                mock_exists.return_value = True
                
                with patch("routers.create_document.send_document_to_backend") as mock_send:
                    mock_send.return_value = True
                    
                    response = await create_document(
                        request=mock_request,
                        document_name="test_doc",
                        file=file,
                        data=good_json,
                        userId=123
                    )
                    
                    assert isinstance(response, FileResponse)
                    # Verify the data was parsed correctly
                    call_args = mock_populate.call_args[0]
                    assert call_args[1] == test_data
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# Test that HTTPExceptions are re-raised without modification
@pytest.mark.asyncio
async def test_create_document_http_exception_reraised(mock_request):
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile("template.docx")
    
    with patch("routers.create_document.populate_fields") as mock_populate:
        # Simulate an HTTPException being raised in populate_fields
        mock_populate.side_effect = HTTPException(
            status_code=422,
            detail="Custom HTTP error"
        )
        
        with pytest.raises(HTTPException) as excinfo:
            await create_document(
                request=mock_request,
                document_name="output_doc",
                file=file,
                data=good_json,
                userId=123
            )
        
        # Verify the original HTTPException is re-raised unchanged
        assert excinfo.value.status_code == 422
        assert excinfo.value.detail == "Custom HTTP error"


# Test file with .docx extension (case sensitive check)
@pytest.mark.asyncio
async def test_create_document_docx_lowercase_accepted(mock_request):
    good_json = json.dumps({})
    file = DummyUploadFile("template.docx")
    
    with tempfile.NamedTemporaryFile(mode='w', suffix='.docx', delete=False) as tmp:
        tmp_path = tmp.name
        tmp.write("test")
    
    try:
        with patch("routers.create_document.populate_fields") as mock_populate:
            mock_populate.return_value = tmp_path
            
            with patch("routers.create_document.os.path.exists") as mock_exists:
                mock_exists.return_value = True
                
                with patch("routers.create_document.send_document_to_backend") as mock_send:
                    mock_send.return_value = True
                    
                    response = await create_document(
                        request=mock_request,
                        document_name="test",
                        file=file,
                        data=good_json,
                        userId=123
                    )
                    
                    assert isinstance(response, FileResponse)
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# Test that non-HTTP exceptions get wrapped in 500 error
@pytest.mark.asyncio
async def test_create_document_non_http_exception_wrapped(mock_request):
    """Test that non-HTTPException errors are caught and wrapped in 500 error"""
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile("template.docx")
    
    with patch("routers.create_document.populate_fields") as mock_populate:
        # Simulate a generic exception (not HTTPException)
        mock_populate.side_effect = ValueError("Some internal processing error")
        
        with pytest.raises(HTTPException) as excinfo:
            await create_document(
                request=mock_request,
                document_name="output_doc",
                file=file,
                data=good_json,
                userId=123
            )
        
        # Should be wrapped in 500 error
        assert excinfo.value.status_code == 500
        assert "Internal server error" in excinfo.value.detail
        assert "Some internal processing error" in excinfo.value.detail


# Test that KeyError is caught and wrapped
@pytest.mark.asyncio
async def test_create_document_key_error_wrapped(mock_request):
    """Test that KeyError is caught and wrapped in 500 error"""
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile("template.docx")
    
    with patch("routers.create_document.populate_fields") as mock_populate:
        mock_populate.side_effect = KeyError("missing_key")
        
        with pytest.raises(HTTPException) as excinfo:
            await create_document(
                request=mock_request,
                document_name="output_doc",
                file=file,
                data=good_json,
                userId=123
            )
        
        assert excinfo.value.status_code == 500
        assert "Internal server error" in excinfo.value.detail


# Test that TypeError is caught and wrapped
@pytest.mark.asyncio
async def test_create_document_type_error_wrapped(mock_request):
    """Test that TypeError is caught and wrapped in 500 error"""
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile("template.docx")
    
    with patch("routers.create_document.populate_fields") as mock_populate:
        mock_populate.side_effect = TypeError("Invalid type in processing")
        
        with pytest.raises(HTTPException) as excinfo:
            await create_document(
                request=mock_request,
                document_name="output_doc",
                file=file,
                data=good_json,
                userId=123
            )
        
        assert excinfo.value.status_code == 500
        assert "Internal server error" in excinfo.value.detail
        assert "Invalid type in processing" in excinfo.value.detail


# Test HTTPException from validation is re-raised correctly
@pytest.mark.asyncio
async def test_create_document_http_exception_not_wrapped(mock_request):
    """Test that HTTPExceptions are re-raised as-is, not wrapped"""
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile("template.docx")
    
    custom_detail = "Custom validation error"
    with patch("routers.create_document.populate_fields") as mock_populate:
        # Raise an HTTPException with a custom status code
        mock_populate.side_effect = HTTPException(
            status_code=403,
            detail=custom_detail
        )
        
        with pytest.raises(HTTPException) as excinfo:
            await create_document(
                request=mock_request,
                document_name="output_doc",
                file=file,
                data=good_json,
                userId=123
            )
        
        # The exception should be re-raised unchanged
        assert excinfo.value.status_code == 403
        assert excinfo.value.detail == custom_detail


# Test exception during os.path.exists check
@pytest.mark.asyncio
async def test_create_document_os_error_wrapped(mock_request):
    """Test that OS errors during file checking are caught and wrapped"""
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile("template.docx")
    
    with patch("routers.create_document.populate_fields") as mock_populate:
        mock_populate.return_value = "/some/path.docx"
        
        with patch("routers.create_document.os.path.exists") as mock_exists:
            # Simulate an OS error
            mock_exists.side_effect = OSError("Permission denied")
            
            with pytest.raises(HTTPException) as excinfo:
                await create_document(
                    request=mock_request,
                    document_name="output_doc",
                    file=file,
                    data=good_json,
                    userId=123
                )
            
            assert excinfo.value.status_code == 500
            assert "Internal server error" in excinfo.value.detail
            assert "Permission denied" in excinfo.value.detail

# Test document is not sent to backend when previewOnly is True
@pytest.mark.asyncio
async def test_create_document_preview_only_skips_backend_storage(mock_request):
    good_json = json.dumps({"date": "2026-03-03"})
    file = DummyUploadFile("template.docx", b"dummy docx content")

    with tempfile.NamedTemporaryFile(mode='w', suffix='.docx', delete=False) as tmp:
        tmp_path = tmp.name
        tmp.write("test content")

    try:
        with patch("routers.create_document.populate_fields") as mock_populate:
            mock_populate.return_value = tmp_path

            with patch("routers.create_document.os.path.exists") as mock_exists:
                mock_exists.return_value = True

                with patch("routers.create_document.send_document_to_backend") as mock_send:
                    mock_send.return_value = True

                    response = await create_document(
                        request=mock_request,
                        document_name="test_doc",
                        file=file,
                        data=good_json,
                        userId=123,
                        preview_only=True  
                    )

                    assert isinstance(response, FileResponse)
                    assert response.path == tmp_path
                    
                    
                    mock_send.assert_not_called()

    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


@pytest.mark.asyncio
async def test_create_document_applies_replacement_rules_before_populate(mock_request):
    good_json = json.dumps({"field": "value"})
    replacement_rules = json.dumps([
        {"from": "Client Name", "to": "${client_name}", "occurrence": 1}
    ])
    file = DummyUploadFile("template.docx", b"dummy docx content")

    with tempfile.NamedTemporaryFile(mode='wb', suffix='.docx', delete=False) as replaced_tmp:
        replaced_tmp_path = replaced_tmp.name
        replaced_tmp.write(b"intermediate content")

    with tempfile.NamedTemporaryFile(mode='wb', suffix='.docx', delete=False) as output_tmp:
        output_tmp_path = output_tmp.name
        output_tmp.write(b"final content")

    try:
        with patch("routers.create_document.apply_replacement_rules") as mock_apply:
            mock_apply.return_value = {replaced_tmp_path}

            with patch("routers.create_document.populate_fields") as mock_populate:
                mock_populate.return_value = output_tmp_path

                with patch("routers.create_document.os.path.exists") as mock_exists:
                    mock_exists.return_value = True

                    with patch("routers.create_document.send_document_to_backend") as mock_send:
                        mock_send.return_value = True

                        response = await create_document(
                            request=mock_request,
                            document_name="output_doc",
                            file=file,
                            data=good_json,
                            userId=123,
                            replacement_rules_raw=replacement_rules,
                        )

                        assert isinstance(response, FileResponse)
                        assert response.path == output_tmp_path

                        mock_apply.assert_called_once()
                        apply_args = mock_apply.call_args[0]
                        assert apply_args[1] == [{"from": "Client Name", "to": "${client_name}", "occurrence": 1}]

                        mock_populate.assert_called_once()
                        populate_upload = mock_populate.call_args[0][0]
                        assert getattr(populate_upload, "filename", "") == "template.docx"

    finally:
        if os.path.exists(replaced_tmp_path):
            os.remove(replaced_tmp_path)
        if os.path.exists(output_tmp_path):
            os.remove(output_tmp_path)


@pytest.mark.asyncio
async def test_create_document_invalid_replacement_rules_raises_400(mock_request):
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile("template.docx", b"dummy docx content")

    with pytest.raises(HTTPException) as excinfo:
        await create_document(
            request=mock_request,
            document_name="output_doc",
            file=file,
            data=good_json,
            userId=123,
            replacement_rules_raw="{invalid-json",
        )

    assert excinfo.value.status_code == 400
    assert "Invalid replacementRules" in excinfo.value.detail


@pytest.mark.asyncio
async def test_create_document_replacement_rules_occurrence_string_is_coerced_to_int(mock_request):
    good_json = json.dumps({"field": "value"})
    replacement_rules = json.dumps([
        {"from": "Client Name", "to": "${client_name}", "occurrence": "2"}
    ])
    file = DummyUploadFile("template.docx", b"dummy docx content")

    with tempfile.NamedTemporaryFile(mode='wb', suffix='.docx', delete=False) as replaced_tmp:
        replaced_tmp_path = replaced_tmp.name
        replaced_tmp.write(b"intermediate")

    with tempfile.NamedTemporaryFile(mode='wb', suffix='.docx', delete=False) as output_tmp:
        output_tmp_path = output_tmp.name
        output_tmp.write(b"final")

    try:
        with patch("routers.create_document.apply_replacement_rules") as mock_apply:
            mock_apply.return_value = {replaced_tmp_path}
            with patch("routers.create_document.populate_fields") as mock_populate:
                mock_populate.return_value = output_tmp_path
                with patch("routers.create_document.send_document_to_backend") as mock_send:
                    mock_send.return_value = True

                    await create_document(
                        request=mock_request,
                        document_name="output_doc",
                        file=file,
                        data=good_json,
                        userId=123,
                        replacement_rules_raw=replacement_rules,
                    )

                    parsed_rules = mock_apply.call_args[0][1]
                    assert parsed_rules == [{"from": "Client Name", "to": "${client_name}", "occurrence": 2}]
    finally:
        if os.path.exists(replaced_tmp_path):
            os.remove(replaced_tmp_path)
        if os.path.exists(output_tmp_path):
            os.remove(output_tmp_path)


@pytest.mark.asyncio
async def test_create_document_replacement_rules_empty_array_skips_apply(mock_request):
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile("template.docx", b"dummy docx content")

    with tempfile.NamedTemporaryFile(mode='wb', suffix='.docx', delete=False) as output_tmp:
        output_tmp_path = output_tmp.name
        output_tmp.write(b"final")

    try:
        with patch("routers.create_document.apply_replacement_rules") as mock_apply:
            with patch("routers.create_document.populate_fields") as mock_populate:
                mock_populate.return_value = output_tmp_path
                with patch("routers.create_document.send_document_to_backend") as mock_send:
                    mock_send.return_value = True

                    response = await create_document(
                        request=mock_request,
                        document_name="output_doc",
                        file=file,
                        data=good_json,
                        userId=123,
                        replacement_rules_raw="[]",
                    )

                    assert isinstance(response, FileResponse)
                    mock_apply.assert_not_called()
                    assert mock_populate.call_args[0][0].filename == "template.docx"
    finally:
        if os.path.exists(output_tmp_path):
            os.remove(output_tmp_path)


@pytest.mark.asyncio
async def test_create_document_replacement_rules_apply_returns_string_path(mock_request):
    good_json = json.dumps({"field": "value"})
    replacement_rules = json.dumps([
        {"from": "Client Name", "to": "${client_name}", "occurrence": 1}
    ])
    file = DummyUploadFile("template.docx", b"dummy docx content")

    with tempfile.NamedTemporaryFile(mode='wb', suffix='.docx', delete=False) as replaced_tmp:
        replaced_tmp_path = replaced_tmp.name
        replaced_tmp.write(b"intermediate")

    with tempfile.NamedTemporaryFile(mode='wb', suffix='.docx', delete=False) as output_tmp:
        output_tmp_path = output_tmp.name
        output_tmp.write(b"final")

    try:
        with patch("routers.create_document.apply_replacement_rules") as mock_apply:
            mock_apply.return_value = replaced_tmp_path
            with patch("routers.create_document.populate_fields") as mock_populate:
                mock_populate.return_value = output_tmp_path
                with patch("routers.create_document.send_document_to_backend") as mock_send:
                    mock_send.return_value = True

                    response = await create_document(
                        request=mock_request,
                        document_name="output_doc",
                        file=file,
                        data=good_json,
                        userId=123,
                        replacement_rules_raw=replacement_rules,
                    )

                    assert isinstance(response, FileResponse)
                    mock_apply.assert_called_once()
    finally:
        if os.path.exists(replaced_tmp_path):
            os.remove(replaced_tmp_path)
        if os.path.exists(output_tmp_path):
            os.remove(output_tmp_path)


@pytest.mark.asyncio
async def test_create_document_replacement_rules_invalid_occurrence_type_raises_400(mock_request):
    good_json = json.dumps({"field": "value"})
    replacement_rules = json.dumps([
        {"from": "Client Name", "to": "${client_name}", "occurrence": "abc"}
    ])
    file = DummyUploadFile("template.docx", b"dummy docx content")

    with pytest.raises(HTTPException) as excinfo:
        await create_document(
            request=mock_request,
            document_name="output_doc",
            file=file,
            data=good_json,
            userId=123,
            replacement_rules_raw=replacement_rules,
        )

    assert excinfo.value.status_code == 400
    assert "Invalid replacementRules" in excinfo.value.detail


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "replacement_rules",
    [
        json.dumps({"from": "x"}),
        json.dumps(["not-an-object"]),
        json.dumps([{"from": "", "to": "x", "occurrence": 1}]),
        json.dumps([{"from": "a", "to": 123, "occurrence": 1}]),
        json.dumps([{"from": "a", "to": "b", "occurrence": 0}]),
    ],
)
async def test_create_document_replacement_rules_validation_errors(mock_request, replacement_rules):
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile("template.docx", b"dummy docx content")

    with pytest.raises(HTTPException) as excinfo:
        await create_document(
            request=mock_request,
            document_name="output_doc",
            file=file,
            data=good_json,
            userId=123,
            replacement_rules_raw=replacement_rules,
        )

    assert excinfo.value.status_code == 400
    assert "Invalid replacementRules" in excinfo.value.detail


@pytest.mark.asyncio
async def test_create_document_replacement_rules_missing_temp_file_raises_500(mock_request):
    good_json = json.dumps({"field": "value"})
    replacement_rules = json.dumps([{"from": "A", "to": "B", "occurrence": 1}])
    file = DummyUploadFile("template.docx", b"dummy")

    with patch("routers.create_document.apply_replacement_rules") as mock_apply:
        mock_apply.return_value = {"/tmp/does-not-exist.docx"}

        with patch("routers.create_document.os.path.exists", return_value=False):
            with pytest.raises(HTTPException) as excinfo:
                await create_document(
                    request=mock_request,
                    document_name="output_doc",
                    file=file,
                    data=good_json,
                    userId=123,
                    replacement_rules_raw=replacement_rules,
                )

    assert excinfo.value.status_code == 500
    assert "Failed to apply replacement rules" in excinfo.value.detail


@pytest.mark.asyncio
async def test_create_document_replacement_rules_http_exception_reraised(mock_request):
    good_json = json.dumps({"field": "value"})
    replacement_rules = json.dumps([{"from": "A", "to": "B", "occurrence": 1}])
    file = DummyUploadFile("template.docx", b"dummy")

    with patch("routers.create_document.apply_replacement_rules") as mock_apply:
        mock_apply.side_effect = HTTPException(status_code=415, detail="Replacement rules are only supported")

        with pytest.raises(HTTPException) as excinfo:
            await create_document(
                request=mock_request,
                document_name="output_doc",
                file=file,
                data=good_json,
                userId=123,
                replacement_rules_raw=replacement_rules,
            )

    assert excinfo.value.status_code == 415


@pytest.mark.asyncio
async def test_create_document_replacement_temp_file_cleaned_up(mock_request):
    good_json = json.dumps({"field": "value"})
    replacement_rules = json.dumps([{"from": "A", "to": "B", "occurrence": 1}])
    file = DummyUploadFile("template.docx", b"dummy")

    with tempfile.NamedTemporaryFile(mode='wb', suffix='.docx', delete=False) as replaced_tmp:
        replaced_tmp_path = replaced_tmp.name
        replaced_tmp.write(b"replaced")

    with tempfile.NamedTemporaryFile(mode='wb', suffix='.docx', delete=False) as output_tmp:
        output_tmp_path = output_tmp.name
        output_tmp.write(b"final")

    try:
        with patch("routers.create_document.apply_replacement_rules") as mock_apply:
            mock_apply.return_value = {replaced_tmp_path}

            with patch("routers.create_document.populate_fields") as mock_populate:
                mock_populate.return_value = output_tmp_path

                with patch("routers.create_document.os.remove") as mock_remove:
                    response = await create_document(
                        request=mock_request,
                        document_name="output_doc",
                        file=file,
                        data=good_json,
                        userId=123,
                        preview_only=True,
                        replacement_rules_raw=replacement_rules,
                    )

                    assert isinstance(response, FileResponse)
                    mock_remove.assert_any_call(replaced_tmp_path)
    finally:
        if os.path.exists(replaced_tmp_path):
            os.remove(replaced_tmp_path)
        if os.path.exists(output_tmp_path):
            os.remove(output_tmp_path)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "filename,suffix,expected_media",
    [
        ("template.csv", ".csv", "text/csv"),
        ("template.xls", ".xls", "application/vnd.ms-excel"),
        ("template.xlsx", ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    ],
)
async def test_create_document_response_media_type_by_extension(
    mock_request,
    filename,
    suffix,
    expected_media,
):
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile(filename, b"dummy")

    with tempfile.NamedTemporaryFile(mode='wb', suffix=suffix, delete=False) as output_tmp:
        output_tmp_path = output_tmp.name
        output_tmp.write(b"final")

    try:
        with patch("routers.create_document.populate_fields") as mock_populate:
            mock_populate.return_value = output_tmp_path

            with patch("routers.create_document.send_document_to_backend") as mock_send:
                mock_send.return_value = True
                response = await create_document(
                    request=mock_request,
                    document_name="output_doc",
                    file=file,
                    data=good_json,
                    userId=123,
                )

        assert isinstance(response, FileResponse)
        assert response.media_type == expected_media
        assert response.filename == f"output_doc{suffix}"
    finally:
        if os.path.exists(output_tmp_path):
            os.remove(output_tmp_path)


@pytest.mark.asyncio
async def test_create_document_forwards_project_and_parent_ids(mock_request):
    good_json = json.dumps({"field": "value"})
    file = DummyUploadFile("template.docx", b"dummy")

    with tempfile.NamedTemporaryFile(mode='wb', suffix='.docx', delete=False) as output_tmp:
        output_tmp_path = output_tmp.name
        output_tmp.write(b"final")

    try:
        with patch("routers.create_document.populate_fields") as mock_populate:
            mock_populate.return_value = output_tmp_path

            with patch("routers.create_document.send_document_to_backend") as mock_send:
                mock_send.return_value = True
                await create_document(
                    request=mock_request,
                    document_name="output_doc",
                    file=file,
                    data=good_json,
                    userId=123,
                    projectId="42",
                    parentId="7",
                )

        send_args = mock_send.call_args[0]
        assert send_args[4] == "42"
        assert send_args[5] == "7"
    finally:
        if os.path.exists(output_tmp_path):
            os.remove(output_tmp_path)
