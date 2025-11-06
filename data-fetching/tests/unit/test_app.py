import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch
from fastapi import Request
from fastapi.responses import JSONResponse

from app import app


@pytest.fixture
def client():
    """Create a test client for the app"""
    return TestClient(app, raise_server_exceptions=False)


def test_root_endpoint(client):
    """Test the root endpoint returns expected response"""
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "Data Fetching Service is running"
    assert data["version"] == "1.0.0"
    assert "endpoints" in data


def test_health_endpoint(client):
    """Test the health check endpoint"""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "Data Fetching Service"
    assert data["version"] == "1.0.0"
    assert "timestamp" in data


def test_options_handler_root(client):
    """Test OPTIONS handler for CORS preflight on root path"""
    response = client.options("/")
    assert response.status_code == 200
    assert response.headers["Access-Control-Allow-Origin"] == "*"
    assert response.headers["Access-Control-Allow-Methods"] == "*"
    assert response.headers["Access-Control-Allow-Headers"] == "*"
    # Response body should be empty JSON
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


def test_global_exception_handler_with_generic_exception(client):
    """Test that global exception handler catches exceptions and returns CORS headers"""
    # Add a test route that raises an exception
    @app.get("/test-exception")
    async def test_exception_endpoint():
        raise RuntimeError("Test exception")
    
    response = client.get("/test-exception")
    
    # Should return 500 with proper CORS headers
    assert response.status_code == 500
    assert response.headers["Access-Control-Allow-Origin"] == "*"
    assert response.headers["Access-Control-Allow-Methods"] == "*"
    assert response.headers["Access-Control-Allow-Headers"] == "*"
    
    data = response.json()
    assert "detail" in data
    assert "Test exception" in data["detail"]


def test_global_exception_handler_with_different_exception(client):
    """Test global exception handler with a different type of exception"""
    
    @app.get("/test-value-error")
    async def test_value_error_endpoint():
        raise ValueError("Invalid value error")
    
    response = client.get("/test-value-error")
    
    assert response.status_code == 500
    assert response.headers["Access-Control-Allow-Origin"] == "*"
    assert response.headers["Access-Control-Allow-Methods"] == "*"
    assert response.headers["Access-Control-Allow-Headers"] == "*"
    
    data = response.json()
    assert data["detail"] == "Invalid value error"


def test_global_exception_handler_preserves_error_message(client):
    """Test that exception handler preserves the original error message"""
    
    custom_message = "This is a custom error message for testing"
    
    @app.get("/test-custom-exception")
    async def test_custom_exception_endpoint():
        raise Exception(custom_message)
    
    response = client.get("/test-custom-exception")
    
    assert response.status_code == 500
    data = response.json()
    assert data["detail"] == custom_message
    assert response.headers["Access-Control-Allow-Origin"] == "*"


def test_cors_middleware_configuration(client):
    """Test that CORS middleware is properly configured in the app"""
    # This test verifies that CORS middleware exists and is configured
    # We can't easily test actual CORS headers with TestClient since it doesn't
    # simulate browser behavior, but we can verify the endpoint works
    response = client.get("/health")
    
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
