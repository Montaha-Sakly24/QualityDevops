# Point de comparaison pour la taille des images (énoncé, 4.4). Cette image n'est jamais livrée.
# Une seule étape sur l'image Node complète : sources, outils de build et node_modules restent dedans.
#   docker build -f infra/docker/avant.Dockerfile -t pfe-tracker-backend:avant backend-main
#   docker build -f infra/docker/avant.Dockerfile -t pfe-tracker-frontend:avant frontend-main
FROM node:22.17.0
WORKDIR /app
COPY . .
RUN npm ci && npm run build
