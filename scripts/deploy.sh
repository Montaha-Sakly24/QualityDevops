#!/usr/bin/env bash
# Déploie une version publiée de PFE Tracker sur le staging, puis vérifie sa santé (M13).
#   scripts/deploy.sh 1.0.42
# Prérequis : Docker, et un fichier .env.staging rempli à partir de .env.example.
# La CI appelle ce script après chaque fusion vers main ; il se lance aussi à la main.
set -euo pipefail
cd "$(dirname "$0")/.."

version="${1:?Usage : scripts/deploy.sh <version>, par exemple 1.0.42}"
export REGISTRY="${REGISTRY:-ghcr.io/montaha-sakly24/}"
export HTTP_PORT="${STAGING_PORT:-8081}"
url="http://127.0.0.1:${HTTP_PORT}/health"

[ -f .env.staging ] || { echo "Fichier .env.staging absent : le créer à partir de .env.example." >&2; exit 1; }
# Projet Compose séparé : le staging a ses propres conteneurs et sa propre base.
staging() { docker compose -p pfe-staging --env-file .env.staging "$@"; }

# Lance une version et réussit seulement si /health répond 200.
lancer() {
  export VERSION="$1"
  staging up -d --no-build --wait --wait-timeout 120 || return 1
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$url" || true)"
  echo "M13, santé de la version $1 : HTTP $code"
  [ "$code" = 200 ]
}

# Version en service avant ce déploiement, vide au premier lancement.
conteneur="$(VERSION="$version" staging ps -q backend)"
precedente=""
[ -z "$conteneur" ] || precedente="$(docker inspect --format '{{.Config.Image}}' "$conteneur" | sed 's/.*://')"

echo "Déploiement de la version $version (en service : ${precedente:-aucune})"
VERSION="$version" staging pull --quiet backend frontend

if lancer "$version"; then
  echo "Version $version en service sur http://localhost:${HTTP_PORT}"
  exit 0
fi

# Contrat, M13 : une version qui ne répond pas 200 ne doit pas rester en service.
echo "Échec de la version $version." >&2
staging logs --tail 30 backend >&2 || true
if [ -n "$precedente" ] && [ "$precedente" != "$version" ] && lancer "$precedente"; then
  echo "Retour à la version $precedente." >&2
else
  staging down
  echo "Staging arrêté, données conservées." >&2
fi
exit 1
