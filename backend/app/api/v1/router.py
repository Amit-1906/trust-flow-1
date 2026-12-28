from fastapi import APIRouter
from app.api.v1.projects import router as projects_router
from app.api.v1.intelligence import router as intelligence_router
from app.api.v1.dna import router as dna_router
from app.api.v1.risk import router as risk_router
from app.api.v1.recovery import router as recovery_router
from app.api.v1.blackbox import router as blackbox_router
from app.api.v1.rescue import router as rescue_router
from app.api.v1.trust import router as trust_router
from app.api.v1.finance import router as finance_router
from app.api.v1.orchestrator import router as orchestrator_router

api_router = APIRouter()
api_router.include_router(projects_router, tags=["projects"])
api_router.include_router(intelligence_router, tags=["intelligence"])
api_router.include_router(dna_router, tags=["project-dna"])
api_router.include_router(risk_router, tags=["failure-radar"])
api_router.include_router(recovery_router, tags=["autonomous-recovery"])
api_router.include_router(blackbox_router, tags=["project-black-box"])
api_router.include_router(rescue_router, tags=["project-rescue-center"])
api_router.include_router(trust_router, tags=["dual-trust-analytics"])
api_router.include_router(finance_router, tags=["financial-protection"])
api_router.include_router(orchestrator_router, tags=["orchestrator-and-twin"])


@api_router.get("/health", tags=["system"])
async def health_check():
    return {
        "status": "ok",
        "service": "trustflow-x-api",
        "version": "1.0.0",
        "ai_engine": "unified_orchestrator_ready",
    }
