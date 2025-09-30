# We can use here a lightweight Python image with Spire-doc and FastAPI
# Not using slim since I think it was missing some dependencies for Spire-doc
FROM python:3.11 
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "6000", "--reload"]