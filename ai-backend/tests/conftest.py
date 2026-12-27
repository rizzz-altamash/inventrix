import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.factory import create_app


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
def service():
    app = create_app(Settings(environment="test"))

    @app.get("/example/{item_id}")
    async def example(item_id: int):
        return {"id": item_id}

    @app.get("/failure")
    async def failure():
        raise RuntimeError("private-fixture-value")

    return app


@pytest.fixture
async def client(service, anyio_backend):
    async with service.router.lifespan_context(service):
        async with AsyncClient(
            transport=ASGITransport(app=service), base_url="http://test"
        ) as session:
            yield session
