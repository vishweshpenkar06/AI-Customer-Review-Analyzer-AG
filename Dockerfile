# ReviewIQ — single container: builds the frontend, serves it from Express
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
# backend deps only — frontend dev tooling stays out of the runtime image
COPY backend/package.json backend/package-lock.json ./backend/
RUN cd backend && npm ci --omit=dev
COPY backend ./backend
COPY --from=build /app/dist ./dist

ENV NODE_ENV=production PORT=3001 DB_PATH=/data/reviewiq.db
EXPOSE 3001
# /data is a volume mount point so SQLite survives restarts where the platform offers one
CMD ["node", "backend/server.js"]
