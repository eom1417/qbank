# QBank in one container (M25): Node 24 for the API and the AI host, the reading tools, the
# official Claude Code and Codex CLIs for subscription sign-ins, and the built app.
# Everything the owner makes lives in /data (a volume): database, files, backups, AI sign-ins.
FROM node:24-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    poppler-utils mupdf-tools tesseract-ocr tesseract-ocr-ara tesseract-ocr-eng \
    ca-certificates bsdutils python3 python3-venv \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g @anthropic-ai/claude-code @openai/codex \
  && npm cache clean --force

# The document engine (owner decision 2026-12-19): Docling pinned in its own venv, CPU-only torch.
COPY scripts/docling/requirements.txt scripts/docling/install.sh /opt/docling-setup/
RUN bash /opt/docling-setup/install.sh /opt/docling

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci && npm cache clean --force
COPY . .
# The vendored AI kit must match its lock; its own exact packages come from its lockfile.
RUN node scripts/vendor-lock.mjs --check \
  && cd vendor/t3-ai-providers-kit/kit \
  && CI=true COREPACK_ENABLE_DOWNLOAD_PROMPT=0 corepack pnpm@10 install --frozen-lockfile \
  && cd /app && ln -sfn ../vendor/t3-ai-providers-kit/kit/apps/server/node_modules ai-host/node_modules \
  && npm run build \
  && HF_HOME=/opt/docling/hf /opt/docling/bin/python scripts/docling/convert.py \
    samples/sample-bank.pdf 1 1 > /dev/null \
  && chmod -R a+rX /opt/docling/hf \
  && mkdir -p /data && chown -R node:node /data

USER node
# One OpenMP thread per Tesseract: parallel OCR otherwise spins and runs ~40x slower (M34 P2).
ENV NODE_ENV=production \
    OMP_THREAD_LIMIT=1 \
    QBANK_DATA_DIR=/data/app \
    HOME=/data/home \
    QBANK_API_HOST=0.0.0.0 \
    QBANK_SHOW_PAIRING_LINK=1 \
    QBANK_DOCLING_PYTHON=/opt/docling/bin/python \
    QBANK_DOCLING_SCRIPT=/app/scripts/docling/convert.py \
    HF_HOME=/opt/docling/hf \
    HF_HUB_OFFLINE=1
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "scripts/qbank.mjs", "--no-open"]
