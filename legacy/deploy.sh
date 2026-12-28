#!/bin/bash
# Superseded by deploy/release.sh and deploy/install.sh in the airfare-app repo (see its docs/deploy.md).
# Kept for reference: it targets the old EC2 setup and does not work with the current images.
echo "This script is superseded. Use deploy/release.sh in the airfare-app repo." >&2; exit 1
set -e

image_name="airfare-fe"

echo "==> Loading Docker image..."
docker load < ~/$image_name.tar

echo "==> Stopping existing container (if any)..."
docker stop $image_name 2>/dev/null || true
docker rm $image_name 2>/dev/null || true

echo "==> Starting container..."
docker run -d \
  --name $image_name \
  --restart unless-stopped \
  -p 80:80 \
  -p 443:443 \
  -v /etc/letsencrypt:/etc/letsencrypt:ro \
  $image_name

echo "==> Done. Container is running."
docker ps --filter "name=$image_name"
