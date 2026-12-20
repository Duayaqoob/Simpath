FROM node:22-bookworm
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN mkdir -p /app/storage/uploads && chown -R node:node /app
USER node
ENV NODE_ENV=production PORT=7860
EXPOSE 7860
CMD ["node", "server.js"]
