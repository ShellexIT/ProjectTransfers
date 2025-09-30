# Data fetching could be done by installing python and fastapi
FROM python:3.11-slim
# Sets the working directory in the container
WORKDIR /app
# Copies the requirements file into the container at /app
COPY requirements.txt .
# Installs the dependencies from the requirements file
RUN pip install --no-cache-dir -r requirements.txt
# We can keep this copy command
# COPY . /app
# Uvicorn is what serves the FastAPI app
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "5000", "--reload"]