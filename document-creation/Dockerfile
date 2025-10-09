# We can use here a lightweight Python image with Spire-doc and FastAPI
# Not using slim since I think it was missing some dependencies for Spire-doc
 
FROM python:3.11 AS base
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

FROM base AS dev
EXPOSE 6000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "6000", "--reload"]

# FROM base AS test
# CMD ["python", "-m", "pytest", "--cov=app", "--cov-report=term", "-v"]