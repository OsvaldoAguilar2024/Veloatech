FROM node:22-slim AS web
WORKDIR /web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm test && npm run build

FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1 WEB_DIST=/app/web
WORKDIR /app
COPY server/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY server/ ./
COPY --from=web /web/dist ./web
RUN DEBUG=1 python manage.py collectstatic --noinput
RUN useradd -m app
USER app
CMD ["sh", "-c", "exec gunicorn config.wsgi -b 0.0.0.0:${PORT:-8000} -w 2 --threads 4 --timeout 60 --access-logfile -"]
