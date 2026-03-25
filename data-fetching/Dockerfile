# Data fetching FastAPI service with testing support
# Base image
# Image python:3.11-slim
FROM python@sha256:9358444059ed78e2975ada2c189f1c1a3144a5dab6f35bff8c981afb38946634 AS base

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app

# Set working directory
WORKDIR /app

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN apt-get update && apt-get install -y --no-install-recommends gcc && \
    pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt && \
    apt-get purge -y --auto-remove gcc && \
    rm -rf /var/lib/apt/lists/*

# Create non-root user for security
RUN adduser --disabled-password --gecos '' appuser
USER appuser


# --- Development Stage ---
FROM base AS dev
COPY --chown=appuser:appuser . .
EXPOSE 5000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "5000", "--reload"]

# --- Test Stage ---
FROM base AS test
COPY --chown=appuser:appuser . .
CMD ["python", "-m", "pytest", "-v"]

# For testing, you can override with:
# docker run -it <image> python -m pytest
# docker run -it <image> python -m pytest --cov=app --cov-report=html
# docker run -it <image> python -m pytest tests/unit/
# docker run -it <image> python -m pytest tests/integration/

# --- Production Stage ---
FROM base AS prod
COPY --chown=appuser:appuser . .
EXPOSE 5000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "5000"]
