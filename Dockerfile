FROM node:22-alpine

ENV NODE_ENV=production \
    PORT=8080 \
    PUBLIC_DIR=/app/public

WORKDIR /app

# Copy the build folder (html, css, js and any photos placed next to
# index.html). .dockerignore keeps .env and .git out of the image.
COPY . ./public/

# Move the server out of the public folder so it is never served.
RUN mv ./public/server.js ./server.js \
 && rm -f ./public/.env.example ./public/.gitignore ./public/.dockerignore

USER node
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1

CMD ["node", "server.js"]
