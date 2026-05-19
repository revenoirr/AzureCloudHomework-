# match-service — Node.js / Express
FROM node:20-alpine

WORKDIR /app

# Install production dependencies only (jest/eslint are dev-only, not needed at runtime)
COPY package*.json ./
RUN npm ci --omit=dev

# Application source
COPY src ./src

EXPOSE 3002
USER node
CMD ["node", "src/index.js"]
