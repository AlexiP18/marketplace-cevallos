#!/usr/bin/env bash
set -euo pipefail

for service in cevallos-api cevallos-worker cevallos-admission cevallos-storefront; do
    sudo systemctl is-active --quiet "$service"
done
cat /home/boxd/.config/cevallos/deployed-revision
