import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock
import datetime
import json
from app import app, data_store, DataItem


@pytest.fixture
def client():
    """FastAPI test client fixture"""
    return TestClient(app)


@pytest.fixture
def sample_data_item():
    """Sample data item for testing"""
    return {
        "id": 999,
        "name": "test_item",
        "value": "test_value"
    }


@pytest.fixture
def reset_data_store():
    """Fixture to reset data store after each test"""
    original_data = data_store.copy()
    yield
    data_store.clear()
    data_store.extend(original_data)


class TestRootEndpoint:
    """Test the root endpoint"""
    
    def test_root_endpoint(self, client):
        """Test GET / endpoint"""
        response = client.get("/")
        assert response.status_code == 200
        
        data = response.json()
        assert "message" in data
        assert "version" in data
        assert "timestamp" in data
        assert "endpoints" in data
        assert data["message"] == "Data Fetching Service is running!"
        assert data["version"] == "1.0.0"
        assert isinstance(data["endpoints"], list)
    
    def test_root_endpoint_response_structure(self, client):
        """Test root endpoint response structure"""
        response = client.get("/")
        data = response.json()
        
        required_fields = ["message", "version", "timestamp", "endpoints"]
        for field in required_fields:
            assert field in data, f"Missing required field: {field}"


class TestHealthEndpoint:
    """Test the health check endpoint"""
    
    def test_health_endpoint(self, client):
        """Test GET /health endpoint"""
        response = client.get("/health")
        assert response.status_code == 200
        
        data = response.json()
        assert data["status"] == "healthy"
        assert "uptime" in data
        assert "timestamp" in data
        assert "version" in data
        assert isinstance(data["uptime"], (int, float))
        assert data["uptime"] >= 0
    
    def test_health_endpoint_response_structure(self, client):
        """Test health endpoint response structure"""
        response = client.get("/health")
        data = response.json()
        
        required_fields = ["status", "uptime", "timestamp", "version"]
        for field in required_fields:
            assert field in data


class TestDataEndpoints:
    """Test data manipulation endpoints"""
    
    def test_get_all_data(self, client):
        """Test GET /data endpoint"""
        response = client.get("/data")
        assert response.status_code == 200
        
        data = response.json()
        assert "data" in data
        assert "count" in data
        assert "message" in data
        assert isinstance(data["data"], list)
        assert isinstance(data["count"], int)
        assert data["count"] >= 0
    
    def test_get_data_with_pagination(self, client):
        """Test GET /data with pagination parameters"""
        # Test with limit
        response = client.get("/data?limit=2")
        assert response.status_code == 200
        data = response.json()
        assert len(data["data"]) <= 2
        
        # Test with skip
        response = client.get("/data?skip=1")
        assert response.status_code == 200
        
        # Test with both limit and skip
        response = client.get("/data?limit=1&skip=1")
        assert response.status_code == 200
        data = response.json()
        assert len(data["data"]) <= 1
    
    def test_get_data_with_name_filter(self, client):
        """Test GET /data with name filter"""
        response = client.get("/data?name_filter=sample")
        assert response.status_code == 200
        
        data = response.json()
        # Check that filtered results contain the filter term
        for item in data["data"]:
            assert "sample" in item["name"].lower()
    
    def test_get_data_item_by_id(self, client):
        """Test GET /data/{item_id} endpoint"""
        # Test with existing item (assuming ID 1 exists in sample data)
        response = client.get("/data/1")
        assert response.status_code == 200
        
        data = response.json()
        assert data["id"] == 1
        assert "name" in data
        assert "value" in data
        assert "timestamp" in data
    
    def test_get_nonexistent_data_item(self, client):
        """Test GET /data/{item_id} with non-existent ID"""
        response = client.get("/data/99999")
        assert response.status_code == 404
        
        data = response.json()
        assert "error" in data or "detail" in data
    
    def test_create_data_item(self, client, sample_data_item, reset_data_store):
        """Test POST /data endpoint"""
        response = client.post("/data", json=sample_data_item)
        assert response.status_code == 200
        
        data = response.json()
        assert data["id"] == sample_data_item["id"]
        assert data["name"] == sample_data_item["name"]
        assert data["value"] == sample_data_item["value"]
        assert "timestamp" in data
    
    def test_create_duplicate_data_item(self, client, reset_data_store):
        """Test creating data item with existing ID"""
        # Create first item
        item_data = {"id": 999, "name": "test", "value": "test"}
        response = client.post("/data", json=item_data)
        assert response.status_code == 200
        
        # Try to create duplicate
        response = client.post("/data", json=item_data)
        assert response.status_code == 400
        
        data = response.json()
        assert "error" in data or "detail" in data
    
    def test_update_data_item(self, client, reset_data_store):
        """Test PUT /data/{item_id} endpoint"""
        # First create an item
        item_data = {"id": 999, "name": "original", "value": "original"}
        client.post("/data", json=item_data)
        
        # Update the item
        updated_data = {"id": 999, "name": "updated", "value": "updated"}
        response = client.put("/data/999", json=updated_data)
        assert response.status_code == 200
        
        data = response.json()
        assert data["id"] == 999
        assert data["name"] == "updated"
        assert data["value"] == "updated"
    
    def test_update_nonexistent_data_item(self, client):
        """Test updating non-existent data item"""
        updated_data = {"id": 99999, "name": "updated", "value": "updated"}
        response = client.put("/data/99999", json=updated_data)
        assert response.status_code == 404
    
    def test_delete_data_item(self, client, reset_data_store):
        """Test DELETE /data/{item_id} endpoint"""
        # First create an item
        item_data = {"id": 999, "name": "to_delete", "value": "delete_me"}
        client.post("/data", json=item_data)
        
        # Delete the item
        response = client.delete("/data/999")
        assert response.status_code == 200
        
        data = response.json()
        assert "message" in data
        assert "deleted_item" in data
        
        # Verify item is deleted
        response = client.get("/data/999")
        assert response.status_code == 404
    
    def test_delete_nonexistent_data_item(self, client):
        """Test deleting non-existent data item"""
        response = client.delete("/data/99999")
        assert response.status_code == 404


class TestErrorHandling:
    """Test error handling and edge cases"""
    
    def test_invalid_query_parameters(self, client):
        """Test invalid query parameters"""
        # Test negative limit
        response = client.get("/data?limit=-1")
        assert response.status_code == 422  # Validation error
        
        # Test limit too high
        response = client.get("/data?limit=1000")
        assert response.status_code == 422  # Validation error
        
        # Test negative skip
        response = client.get("/data?skip=-1")
        assert response.status_code == 422  # Validation error
    
    def test_invalid_json_payload(self, client):
        """Test invalid JSON payload"""
        response = client.post(
            "/data",
            data="invalid json",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 422
    
    def test_missing_required_fields(self, client):
        """Test missing required fields in POST request"""
        incomplete_data = {"name": "test"}  # Missing id and value
        response = client.post("/data", json=incomplete_data)
        assert response.status_code == 422
    
    def test_404_handler(self, client):
        """Test 404 handler for non-existent routes"""
        response = client.get("/nonexistent")
        assert response.status_code == 404