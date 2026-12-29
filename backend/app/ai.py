from pathlib import Path
from typing import Any

import httpx
from langgraph.graph import END, START, StateGraph

from app.config import get_settings


def rag_context(query: str) -> str:
    settings = get_settings()
    root = Path(settings.rag_documents_dir).resolve()
    if not root.exists():
        return ""
    terms = {term.lower() for term in query.split() if len(term) > 3}
    chunks: list[tuple[int, str]] = []
    for path in root.rglob("*"):
        if path.is_file() and path.suffix.lower() in {".txt", ".md"}:
            text = path.read_text(encoding="utf-8", errors="ignore")
            score = sum(term in text.lower() for term in terms)
            if score:
                chunks.append((score, text[:6000]))
    chunks.sort(key=lambda item: item[0], reverse=True)
    return "\n\n".join(text for _, text in chunks[:3])


async def llm_complete(prompt: str, system: str = "") -> dict[str, Any]:
    settings = get_settings()
    if not settings.llm_api_url or not settings.llm_api_key or not settings.llm_model:
        return {
            "available": False,
            "message": "LLM integration is not configured. Set LLM_API_URL, LLM_API_KEY and LLM_MODEL.",
        }
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            settings.llm_api_url,
            headers={"Authorization": f"Bearer {settings.llm_api_key}"},
            json={
                "model": settings.llm_model,
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": prompt},
                ],
            },
        )
        response.raise_for_status()
        data = response.json()
        content = data.get("choices", [{}])[0].get("message", {}).get("content", "")
        return {"available": True, "content": content}


def multi_agent_plan(query: str, context: str) -> dict[str, str]:
    """Route a request through the operational LangGraph workflow."""
    lower = query.lower()
    if any(term in lower for term in ("rain", "forecast", "prediction")):
        workflow = "weather_forecaster"
    elif any(term in lower for term in ("route", "safe", "avoid")):
        workflow = "route_advisor"
    elif any(term in lower for term in ("drain", "waterlogging", "pump")):
        workflow = "drainage_coordinator"
    else:
        workflow = "incident_coordinator"
    state = orchestration_graph.invoke({
        "query": query,
        "context": context,
        "workflow": workflow,
    })
    return state


def route_agent(state: dict) -> dict:
    state["prompt"] = (
        f"Answer only from verified operational context when available. "
        f"User request: {state['query']}"
    )
    return state


orchestration_graph = StateGraph(dict)
orchestration_graph.add_node("route", route_agent)
orchestration_graph.add_edge(START, "route")
orchestration_graph.add_edge("route", END)
orchestration_graph = orchestration_graph.compile()
