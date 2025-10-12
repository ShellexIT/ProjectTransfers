# Python FastAPI Testing Setup

This readme explains how to run unit testing setup for the Python FastAPI data-fetching service.


## Running Tests

### Basic Commands

*** NOTE ***
You may have to create a virtual environment, 
venv , to manage your dependencies.  
*** === ***
```bash
# cd into your directory, replace `you` with your user
cd /home/< you >/Desktop/ShellexDocumentAutomation/data-fetching
python3 -m venv venv # SEE NOTE ABOVE
source venv/bin/activate # SEE NOTE ABOVE
pip install -r requirements.txt

# Run all tests
python -m pytest

# Run tests with verbose output
python -m pytest -v

# Run specific test file
python -m pytest tests/unit/test_app.py

# Run specific test class
python -m pytest tests/integration/test_api.py::TestDataEndpoints

# Run specific test method
python -m pytest tests/integration/test_api.py::TestDataEndpoints::test_get_all_data
```

### Coverage Testing

```bash
# Run tests with coverage
python -m pytest --cov=app

# Generate HTML coverage report
python -m pytest --cov=app --cov-report=html --cov-report=term
# Generate terminal coverage report
python -m pytest --cov=app --cov-report=term

# Set minimum coverage percentage (fail if below threshold)
python -m pytest --cov=app --cov-fail-under=80
```

### Test Categories

```bash
# Run only unit tests
python -m pytest -m unit

# Run only integration tests  
python -m pytest -m integration

# Run only API tests
python -m pytest -m api

# Skip slow tests
python -m pytest -m "not slow"
```

### Docker Testing

```bash
# Build and run tests in Docker
docker build -t data-fetching-test .

# Run all tests
docker run --rm data-fetching-test python -m pytest

# Run with coverage
docker run --rm data-fetching-test python -m pytest --cov=app --cov-report=term

# Run specific test suite
docker run --rm data-fetching-test python -m pytest tests/unit/
```


## Writing Tests

### Unit Tests Example

```python
import pytest
from app import DataItem, data_store

class TestDataOperations:
    def test_data_item_creation(self):
        """Test DataItem model creation"""
        item = DataItem(id=1, name="test", value="test_value")
        assert item.id == 1
        assert item.name == "test"
        assert item.value == "test_value"
    
    def test_data_filtering_logic(self):
        """Test data filtering functionality"""
        test_data = [
            DataItem(id=1, name="apple", value="fruit"),
            DataItem(id=2, name="banana", value="fruit")
        ]
        
        filtered = [item for item in test_data if "app" in item.name.lower()]
        assert len(filtered) == 1
        assert filtered[0].name == "apple"
```

### Integration Tests Example

```python
import pytest
from fastapi.testclient import TestClient
from app import app

@pytest.fixture
def client():
    return TestClient(app)

class TestAPIEndpoints:
    def test_root_endpoint(self, client):
        """Test GET / endpoint"""
        response = client.get("/")
        assert response.status_code == 200
        
        data = response.json()
        assert data["message"] == "Data Fetching Service is running!"
        assert "version" in data
    
    def test_create_data_item(self, client):
        """Test POST /data endpoint"""
        item_data = {
            "id": 999,
            "name": "test_item",
            "value": "test_value"
        }
        
        response = client.post("/data", json=item_data)
        assert response.status_code == 200
        
        data = response.json()
        assert data["id"] == 999
        assert data["name"] == "test_item"
```

### Async Tests Example

```python
import pytest
import httpx

@pytest.mark.asyncio
class TestAsyncOperations:
    async def test_async_endpoint(self):
        """Test async endpoint functionality"""
        async with httpx.AsyncClient(app=app, base_url="http://test") as client:
            response = await client.get("/data")
            assert response.status_code == 200
```

### Using Fixtures

