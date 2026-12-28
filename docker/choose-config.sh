#!/bin/sh
# Runs before nginx starts. Serves HTTPS when DOMAIN has a certificate, plain HTTP otherwise,
# so the same image works on a fresh VM and after the certificate arrives.
set -eu

src=/etc/farecompare
out=/etc/nginx/conf.d/default.conf
domain="${DOMAIN:-}"

if [ -n "$domain" ] && [ -f "/etc/letsencrypt/live/$domain/fullchain.pem" ]; then
    sed "s/__DOMAIN__/$domain/g" "$src/https.conf" > "$out"
    echo "farecompare: serving https://$domain"
    # Pick up renewed certificates without a restart.
    (while sleep 21600; do nginx -s reload 2>/dev/null || true; done) &
else
    cp "$src/http.conf" "$out"
    echo "farecompare: serving HTTP (no certificate found)"
fi
