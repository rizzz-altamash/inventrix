FROM ghcr.io/astral-sh/uv:0.14.0 AS uv
FROM python:3.14.11-slim
COPY --from=uv /uv /usr/local/bin/uv
WORKDIR /service
ENV UV_PYTHON_DOWNLOADS=never UV_LINK_MODE=copy PYTHONDONTWRITEBYTECODE=1 \
    INVENTRIX_AI_ENVIRONMENT=production PATH="/service/.venv/bin:$PATH"
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project --no-cache
COPY app ./app
USER 10001:10001
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port \"${PORT:-10000}\" --workers 1 --no-access-log --no-proxy-headers"]
