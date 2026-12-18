import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.requests import Request
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.errors import AppError, app_error_handler, unhandled_error_handler
from app.core.logging_conf import setup_logging
from app.core.rate_limit import RateLimitMiddleware
from app.db.base import Base
from app.db.seed import seed_if_empty
from app.db.session import SessionLocal, engine

logger = setup_logging(get_settings().log_level)


def _ensure_sqlite_dir() -> None:
    settings = get_settings()
    if settings.database_url.startswith("sqlite"):
        path = settings.database_url.split("///")[-1]
        if path and path != ":memory:":
            directory = os.path.dirname(path)
            if directory:
                os.makedirs(directory, exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    _ensure_sqlite_dir()
    Base.metadata.create_all(bind=engine)
    if settings.auto_seed:
        db = SessionLocal()
        try:
            if seed_if_empty(db):
                logger.info("Seeded demo users, datasets, charts and a report.")
        finally:
            db.close()
    logger.info("Finance Analyzer API started (env=%s).", settings.env)
    yield
    logger.info("Finance Analyzer API shutting down.")


settings = get_settings()
app = FastAPI(
    title="Finance Analyzer API",
    version="1.0.0",
    description="Role-based financial analysis platform: data lab, chart studio, editable tables, guided analysis paths, financial statements, budget variance and forecasting.",
    lifespan=lifespan,
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
app.add_middleware(RateLimitMiddleware, max_requests=settings.rate_limit_per_minute)

app.add_exception_handler(AppError, app_error_handler)
app.add_exception_handler(Exception, unhandled_error_handler)

app.include_router(api_router, prefix="/api/v1")


@app.get("/health", tags=["system"])
def health():
    return {"status": "ok", "app": settings.app_name, "env": settings.env}
