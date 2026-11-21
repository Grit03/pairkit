# index.ts runs directly through Node's type stripping, which needs 22.18+.
FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY index.ts ./

ENV PORT=8080
EXPOSE 8080
USER node
CMD ["node", "index.ts"]
