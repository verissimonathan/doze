FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && mkdir /data && chown 10001 /data
COPY main.py .
USER 10001
ENV RUNTIME_DB=/data/runs.sqlite
CMD ["uvicorn","main:app","--host","0.0.0.0","--port","8000","--no-access-log"]
