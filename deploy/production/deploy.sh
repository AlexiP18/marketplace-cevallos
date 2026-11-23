#!/usr/bin/env bash
set -Eeuo pipefail

revision=${1:?Indica el SHA del commit}
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || { echo 'SHA inválido' >&2; exit 1; }
release=$(cd "$(dirname "$0")/../.." && pwd)
live=/home/boxd/marketplace
shared=/home/boxd/cevallos-shared
config=/home/boxd/.config/cevallos
backups=/home/boxd/cevallos-backups
[[ "$release" == /home/boxd/releases/* ]] || { echo 'Directorio de release inválido' >&2; exit 1; }
exec 9>/home/boxd/.config/cevallos/deploy.lock
flock -n 9 || { echo 'Hay otro despliegue activo' >&2; exit 1; }

export NVM_DIR=/home/boxd/.nvm
set +u
source "$NVM_DIR/nvm.sh"
nvm use 22
set -u
export PATH
# Primer despliegue en una máquina nueva: todavía no existe release activo al que volver.
previous=""
[[ -e "$live" ]] && previous=$(readlink -f "$live")
activated=false
stopped=false
rollback() {
    status=$?
    trap - EXIT
    if (( status != 0 )) && $stopped; then
        echo 'Fallo de activación: recuperando el código anterior. La base de datos no se revierte automáticamente.' >&2
        if [[ -n "$previous" ]]; then
            if $activated; then ln -sfnT "$previous" "$live"; fi
            sudo systemctl restart cevallos-api cevallos-worker cevallos-admission cevallos-storefront || true
        else
            echo 'No hay release anterior: los servicios quedan detenidos hasta corregir el fallo.' >&2
            sudo systemctl stop cevallos-api cevallos-worker cevallos-admission cevallos-storefront || true
        fi
    fi
    exit "$status"
}
trap rollback EXIT

mkdir -p "$shared" "$backups"
chmod 700 "$backups"
for dir in assets private-jobs; do
    if [[ ! -d "$shared/$dir" ]]; then
        mkdir -p "$shared/$dir"
        if [[ -d "$live/apps/server/static/$dir" ]]; then cp -a "$live/apps/server/static/$dir/." "$shared/$dir/"; fi
    fi
    ln -sfnT "$shared/$dir" "$release/apps/server/static/$dir"
done

cd "$release"
npm ci --no-audit --no-fund
set -a
source "$config/server.env"
set +a
(cd apps/server && npx vendure build all)

echo 'Servidor compilado. Guardando base de datos antes de activar.'
stopped=true
sudo systemctl stop cevallos-worker cevallos-admission cevallos-api
for dir in assets private-jobs; do
    if [[ -d "$live/apps/server/static/$dir" && $(readlink -f "$live/apps/server/static/$dir") != "$shared/$dir" ]]; then
        rsync -a --delete "$live/apps/server/static/$dir/" "$shared/$dir/"
    fi
done
umask 077
docker exec cevallos-production-postgres-1 pg_dump -U vendure -d vendure --format=custom --no-owner --no-acl > "$backups/$(date -u +%Y%m%dT%H%M%SZ)-$revision.dump"
if [[ -e "$live" && ! -L "$live" ]]; then
    previous="/home/boxd/releases/initial-$(date -u +%Y%m%dT%H%M%SZ)"
    mv "$live" "$previous"
    activated=true
fi
ln -sfnT "$release" "$live"
activated=true
sudo systemctl start cevallos-api
ready=false
for attempt in {1..60}; do
    if curl -fsS http://127.0.0.1:3000/shop-api -H 'Content-Type: application/json' -H 'Apollo-Require-Preflight: true' -H 'X-Forwarded-Proto: https' --data '{"query":"{ __typename }"}' | grep -q '"Query"'; then
        ready=true
        break
    fi
    sleep 2
done
$ready || { echo 'API no disponible tras activar' >&2; exit 1; }
sudo systemctl restart cevallos-worker cevallos-admission

# La tienda se compila contra la API nueva ya activa: su prerenderizado consulta la Shop API y puede usar campos
# que la versión anterior no tiene (ECOMM-71). Mientras tanto, la tienda anterior sigue sirviendo desde su release,
# porque el proceso conserva su directorio de trabajo. Si este build falla, el rollback vuelve al código anterior;
# las migraciones ya aplicadas no se revierten.
set -a
source "$config/storefront.env"
set +a
npm run build -w storefront
sudo systemctl restart cevallos-storefront
ready=false
for attempt in {1..30}; do
    if curl -fsSL http://127.0.0.1:8000/ -o /dev/null; then ready=true; break; fi
    sleep 2
done
$ready || { echo 'Storefront no disponible tras activar' >&2; exit 1; }
sudo systemctl is-active --quiet cevallos-api cevallos-worker cevallos-admission cevallos-storefront
printf '%s\n' "$revision" > "$config/deployed-revision"
stopped=false
echo "Despliegue completado: $revision"
