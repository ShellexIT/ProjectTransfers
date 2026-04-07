"""Package for API routers (endpoints) for the data-fetching service.

Keep endpoints modular here; each new endpoint should live in its own module
and register a FastAPI APIRouter which the main app imports.
"""

from .upload import router as upload_router  # noqa: F401
from .templates import router as templates_router  # noqa: F401
from .placeholders import router as placeholders_router  # noqa: F401
from .download import router as download_router  # noqa: F401
from .delete import router as delete_router  # noqa: F401
from .convert_docx import router as convert_router  # noqa: F401
