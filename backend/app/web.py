from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi import HTTPException
from .main import app
from .core import root

dist = root / "frontend" / "dist"
app.mount("/assets", StaticFiles(directory=dist / "assets"))


@app.get("/{path:path}", include_in_schema=False)
def index(path: str):
    if path.startswith("api/"):
        raise HTTPException(404, "Unknown endpoint")
    return FileResponse(dist / "index.html")
