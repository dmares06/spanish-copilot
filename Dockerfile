# The Copiloto API. Build from the repository root: docker build -t copiloto-api .
FROM python:3.12-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend ./backend
RUN useradd --system app
USER app
ENV APP_ENV=production PORT=8080
EXPOSE 8080
# One process: rate limits and the scene cache are kept in memory (see backend/security.py).
CMD ["python", "backend/server.py"]
