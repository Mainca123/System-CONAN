FROM nginx:1.27-alpine

ENV INTERNAL_SERVICE_SECRET=conan-internal-dev-secret \
    NGINX_ENVSUBST_FILTER=INTERNAL_SERVICE_SECRET

RUN rm -f /etc/nginx/conf.d/default.conf
COPY default.conf /etc/nginx/templates/default.conf.template

EXPOSE 80
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/gateway/health || exit 1
