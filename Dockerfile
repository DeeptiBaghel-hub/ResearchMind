# API image for Render: Node (Express) + Python (the LangChain pipeline) in one container.
FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PYTHON_BIN=/opt/venv/bin/python

RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && python3 -m venv /opt/venv

WORKDIR /app

# Python dependencies first, so this layer is cached until requirements change
COPY requirements-server.txt ./
RUN /opt/venv/bin/pip install -r requirements-server.txt

# Node dependencies (exact versions from the lockfile)
COPY server/package.json server/package-lock.json server/
RUN npm ci --omit=dev --prefix server

# Application code
COPY agents.py tools.py runner.py ./
COPY server/src server/src

USER node
EXPOSE 10000
CMD ["node", "server/src/index.js"]

