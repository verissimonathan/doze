FROM node:24-alpine AS ui
WORKDIR /ui
COPY web/package*.json ./
RUN npm ci
COPY web/ .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server/ server/
COPY --from=ui /ui/dist web/dist
USER node
EXPOSE 3000
CMD ["node","server/index.ts"]
