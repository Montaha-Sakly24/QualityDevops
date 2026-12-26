#!/usr/bin/env bash
# Mesure M7 : scan OWASP ZAP baseline du staging déjà déployé par deploy.sh.
#   scripts/scan-zap.sh [dossier du rapport]
# Code de sortie : 0 si aucune alerte High, 1 si au moins une, 2 si M7 n'a pas pu être mesurée.
# Prérequis : Docker et Node.js. La CI appelle ce script juste après le déploiement.
set -euo pipefail
cd "$(dirname "$0")/.."

# Version et empreinte fixées : le même outil pour chaque mesure.
image="zaproxy/zap-stable:2.17.1@sha256:d0fa70b1d435b883ed66ab97f8b50a5406dc75e9fbaeef80a8884293c8f9437c"
# ZAP rejoint le réseau du staging : la cible est nginx, comme pour un navigateur.
cible="http://frontend:8080"
reseau="${ZAP_RESEAU:-pfe-staging_default}"
sortie="${1:-zap}"

mkdir -p "$sortie"
rm -f "$sortie/m7-zap.json" # un ancien rapport ne doit jamais être relu
chmod 777 "$sortie"         # l'utilisateur du conteneur ZAP n'est pas celui du poste
dossier="$(cd "$sortie" && (pwd -W 2>/dev/null || pwd))" # pwd -W : Git Bash sous Windows

# -I laisse m7.mjs décider du seuil ; -m limite l'exploration à 2 minutes.
if ! MSYS_NO_PATHCONV=1 docker run --rm --network "$reseau" \
  -v "$dossier:/zap/wrk:rw" "$image" \
  zap-baseline.py -t "$cible" -I -m 2 -T 5 -J m7-zap.json; then
  echo "M7 non mesurée : le scan ZAP a échoué." >&2
  exit 2
fi

node infra/mesure/m7.mjs "$dossier/m7-zap.json" "$cible"
