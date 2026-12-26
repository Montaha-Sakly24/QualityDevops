# Reproduire le staging et interpréter M7

Le [contrat qualité](contrat-qualite.md) distingue la disponibilité de l'application (M13) et les alertes de sécurité sur le staging (M7). En v0, M7 était non mesurée. Sans rapport associé à la version déployée, elle reste non mesurée.

## Vérifier un commit en local

Utiliser un clone Git complet, Git, tar, Node.js 22, Docker avec les conteneurs Linux et Compose v2 récent ou supérieur. Depuis la racine du dépôt, sélectionner le commit à vérifier puis exécuter les commandes suivantes.

```sh
git rev-parse HEAD
node scripts/staging-local.mjs --check
node --test infra/mesure/m7.test.mjs
node scripts/staging-local.mjs
```

Les deux commandes intermédiaires sont reprises dans la CI. Elles valident la configuration Compose et le lecteur de rapport sur des données fictives. Seule la dernière démarre les services. La première construction nécessite l'accès aux images et aux paquets npm.

Le script extrait uniquement les fichiers versionnés de HEAD dans un dossier temporaire. Les modifications non commitées et le fichier local `.env` sont exclus. Il utilise [compose.yaml](../compose.yaml) avec un nom de projet aléatoire et des volumes vides. MongoDB et l'API restent internes. Docker choisit un port libre sur 127.0.0.1 pour nginx.

| Variable | Rôle |
| --- | --- |
| MONGO_USER, MONGO_PASSWORD | Compte initial de la base. Le script génère un mot de passe hexadécimal pour chaque essai. |
| JWT_SECRET | Clé de signature temporaire et indépendante du mot de passe. |
| HTTP_PORT | Adresse et port publiés en local. Le déploiement utilise STAGING_PORT, par défaut 8081. |
| VERSION, REGISTRY | En local, étiquette dérivée du SHA et aucun préfixe de registre. En CD, version publiée et préfixe du registre. |

Le contrôle attend HTTP 200 sur `/health` avec `status=ok` et `database=connected`, puis HTTP 200 sur `/login` avec le conteneur HTML de React. Il compare les quatre en-têtes configurés dans [nginx.conf](../frontend-main/nginx.conf) sur les deux réponses. La [directive always](https://nginx.org/en/docs/http/ngx_http_headers_module.html#add_header) étend leur émission aux réponses d'erreur. Ce contrôle ne teste ni une connexion utilisateur ni les cookies.

Après le test, le script supprime les conteneurs et volumes de son propre projet. Les images restent en cache. En cas de succès, conserver le fichier local `docs/mesures/local-staging-qd-*/verification.json`. En cas d'interruption forcée, identifier le projet par le nom aléatoire affiché au début avant tout nettoyage. Le staging CD utilise les images publiées via [deploy.sh](../scripts/deploy.sh). Une reconstruction locale ne prouve pas que ces images ont été déployées.

### Politique de sécurité du contenu

La première configuration limitait les cadres, les formulaires et l'URL de base. Elle ne précisait pas les sources des scripts et des styles. Trois alertes Medium relatives à la CSP ont été observées sur la version locale `2dc7f8d` (port 5188). Les résultats de l'autre port (5187) sont exclus. Cette observation manuelle ne remplace pas le rapport Baseline de M7.

La politique corrigée limite les scripts à la même origine. Pour les styles, nginx génère une valeur différente à chaque réponse HTML (`$request_id`). React la transmet aux composants Radix. Le contrôle de démarrage vérifie la correspondance entre cette valeur et l'en-tête. Les empreintes autorisent uniquement les blocs de style intégrés identifiés de Sonner et Swagger UI. Lors d'une mise à jour de ces bibliothèques ou du CSS personnalisé de Swagger, vérifier les notifications, les menus et la documentation de l'API et réviser les empreintes si nécessaire.

## Rejouer les mesures web du même commit

Dans une nouvelle session PowerShell depuis un clone standard, réutiliser le [Compose de mesure](../infra/mesure/compose.yaml). Isoler les volumes et les sorties pour préserver la référence v0.

```powershell
$env:REF = git rev-parse HEAD
$env:OUT = "local-web-" + [guid]::NewGuid().ToString("N")
docker compose -p $env:OUT -f infra/mesure/compose.yaml run --rm web
```

Les résultats web se trouvent sous `docs/mesures/$env:OUT`. Le service web utilise son propre environnement de mesure.

## Lire un rapport M7 existant

La [synthèse du 24 décembre](mesures/m7-local.md) donne les résultats locaux, les limites de couverture et les éléments à reprendre lors de la phase Control.

Vérifier la provenance du rapport, la version déployée, la date et la couverture avec le responsable du staging. Conserver le rapport brut hors du dépôt car il peut contenir des données sensibles. Fournir le fichier [JSON traditionnel ZAP](https://www.zaproxy.org/docs/desktop/addons/report-generation/report-traditional-json/) et l'origine exacte attendue. Exemple de lecture hors ligne avec des valeurs à remplacer.

```sh
node infra/mesure/m7.mjs rapport.json https://staging.example
```

Le lecteur compte les alertes par niveau pour cette origine uniquement. Les occurrences multiples d'une alerte comptent une fois.

| Résultat | Code de sortie | Seuil CD | Cible v1 |
| --- | --- | --- | --- |
| Au moins une High | 1 | Échec | Échec |
| Aucune High et au moins une Medium | 0 | Atteint | Échec |
| Aucune High ni Medium | 0 | Atteint | Atteinte |
| Rapport absent, structure invalide ou origine ambiguë | 2 | Indéterminé | Indéterminée |

Le lecteur ne vérifie pas la couverture ni le lien avec le commit. Archiver la synthèse avec la référence du déploiement.

## Scanner la version déployée

Après chaque déploiement, la CD lance [scan-zap.sh](../scripts/scan-zap.sh) sur le staging. Le script exécute ZAP *baseline* (version fixée) depuis le réseau Docker du staging, puis transmet le rapport au lecteur M7. Une alerte High ou un scan impossible fait échouer le pipeline. Le rapport est joint au run sous le nom `m7-zap-<version>`, donc rattaché à la version et au commit déployés.

La même commande fonctionne sur le staging local, après `scripts/deploy.sh`.

```sh
bash scripts/scan-zap.sh
```

Le scan parcourt l'application sans connexion : les écrans protégés ne sont pas couverts.
