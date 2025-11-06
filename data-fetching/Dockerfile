# Data fetching FastAPI service with testing support
# Base image
FROM python:3.11-slim AS base

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy source code
COPY . .

# Create non-root user for security
RUN adduser --disabled-password --gecos '' appuser && \
    chown -R appuser:appuser /app
USER appuser


# --- Development Stage ---
FROM base AS dev
EXPOSE 5000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "5000", "--reload"]

# --- Test Stage ---
FROM base AS test
CMD ["python", "-m", "pytest", "-v"]

# For testing, you can override with:
# docker run -it <image> python -m pytest
# docker run -it <image> python -m pytest --cov=app --cov-report=html
# docker run -it <image> python -m pytest tests/unit/
# docker run -it <image> python -m pytest tests/integration/

# --- Production Stage ---
FROM base AS prod
EXPOSE 5000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "5000"]