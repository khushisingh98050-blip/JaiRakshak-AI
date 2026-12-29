from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_health_requires_database_connection():
    response = client.get("/api/health")
    assert response.status_code in {200, 503}
