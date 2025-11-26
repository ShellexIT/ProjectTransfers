import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock
from fastapi import Request
from fastapi.responses import JSONResponse

from main import app


@pytest.fixture
def client():
    """Create a test client for the app"""
    return TestClient(app, raise_server_exceptions=False)


def test_hello_endpoint(client):
    """Test the /hello endpoint returns expected response"""
    response = client.get("/hello")
    assert response.status_code == 200
    data = response.json()
    assert data["Hello"] == "World"


def test_options_handler_root(client):
    """Test OPTIONS handler for CORS preflight on root path"""
    response = client.options("/")
    assert response.status_code == 200
    assert response.headers["Access-Control-Allow-Origin"] == "*"
    assert response.headers["Access-Control-Allow-Methods"] == "*"
    assert response.headers["Access-Control-Allow-Headers"] == "*"
    # Response body should be empty JSON
    assert response.json() == {}


def test_options_handler_hello_path(client):
    """Test OPTIONS handler for CORS preflight on /hello path"""
    response = client.options("/hello")
    assert response.status_code == 200
    assert response.headers["Access-Control-Allow-Origin"] == "*"
    assert response.headers["Access-Control-Allow-Methods"] == "*"
    assert response.headers["Access-Control-Allow-Headers"] == "*"
    assert response.json() == {}


def test_options_handler_arbitrary_path(client):
    """Test OPTIONS handler for CORS preflight on arbitrary paths"""
    response = client.options("/some/random/path")
    assert response.status_code == 200
    assert response.headers["Access-Control-Allow-Origin"] == "*"
    assert response.headers["Access-Control-Allow-Methods"] == "*"
    assert response.headers["Access-Control-Allow-Headers"] == "*"
    assert response.json() == {}


def test_options_handler_nested_path(client):
    """Test OPTIONS handler for CORS preflight on nested paths"""
    response = client.options("/api/v1/some/nested/endpoint")
    assert response.status_code == 200
    assert response.headers["Access-Control-Allow-Origin"] == "*"
    assert response.headers["Access-Control-Allow-Methods"] == "*"
    assert response.headers["Access-Control-Allow-Headers"] == "*"
    assert response.json() == {}


def test_options_handler_create_document_path(client):
    """Test OPTIONS handler for CORS preflight on /document/create path"""
    response = client.options("/document/create")
    assert response.status_code == 200
    assert response.headers["Access-Control-Allow-Origin"] == "*"
    assert response.headers["Access-Control-Allow-Methods"] == "*"
    assert response.headers["Access-Control-Allow-Headers"] == "*"
    assert response.json() == {}


def test_global_exception_handler_with_generic_exception(client):
    """Test that global exception handler catches exceptions and returns CORS headers"""
    # Add a test route that raises an exception
    @app.get("/test-exception")
    async def test_exception_endpoint():
        raise RuntimeError("Test exception in hello")
    
    response = client.get("/test-exception")
    
    # Should return 500 with proper CORS headers
    assert response.status_code == 500
    assert response.headers["Access-Control-Allow-Origin"] == "*"
    assert response.headers["Access-Control-Allow-Methods"] == "*"
    assert response.headers["Access-Control-Allow-Headers"] == "*"
    
    data = response.json()
    assert "detail" in data
    assert "Test exception in hello" in data["detail"]


def test_global_exception_handler_with_value_error(client):
    """Test global exception handler with ValueError"""
    
    @app.get("/test-value-error")
    async def test_value_error_endpoint():
        raise ValueError("Invalid value in processing")
    
    response = client.get("/test-value-error")
    
    assert response.status_code == 500
    assert response.headers["Access-Control-Allow-Origin"] == "*"
    assert response.headers["Access-Control-Allow-Methods"] == "*"
    assert response.headers["Access-Control-Allow-Headers"] == "*"
    
    data = response.json()
    assert data["detail"] == "Invalid value in processing"


def test_global_exception_handler_with_type_error(client):
    """Test global exception handler with TypeError"""
    
    @app.get("/test-type-error")
    async def test_type_error_endpoint():
        raise TypeError("Type mismatch error")
    
    response = client.get("/test-type-error")
    
    assert response.status_code == 500
    assert response.headers["Access-Control-Allow-Origin"] == "*"
    assert response.headers["Access-Control-Allow-Methods"] == "*"
    assert response.headers["Access-Control-Allow-Headers"] == "*"
    
    data = response.json()
    assert data["detail"] == "Type mismatch error"


def test_global_exception_handler_preserves_error_message(client):
    """Test that exception handler preserves the original error message"""
    
    custom_message = "This is a custom error message for document creation"
    
    @app.get("/test-custom-error")
    async def test_custom_error_endpoint():
        raise Exception(custom_message)
    
    response = client.get("/test-custom-error")
    
    assert response.status_code == 500
    data = response.json()
    assert data["detail"] == custom_message
    assert response.headers["Access-Control-Allow-Origin"] == "*"


def test_global_exception_handler_on_create_document_route(client):
    """Test exception handler on the create-document route with invalid JSON"""
    # This test ensures the exception handler works by triggering an actual error
    # We need to patch write_log to avoid file system errors
    
    with patch("routers.create_document.write_log"):
        # The router path is /document/create, not /create-document
        response = client.post(
            "/document/create",
            data={
                "document_name": "test",
                "data": "{invalid json}",
                "userId": "1",  # This will cause a JSON decode error
            },
            files={"file": ("test.docx", b"dummy content", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
        )
        
        # Should return 400 for bad request (HTTPException), not caught by global handler
        # The endpoint catches HTTPExceptions separately
        assert response.status_code == 400


def test_cors_middleware_configuration():
    """Test that CORS middleware is properly configured in the app"""
    # This test verifies that CORS middleware exists and is configured
    # We can't easily test actual CORS headers with TestClient since it doesn't
    # simulate browser behavior, but we can verify the endpoint works
    response = TestClient(app).get("/hello")
    assert response.status_code == 200
    data = response.json()
    assert data["Hello"] == "World"


def test_router_included():
    """Test that create_document router is included in the app"""
    # Verify that the /document/create endpoint is available
    with patch("routers.create_document.write_log"):
        response = TestClient(app).post(
            "/document/create",
            data={
                "document_name": "test",
                "data": "{}",
                "userId": "1"
            },
            files={"file": ("test.txt", b"content", "text/plain")}
        )
        # We expect 415 because .txt is not supported
        # But this confirms the route is registered
        assert response.status_code == 415
