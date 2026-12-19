FROM node:22-slim AS ts
WORKDIR /bench
COPY experiments/package.json .
RUN npm install --no-audit
COPY experiments/*.ts .
RUN node --experimental-strip-types review.ts > ts.json
FROM python:3.12-slim
WORKDIR /bench
COPY requirements.txt .
RUN pip install -q -r requirements.txt 'pydantic-ai-slim>=1,<2'
COPY main.py experiments/compare.py .
COPY --from=ts /bench/ts.json .
CMD ["python","compare.py"]