```python
from tests.fixtures.test_fixtures import clean_data_store, sample_data_items

class TestWithFixtures:
    def test_with_clean_data(self, clean_data_store):
        """Test using clean data store fixture"""
        assert len(clean_data_store) == 3  # From fixture setup
    
    def test_with_sample_data(self, sample_data_items):
        """Test using sample data fixture"""
        assert len(sample_data_items) == 5
        assert sample_data_items[0]["name"] == "apple"
```

### Mocking External Dependencies

```python
from unittest.mock import patch, Mock
import pytest

class TestWithMocks:
    @patch('app.external_service_call')
    def test_with_mock(self, mock_service):
        """Test with mocked external service"""
        mock_service.return_value = {"status": "success"}
        
        # Your test code here
        result = some_function_that_calls_external_service()
        assert result["status"] == "success"
        mock_service.assert_called_once()
    
    def test_with_pytest_mock(self, mocker):
        """Test using pytest-mock plugin"""
        mock_db = mocker.patch('app.database.get_connection')
        mock_db.return_value = Mock()
        
        # Your test code here
```


## Configuration

### pytest Configuration (`pyproject.toml`)
- Test discovery patterns
- Coverage settings  
- Async test support
- Custom markers
- Timeout settings

### Environment Variables
Set environment variables for testing:

```python
import os
os.environ["ENVIRONMENT"] = "test"
os.environ["MONGO_DB"] = "mongodb://localhost:.../test_db" # example
```

## Coverage Reports

After running tests with coverage:
- `htmlcov/index.html` - Visual coverage report
- Terminal output shows coverage percentage
- Use `--cov-report=term-missing` to see uncovered lines

## Continuous Integration

Example CI configuration for testing:

```yaml
# .github/workflows/test.yml
name: Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v2
    - name: Set up Python
      uses: actions/setup-python@v2
      with:
        python-version: 3.11
    - name: Install dependencies
      run: |
        pip install -r requirements.txt
    - name: Run tests
      run: |
        python -m pytest --cov=app --cov-report=xml
    - name: Upload coverage
      uses: codecov/codecov-action@v1
```

## Debugging Tests

### Debug Failed Tests
```bash
# Run with detailed output
python -m pytest -vvv

# Drop into debugger on failure
python -m pytest --pdb

# Show local variables in tracebacks
python -m pytest -l

# Run only failed tests from last run
python -m pytest --lf
```

### Performance Testing
```python
import time
import pytest

def test_performance():
    start_time = time.time()
    
    # Your code here
    result = expensive_operation()
    
    end_time = time.time()
    execution_time = end_time - start_time
    
    assert execution_time < 1.0  # Should complete in less than 1 second
    assert result is not None
```

## Adding New Features

When adding new endpoints or features:

1. **Write tests first** (TDD approach)
2. **Test both success and error cases**
3. **Update fixtures** if needed for reusable test data
4. **Add appropriate markers** (`@pytest.mark.unit`, `@pytest.mark.integration`)
5. **Update documentation** with new test examples

## Troubleshooting

### Common Issues

1. **Import errors**: Ensure `PYTHONPATH` includes your app directory
2. **Async test issues**: Use `@pytest.mark.asyncio` for async tests
3. **Fixture scope**: Use appropriate scope (`function`, `class`, `module`, `session`)
4. **Database state**: Use fixtures to reset state between tests

### Debug Commands
```bash
# Verbose output with local variables
python -m pytest -vvv -l

# Stop on first failure
python -m pytest -x

# Run specific test with output
python -m pytest tests/unit/test_app.py::test_specific -s
```

## Next Steps

1. **Install dependencies**: `pip install -r requirements.txt`
2. **Run tests**: `python -m pytest`
3. **Check coverage**: `python -m pytest --cov=app --cov-report=html`
4. **Add your own endpoints and tests**
5. **Integrate with CI/CD pipeline**

The testing setup provides a solid foundation for maintaining code quality and catching regressions as your FastAPI application grows!