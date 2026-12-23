FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.json ./
COPY src ./src
COPY scripts ./scripts
COPY integrity ./integrity
COPY README.md LICENSE server.json ./
COPY examples ./examples
COPY smoke ./smoke
RUN npm ci && npm run build && npm run integrity:verify

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/integrity ./integrity
COPY --from=builder /app/LICENSE ./LICENSE
COPY --from=builder /app/README.md ./README.md
COPY --from=builder /app/server.json ./server.json
CMD ["node", "dist/server.js"]
