# The website as it runs on the server: nginx, its settings and the built files.
# Context: a folder with this docker/ folder and dist/ side by side. Nothing is run, so it
# builds for any architecture without emulation.
ARG NGINX=nginx:stable-alpine
FROM ${NGINX}
# Keep this before the first COPY: Docker's older builder fails on another architecture's base
# image when COPY is the first step ("content digest not found").
WORKDIR /usr/share/nginx/html
COPY docker/*.conf /etc/farecompare/
COPY docker/choose-config.sh /docker-entrypoint.d/40-farecompare.sh
COPY dist /usr/share/nginx/html
EXPOSE 80 443
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=4 \
    CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
