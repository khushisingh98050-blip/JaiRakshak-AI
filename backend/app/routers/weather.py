from fastapi import APIRouter, HTTPException, Query

import httpx

from app.config import get_settings

router = APIRouter(prefix="/api/weather", tags=["weather"])


@router.get("/live")
async def live_weather(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
):
    settings = get_settings()
    if not settings.weather_api_url or not settings.weather_api_key:
        raise HTTPException(
            status_code=503,
            detail="Live weather integration is not configured.",
        )
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.get(
            settings.weather_api_url,
            params={"lat": latitude, "lon": longitude, "appid": settings.weather_api_key},
        )
        response.raise_for_status()
        return response.json()
