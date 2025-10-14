from fastapi import FastAPI
from routers import create_document
app = FastAPI()

@app.get("/hello")
def read_hello():
    return {"Hello": "World"}

# Include the router from create_document.py
app.include_router(create_document.router)