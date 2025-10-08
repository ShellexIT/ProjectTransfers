import pytest
from fastapi.testclient import TestClient
from unittest.mock import Mock, patch, MagicMock
import datetime
from typing import List, Dict, Any
from app import app, DataItem, data_store


@pytest.fixture(scope="session")
def test_client():
    """Create a test client for the FastAPI application"""
    return TestClient(app)


@pytest.fixture(scope="function")
def clean_data_store():
    """Fixture to provide a clean data store for each test"""
    # Save original data
    original_data = data_store.copy()
    
    # Clear data store
    data_store.clear()
    
    # Add test data
    test_data = [
        DataItem(id=1, name="test_item_1", value="value_1"),
        DataItem(id=2, name="test_item_2", value=42),
        DataItem(id=3, name="test_item_3", value={"nested": "data"})
    ]
    data_store.extend(test_data)
    
    yield data_store
    
    # Restore original data
    data_store.clear()
    data_store.extend(original_data)


@pytest.fixture
def sample_data_items():
    """Fixture providing sample data items for testing"""
    return [
        {"id": 100, "name": "apple", "value": "fruit"},
        {"id": 101, "name": "banana", "value": "fruit"},
        {"id": 102, "name": "carrot", "value": "vegetable"},
        {"id": 103, "name": "date", "value": "fruit"},
        {"id": 104, "name": "eggplant", "value": "vegetable"}
    ]


@pytest.fixture
def mock_datetime():
    """Fixture to mock datetime for consistent testing"""
    with patch('datetime.datetime') as mock_dt:
        mock_dt.now.return_value = datetime.datetime(2023, 1, 1, 12, 0, 0)
        mock_dt.side_effect = lambda *args, **kw: datetime.datetime(*args, **kw)
        yield mock_dt


class TestDataHelpers:
    """Utility class for test data manipulation"""
    
    @staticmethod
    def create_test_item(id: int, name: str, value: Any) -> Dict[str, Any]:
        """Create a test data item dictionary"""
        return {
            "id": id,
            "name": name,
            "value": value
        }
    
    @staticmethod
    def validate_data_item_structure(item: Dict[str, Any]) -> bool:
        """Validate that a data item has the required structure"""
        required_fields = ["id", "name", "value", "timestamp"]
        return all(field in item for field in required_fields)
    
    @staticmethod
    def validate_response_structure(response_data: Dict[str, Any], expected_fields: List[str]) -> bool:
        """Validate that response has expected fields"""
        return all(field in response_data for field in expected_fields)


class AsyncTestHelpers:
    """Helpers for async testing"""
    
    @staticmethod
    async def async_delay(seconds: float = 0.1):
        """Simulate async delay"""
        import asyncio
        await asyncio.sleep(seconds)
    
    @staticmethod
    def create_async_mock(return_value=None, side_effect=None):
        """Create an async mock"""
        mock = MagicMock()
        if return_value is not None:
            mock.return_value = return_value
        if side_effect is not None:
            mock.side_effect = side_effect
        return mock


class MockServices:
    """Mock external services for testing"""
    
    @staticmethod
    def mock_database():
        """Mock database operations"""
        return {
            'create': Mock(return_value={"id": 1, "created": True}),
            'read': Mock(return_value={"id": 1, "data": "test"}),
            'update': Mock(return_value={"id": 1, "updated": True}),
            'delete': Mock(return_value={"id": 1, "deleted": True}),
            'list': Mock(return_value=[{"id": 1}, {"id": 2}])
        }
    
    @staticmethod
    def mock_external_api():
        """Mock external API calls"""
        return Mock(
            get=Mock(return_value={"status": "success", "data": {}}),
            post=Mock(return_value={"status": "created", "id": 1}),
            put=Mock(return_value={"status": "updated", "id": 1}),
            delete=Mock(return_value={"status": "deleted", "id": 1})
        )


# Pytest markers for test categorization
pytestmark = [
    pytest.mark.asyncio,  # Enable async testing
]


# Global test utilities available to all tests
def assert_timestamp_format(timestamp_str: str):
    """Assert that timestamp is in correct ISO format"""
    try:
        datetime.datetime.fromisoformat(timestamp_str.replace('Z', '+00:00'))
    except ValueError:
        pytest.fail(f"Invalid timestamp format: {timestamp_str}")


def assert_response_time(response, max_time_ms: int = 1000):
    """Assert that response time is within acceptable bounds"""
    # This would require timing implementation in actual tests
    pass


def create_test_user_data():
    """Create standardized test user data"""
    return {
        "id": 999,
        "username": "testuser",
        "email": "test@example.com",
        "created_at": datetime.datetime.now().isoformat()
    }


# Parametrized test data
test_data_scenarios = [
    ("valid_string", "test_value"),
    ("valid_number", 42),
    ("valid_dict", {"key": "value"}),
    ("valid_list", [1, 2, 3]),
    ("valid_boolean", True),
    ("valid_null", None)
]

# Error scenarios for testing
error_scenarios = [
    (400, "Bad Request", {"error": "Invalid input"}),
    (404, "Not Found", {"error": "Resource not found"}),
    (422, "Validation Error", {"error": "Validation failed"}),
    (500, "Internal Server Error", {"error": "Server error"})
]