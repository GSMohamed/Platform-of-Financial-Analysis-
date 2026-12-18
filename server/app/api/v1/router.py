from fastapi import APIRouter

from app.api.v1 import analysis, audit, auth, charts, datasets, financial, reports, users

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(datasets.router)
api_router.include_router(charts.router)
api_router.include_router(analysis.router)
api_router.include_router(financial.router)
api_router.include_router(reports.router)
api_router.include_router(audit.router)
