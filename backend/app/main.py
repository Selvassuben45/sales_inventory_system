from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException
from sqlalchemy.exc import IntegrityError
import json, logging, uuid
from .core import engine, settings

app = FastAPI(title="Sales & Inventory")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def error(req, status, message):
    return JSONResponse(
        {"detail": message, "request_id": req.state.id}, status_code=status
    )


@app.middleware("http")
async def trace(req: Request, call_next):
    req.state.id = uuid.uuid4().hex
    try:
        res = await call_next(req)
    except Exception as exc:
        logging.error(json.dumps(dict(request=req.state.id, error=type(exc).__name__)))
        res = error(req, 500, "Unexpected server error")
    res.headers["X-Request-ID"] = req.state.id
    logging.getLogger("uvicorn.error").info(
        json.dumps(
            dict(request=req.state.id, path=req.url.path, status=res.status_code)
        )
    )
    return res


@app.exception_handler(HTTPException)
async def http(req, e):
    return error(req, e.status_code, e.detail)


@app.exception_handler(RequestValidationError)
async def invalid(req, e):
    return error(
        req, 422, "; ".join(str(i["loc"][-1]) + ": " + i["msg"] for i in e.errors())
    )


@app.exception_handler(IntegrityError)
async def conflict(req, e):
    return error(req, 409, "Duplicate or invalid reference")


@app.get("/health")
def health():
    with engine.connect() as c:
        return {"database": c.exec_driver_sql("SELECT 1").scalar() == 1}


from .auth import api
from . import orders, catalog, reports, shop

app.include_router(api)
