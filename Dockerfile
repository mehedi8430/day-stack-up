FROM node:24-alpine AS base

WORKDIR /workspace

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY prisma ./prisma
COPY prisma.config.ts ./

RUN npm ci
RUN npx prisma generate
RUN chown -R node:node /workspace/node_modules/.prisma

COPY . .

FROM base AS web
WORKDIR /workspace
EXPOSE 3000
CMD ["npm", "run", "dev:web"]

FROM base AS api
WORKDIR /workspace
USER node
EXPOSE 3001
CMD ["npm", "run", "dev:api"]