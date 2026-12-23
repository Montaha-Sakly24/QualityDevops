# Étape 1 : build. Contient TypeScript et les outils de développement, elle n'est pas livrée.
FROM node:22.17.0-alpine AS build
WORKDIR /app
# Les dépendances d'abord : cette couche est réutilisée tant que package-lock.json ne change pas.
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# Étape 2 : exécution. Ne reçoit que le code compilé et les dépendances de production.
FROM node:22.17.0-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Le serveur ne tourne pas en root ; il ne peut écrire que dans uploads (rapports PDF).
RUN mkdir uploads && chown node:node uploads
USER node
EXPOSE 3000
# M13 : /health répond 200 seulement si MongoDB est connecté.
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/server.js"]
