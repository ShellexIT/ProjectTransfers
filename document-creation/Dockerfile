# We can use here a lightweight Python image with Spire-doc and FastAPI
# Not using slim since I think it was missing some dependencies for Spire-doc
 
FROM python:3.11 AS base
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app


WORKDIR /app
COPY requirements.txt .

# Install dependencies and create non-root user for security
# DV - issue 102 - modified to create monitoring log directory for document-creation
# #246 merged RUN instructions a.i.b. Sonar
RUN pip install --no-cache-dir -r requirements.txt && \
    adduser --disabled-password --gecos '' appuser && \
    chown -R appuser:appuser /app && \
    mkdir -p /monitoring/logs/document-creation && \
    chown -R appuser:appuser /monitoring/logs/document-creation
USER appuser


FROM base AS dev
EXPOSE 6000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "6000", "--reload"]

# Test stage: install the same requirements and run pytest. Use this stage when running tests in CI.
FROM base AS test
# COPY . /app I don't think I need a copy, since the volume will mount the code
# 246, show verbose -v flag so we see what passes and what fails
CMD ["python", "-m", "pytest", "-v"]

# Production stage
FROM base AS prod
EXPOSE 6000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "6000"]