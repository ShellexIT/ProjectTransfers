import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock
import datetime
from app import app, data_store, DataItem


class TestAppConfiguration:
    """Test the FastAPI app configuration and setup"""
    
    def test_app_instance(self):
        """Test that app is properly configured"""
        assert app is not None
        assert app.title == "Data Fetching Service"
        assert app.version == "1.0.0"
    
    def test_data_item_model(self):
        """Test DataItem Pydantic model"""
        # Test valid data item creation
        item = DataItem(id=1, name="test", value="test_value")
        assert item.id == 1
        assert item.name == "test"
        assert item.value == "test_value"
        assert isinstance(item.timestamp, datetime.datetime)
    
    def test_data_item_model_validation(self):
        """Test DataItem model validation"""
        # Test missing required fields
        with pytest.raises(ValueError):
            DataItem()
        
        # Test with required fields only
        item = DataItem(id=1, name="test", value="test")
        assert item.id == 1
        assert item.name == "test"


class TestDataOperations:
    """Test data manipulation functions and utilities"""
    
    def setUp(self):
        """Set up test data"""
        self.test_item = DataItem(id=999, name="test_item", value="test_value")
    
    def test_data_store_operations(self):
        """Test operations on the data store"""
        # Save original data store
        original_store = data_store.copy()
        
        try:
            # Clear data store for testing
            data_store.clear()
            
            # Add test item
            test_item = DataItem(id=999, name="test_item", value="test_value")
            data_store.append(test_item)
            
            # Test item exists
            assert len(data_store) == 1
            assert data_store[0].id == 999
            assert data_store[0].name == "test_item"
            
        finally:
            # Restore original data store
            data_store.clear()
            data_store.extend(original_store)
    
    def test_timestamp_generation(self):
        """Test timestamp generation in DataItem"""
        item = DataItem(id=1, name="test", value="test")
        
        # Check that timestamp is a datetime object
        from datetime import datetime
        assert isinstance(item.timestamp, datetime)
        
        # Check that timestamp is recent (within last few seconds)
        import time
        now = datetime.now()
        time_diff = abs((now - item.timestamp).total_seconds())
        assert time_diff < 10  # Should be created within last 10 seconds


class TestUtilityFunctions:
    """Test utility functions and helpers"""
    
    def test_environment_variables(self):
        """Test environment variable handling"""
        import os
        
        # Test default behavior when env var is not set
        env_value = os.getenv("ENVIRONMENT")
        assert env_value in [None, "development", "production", "test"]
    
    def test_data_filtering(self):
        """Test data filtering logic (extracted from endpoints)"""
        test_data = [
            DataItem(id=1, name="apple", value="fruit"),
            DataItem(id=2, name="banana", value="fruit"),
            DataItem(id=3, name="carrot", value="vegetable")
        ]
        
        # Test name filtering logic
        filter_term = "app"
        filtered = [item for item in test_data if filter_term.lower() in item.name.lower()]
        assert len(filtered) == 1
        assert filtered[0].name == "apple"
    
    def test_pagination_logic(self):
        """Test pagination logic (extracted from endpoints)"""
        test_data = [
            DataItem(id=i, name=f"item_{i}", value=f"value_{i}")
            for i in range(10)
        ]
        
        # Test skip logic
        skip = 3
        result = test_data[skip:]
        assert len(result) == 7
        assert result[0].id == 3
        
        # Test limit logic
        limit = 5
        result = test_data[:limit]
        assert len(result) == 5
        assert result[-1].id == 4
        
        # Test combined skip and limit
        result = test_data[skip:][:limit]
        assert len(result) == 5
        assert result[0].id == 3
        assert result[-1].id == 7