from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.ai import llm_complete, multi_agent_plan, rag_context

router = APIRouter(prefix="/api/ai", tags=["ai"])


class AssistantRequest(BaseModel):
    query: str = Field(min_length=2, max_length=2000)
    language: str = "en"


@router.post("/assistant")
async def assistant(payload: AssistantRequest):
    context = rag_context(payload.query)
    plan = multi_agent_plan(payload.query, context)
    result = await llm_complete(
        plan["prompt"] + (f"\nVerified context:\n{context}" if context else ""),
        "You are JaiRakshak's multilingual flood-management assistant. "
        "Use only verified evidence, identify uncertainty, and never invent live readings.",
    )
    return {
        "workflow": plan["workflow"],
        "language": payload.language,
        "result": result,
        "verified_context_available": bool(context),
    }
