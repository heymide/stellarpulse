FROM node:20-alpine

WORKDIR /app

RUN npm install -g pnpm

COPY package.json pnpm-lock.yaml* ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/
COPY packages/config/package.json ./packages/config/
COPY packages/stellar-client/package.json ./packages/stellar-client/
COPY packages/event-indexer/package.json ./packages/event-indexer/
COPY packages/event-processor/package.json ./packages/event-processor/
COPY packages/webhook-engine/package.json ./packages/webhook-engine/

RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm run build --filter=@stellarpulse/api

EXPOSE 3001

CMD ["node", "apps/api/dist/index.js"]