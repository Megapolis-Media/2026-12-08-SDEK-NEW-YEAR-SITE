FROM node:24-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54

ARG REVISION
LABEL org.opencontainers.image.revision=$REVISION

WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 CDEK_DB_PATH=/data/cdek-fm.sqlite

COPY --chown=node:node server.mjs event.mjs ./
COPY --chown=node:node public ./public
USER node
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:8080/api/event').then(r=>{if(!r.ok)process.exitCode=1;return r.body.cancel()}).catch(()=>process.exitCode=1)"
CMD ["node", "server.mjs"]
