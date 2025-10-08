#!/bin/bash

# FastAPI Data Fetching Service - Development Script
# This script helps manage the Python virtual environment and common tasks

# Get the directory where this script is located (works for any user)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$SCRIPT_DIR"
VENV_DIR="$PROJECT_DIR/venv"
PYTHON_EXE="$VENV_DIR/bin/python"
PIP_EXE="$VENV_DIR/bin/pip"

# Change to project directory
cd "$PROJECT_DIR"

case "$1" in
    "setup")
        echo "Setting up virtual environment in: $PROJECT_DIR"
        
        # Check if Python3 is available
        if ! command -v python3 &> /dev/null; then
            echo "Error: python3 is not installed or not in PATH"
            exit 1
        fi
        
        # Create virtual environment if it doesn't exist
        if [ ! -d "$VENV_DIR" ]; then
            echo "Creating virtual environment..."
            python3 -m venv venv
        else
            echo "Virtual environment already exists"
        fi
        
        # Check if requirements.txt exists
        if [ ! -f "requirements.txt" ]; then
            echo "Error: requirements.txt not found in $PROJECT_DIR"
            exit 1
        fi
        
        # Install requirements
        echo "Installing dependencies..."
        "$PIP_EXE" install -r requirements.txt
        echo "Setup complete! Virtual environment ready at: $VENV_DIR"
        ;;
    
    "test")
        if [ ! -f "$PYTHON_EXE" ]; then
            echo "Error: Virtual environment not found. Run '$0 setup' first."
            exit 1
        fi
        echo "Running tests..."
        "$PYTHON_EXE" -m pytest -v
        ;;
    
    "test-cov")
        if [ ! -f "$PYTHON_EXE" ]; then
            echo "Error: Virtual environment not found. Run '$0 setup' first."
            exit 1
        fi
        echo "Running tests with coverage..."
        "$PYTHON_EXE" -m pytest --cov=app --cov-report=term --cov-report=html
        echo "Coverage report saved to $PROJECT_DIR/htmlcov/index.html"
        ;;
    
    "run")
        if [ ! -f "$PYTHON_EXE" ]; then
            echo "Error: Virtual environment not found. Run '$0 setup' first."
            exit 1
        fi
        echo "Starting FastAPI server..."
        echo "Server will be available at: http://localhost:5000"
        "$PYTHON_EXE" -m uvicorn main:app --host 0.0.0.0 --port 5000 --reload
        ;;
    
    "shell")
        if [ ! -f "$VENV_DIR/bin/activate" ]; then
            echo "Error: Virtual environment not found. Run '$0 setup' first."
            exit 1
        fi
        echo "Activating virtual environment shell..."
        echo "Project directory: $PROJECT_DIR"
        echo "Run 'deactivate' to exit the virtual environment"
        bash --init-file <(echo "source $VENV_DIR/bin/activate; PS1='(venv) \w $ '")
        ;;
    
    "install")
        if [ -z "$2" ]; then
            echo "Usage: $0 install <package_name>"
            exit 1
        fi
        if [ ! -f "$PIP_EXE" ]; then
            echo "Error: Virtual environment not found. Run '$0 setup' first."
            exit 1
        fi
        echo "Installing $2..."
        "$PIP_EXE" install "$2"
        "$PIP_EXE" freeze > requirements.txt
        echo "Package installed and requirements.txt updated"
        ;;
    
    "clean")
        echo "Cleaning up cache and temporary files..."
        rm -rf __pycache__ .pytest_cache .coverage htmlcov
        find . -name "*.pyc" -delete
        find . -name "__pycache__" -type d -exec rm -rf {} + 2>/dev/null || true
        echo "Cleanup complete"
        ;;
    
    "status")
        echo "=== Development Environment Status ==="
        echo "Project directory: $PROJECT_DIR"
        echo "Virtual environment: $VENV_DIR"
        
        if [ -d "$VENV_DIR" ]; then
            echo "✅ Virtual environment exists"
            if [ -f "$PYTHON_EXE" ]; then
                echo "✅ Python executable found"
                PYTHON_VERSION=$("$PYTHON_EXE" --version 2>&1)
                echo "   Version: $PYTHON_VERSION"
            else
                echo "❌ Python executable not found"
            fi
        else
            echo "❌ Virtual environment not found"
        fi
        
        if [ -f "requirements.txt" ]; then
            echo "✅ requirements.txt found"
            PACKAGE_COUNT=$(wc -l < requirements.txt)
            echo "   Dependencies: $PACKAGE_COUNT packages"
        else
            echo "❌ requirements.txt not found"
        fi
        
        if [ -f "app.py" ]; then
            echo "✅ app.py found"
        else
            echo "❌ app.py not found"
        fi
        
        if [ -d "tests" ]; then
            echo "✅ tests directory found"
            TEST_COUNT=$(find tests -name "test_*.py" | wc -l)
            echo "   Test files: $TEST_COUNT"
        else
            echo "❌ tests directory not found"
        fi
        ;;
    
    "info")
        echo "=== Project Information ==="
        echo "Project: FastAPI Data Fetching Service"
        echo "Location: $PROJECT_DIR"
        echo ""
        echo "Available endpoints (when running):"
        echo "  http://localhost:5000/          - Service info"
        echo "  http://localhost:5000/health    - Health check"
        echo "  http://localhost:5000/data      - Data API"
        echo "  http://localhost:5000/docs      - API documentation"
        echo ""
        echo "Run '$0 status' to check environment setup"
        ;;
    
    *)
        echo "FastAPI Data Fetching Service - Development Helper"
        echo ""
        echo "Usage: $0 <command>"
        echo ""
        echo "Commands:"
        echo "  setup     - Set up virtual environment and install dependencies"
        echo "  test      - Run all tests"
        echo "  test-cov  - Run tests with coverage report"
        echo "  run       - Start the FastAPI development server"
        echo "  shell     - Enter virtual environment shell"
        echo "  install   - Install a new package and update requirements.txt"
        echo "  clean     - Clean up cache and temporary files"
        echo "  status    - Show development environment status"
        echo "  info      - Show project information"
        echo ""
        echo "Examples:"
        echo "  $0 setup              # First time setup"
        echo "  $0 status             # Check environment"
        echo "  $0 test               # Run tests"
        echo "  $0 test-cov           # Run tests with coverage"
        echo "  $0 run                # Start development server"
        echo "  $0 install requests   # Install new package"
        ;;
esac