# Author:    rhaveen-sa
# Version:   0.1.2
# Filename:  Dockerfile
# Pathname:  docker/public/Dockerfile
# Purpose:   Public demo image: built UI served by the Express server (no Vite dev server), PUBLIC_DEMO limits on,
#            Python wallet in the same image (run as its own service in compose.public.yaml). Build context: repo root.
FROM node:22-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /usr/local/bin/

WORKDIR /app
ENV UV_PYTHON=3.12 UV_PYTHON_INSTALL_DIR=/opt/uv-python UV_PROJECT_ENVIRONMENT=/opt/venv \
    UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1 UV_NO_SYNC=1 UV_CACHE_DIR=/tmp/uv-cache

COPY package.json package-lock.json ./
RUN npm ci
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY . .
# Build the UI once, then drop the build tools from the image.
RUN npm run build && npm prune --omit=dev && npm cache clean --force

RUN useradd -m -u 10002 app && mkdir -p /data /idealo && chown -R app:app /data /idealo && chmod 700 /idealo \
 && chmod -R a+rX /opt/uv-python /opt/venv /app
USER app

# The build's uv cache in /tmp belongs to root; the non-root runtime user gets its own cache in its home.
ENV UV_CACHE_DIR=/home/app/.cache/uv
ENV PYTHONPATH=/app/src WALLET_DB=/data/wallet.sqlite NODE_ENV=production \
    HOST=0.0.0.0 PORT=8080 SERVE_DIST=1 PUBLIC_DEMO=1 ALLOW_DEMO_RESET=1
VOLUME /data
EXPOSE 8080
CMD ["sh", "-c", "[ -f \"$WALLET_DB\" ] || uv run python scripts/seed_wallet.py; exec node src/server.js"]
