# We can use here a lightweight Python image with Spire-doc and FastAPI
#  Image: python:3.11-slim
FROM python@sha256:9358444059ed78e2975ada2c189f1c1a3144a5dab6f35bff8c981afb38946634 AS base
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
    mkdir -p /monitoring/logs/document-creation && \
    chown -R appuser:appuser /monitoring/logs/document-creation
USER appuser


FROM base AS dev
COPY --chown=appuser:appuser data/ /app/
EXPOSE 6000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "6000", "--reload"]

# Test stage: install the same requirements and run pytest. Use this stage when running tests in CI.
FROM base AS test
# COPY . /app I don't think I need a copy, since the volume will mount the code
# 246, show verbose -v flag so we see what passes and what fails
COPY --chown=appuser:appuser data/ /app/
CMD ["python", "-m", "pytest", "-v"]

# Production stage
FROM base AS prod
COPY --chown=appuser:appuser data/ /app/
EXPOSE 6000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "6000"]
