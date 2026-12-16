FROM node:22-slim AS ui
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build
FROM python:3.13-slim
WORKDIR /service/backend
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home stockroom && mkdir /service/.local && chown stockroom /service/.local
COPY backend/ .
COPY --from=ui /ui/dist /service/frontend/dist
USER stockroom
CMD ["uvicorn","app.web:app","--host","0.0.0.0","--port","8000"]
