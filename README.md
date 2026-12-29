# JaiRakshak AI

JaiRakshak AI is a full-stack urban flood command centre built with HTML5, CSS3, vanilla JavaScript, Chart.js, Leaflet.js, FastAPI, WebSockets, SQLAlchemy and PostgreSQL.

## Run locally

1. Install Docker Desktop.
2. Copy `.env.example` to `.env` and configure secrets/live integrations.
3. Run `docker compose up --build`.
4. Open `http://localhost:8000`.

No live readings are invented: weather, sensor and LLM features remain unavailable until their credentials and endpoints are configured.

## Configuration

- `DATABASE_URL`: PostgreSQL connection URL.
- `JWT_SECRET`: long random production secret.
- `LLM_API_URL`, `LLM_API_KEY`, `LLM_MODEL`: OpenAI-compatible configurable LLM endpoint.
- `WEATHER_API_URL`, `WEATHER_API_KEY`: live weather provider endpoint and key.
- `RAG_DOCUMENTS_DIR`: authoritative government document directory.

## Security

Public registration creates citizen accounts only. Administrative and minister accounts must be provisioned by a trusted administrator. Use a production HTTPS reverse proxy, rotate secrets, and set restrictive CORS origins.

## API

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/incidents`
- `GET /api/incidents`
- `POST /api/observations` (admin)
- `GET /api/observations` (admin/minister)
- `GET /api/weather/live`
- `POST /api/ai/assistant`
- `WS /ws/alerts`
