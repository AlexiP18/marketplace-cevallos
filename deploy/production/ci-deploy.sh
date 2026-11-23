#!/usr/bin/env bash
# Despliegue desde GitLab CI a la máquina de producción en Oracle Cloud (ECOMM-111).
# Envía el código del commit por SSH, ejecuta deploy.sh en la máquina y deja en $1 el resultado de
# probe-deployment.sh con la forma {exit_code, output} que espera verify-deployment.mjs.
set -Eeuo pipefail

result=${1:?Indica el archivo donde guardar el resultado de la comprobación}
: "${CI_COMMIT_SHA:?}" "${CI_PIPELINE_ID:?}" "${DEPLOY_HOST:?}" "${DEPLOY_USER:?}"
: "${DEPLOY_SSH_KEY:?Falta la variable protegida DEPLOY_SSH_KEY (tipo archivo)}"
here=$(cd "$(dirname "$0")" && pwd)

key=$(mktemp)
trap 'rm -f "$key"' EXIT
# La variable de tipo archivo contiene la ruta de la clave; se copia con permisos 600, que exige ssh.
install -m 600 "$DEPLOY_SSH_KEY" "$key"
remote=(ssh -i "$key" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes
    -o UserKnownHostsFile="$here/known_hosts" -o ConnectTimeout=20 -o ServerAliveInterval=30
    "$DEPLOY_USER@$DEPLOY_HOST")

release="/home/boxd/releases/${CI_COMMIT_SHA}-${CI_PIPELINE_ID}"
git archive --format=tar HEAD | "${remote[@]}" "mkdir -p '$release' && tar xf - -C '$release'"
"${remote[@]}" "bash '$release/deploy/production/deploy.sh' '$CI_COMMIT_SHA'"

set +e
output=$("${remote[@]}" 'bash -s' < "$here/probe-deployment.sh")
code=$?
set -e
EXIT_CODE=$code OUTPUT=$output node -e \
    'console.log(JSON.stringify({ exit_code: Number(process.env.EXIT_CODE), output: process.env.OUTPUT }))' > "$result"
