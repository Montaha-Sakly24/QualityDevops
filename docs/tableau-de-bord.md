# Tableau de bord avant/après

Ce tableau compare l'état de départ (tag `v0-baseline`) et l'état final (tag `v1-final`), avec les mêmes outils et les mêmes réglages. Les cibles viennent du [contrat de qualité](contrat-qualite.md).

> **27 décembre 2026.** Les mesures techniques portent sur `v1-final` (`8d2d64f`, livraison 1.0.88). Les valeurs QU1 à QU5 sont calculées sur les fichiers V1 transmis, avec une réserve de provenance (voir ci-dessous).

**Comment lire le tableau**

- **Non mesurable :** la mesure demandait des tests, et la v0 n'en avait aucun.
- **Non mesurée :** la v0 n'avait pas d'environnement stable pour faire la mesure.
- **Atteinte ? :** « oui » ou « non », avec une phrase qui explique le résultat.

## Sécurité

| ID | Mesure | v0 | v1 | Cible | Atteinte ? |
|---|---|---|---|---|---|
| M1 | Vulnérabilités dans le code | 0 (note A) | 0 | 0 (note A) | Oui, déjà atteinte en v0. |
| M2 | Dépendances *high* ou *critical* | 36 (backend 11, frontend 25) | 0 | 0 | Oui, grâce à la mise à jour des dépendances. |
| M3 | Secrets dans le dépôt et l'historique | 0 | 0 | 0 | Oui, déjà atteinte en v0. |
| M4 | Routes protégées qui refusent un accès non autorisé | non mesurable | 100 % (50 routes) | 100 % | Oui : sans jeton valide ou sans le bon rôle, l'accès est refusé. Limite connue ci-dessous. |
| M5 | *Hotspots* revus | 0 sur 3 | 100 % (aucun point non revu) | 100 % | Oui, les trois points ont été corrigés. |
| M6 | Requêtes invalides acceptées par l'API | non mesurable | 0 | 0 | Oui, sur les cas testés. |
| M7 | Alertes OWASP ZAP sur le staging | non mesurée | 0 High, 0 Medium | 0 *High*, 0 *Medium* | Oui. 4 catégories faibles et 2 informatives sur le périmètre public. |

**Limite de M4 :** l'adresse qui sert les fichiers PDF des rapports (`/api/reports/report-file/`) n'est pas dans la liste des 50 routes. Elle a été essayée à part : elle refuse aussi un accès sans jeton. En revanche, elle ne vérifie pas que la personne connectée fait partie du projet. Le nom du fichier est tiré au hasard, donc difficile à deviner, mais ce contrôle reste à ajouter.

## Fiabilité

| ID | Mesure | v0 | v1 | Cible | Atteinte ? |
|---|---|---|---|---|---|
| M8 | Bugs SonarQube | 9 (8 hors faux positif), note C | 1 (0 hors faux positif), note C | 0 hors faux positif, note A | Oui, hors faux positif. Celui-ci vient d'une directive de Tailwind CSS et explique la note C. |
| M9 | Couverture de tests du backend (lignes) | 0 % | 88,46 % | au moins 50 % | Oui. Valeur du pipeline sur `v1-final`. Une mesure sur un poste donne 88,52 %, soit une ligne d'écart sur 1 690. |
| M10 | Tests réussis | non mesurable | 100 % (59 sur 59) | 100 % | Oui : 51 tests du backend et 8 du frontend. |
| M11 | Réponses 500 ou arrêts sur des cas anormaux | non mesurable | 0 | 0 | Oui, sur les cas testés. |
| M12 | Erreurs 5xx avec 50 utilisateurs pendant 60 s | non mesurée | 0 % (5 442 requêtes) | 0 % | Oui. Test fait sur un seul poste : il prouve l'absence d'erreurs, pas la rapidité. |
| M13 | Réponse de `/health` après déploiement | échec, route absente | 200 | 200 | Oui, version déployée `1.0.88`. |

## Capacité d'interaction

| ID | Mesure | v0 | v1 | Cible | Atteinte ? |
|---|---|---|---|---|---|
| M14 | Clics pour trouver le sprint (S1) | 3 | 3 | 3 au plus | Oui. Sprint actif vérifié. |
| M14 | Clics pour planifier une réunion (S3) | 5 | 3 | 3 au plus | Oui. Deux clics en moins, création HTTP 201 et réunion visible. |
| M15 | Formulaires qui bloquent une saisie invalide | non mesurable | 100 % (8 sur 8) | 100 % | Oui. |
| M16 | Accessibilité Lighthouse, moyenne sur 6 écrans | 92,33 | 99,67 | au moins 90 | Oui. Cinq écrans à 100 et la connexion à 98. |
| M17 | Problèmes d'accessibilité axe-core | 11 *critical*, 8 *serious* | 0 *critical*, 0 *serious* | 0 et 0 | Oui. Trois règles modérées subsistent sur la connexion. |
| M18 | Boutons et liens avec un nom accessible | 71 sur 82 (86,6 %) | 57 sur 57 (100 %) | 100 % | Oui. Le nombre de commandes évaluées a changé. |

## Qualité à l'utilisation

| ID | Mesure | v0 (en local) | v1 (fichiers fournis) | Cible | Atteinte ? |
|---|---|---|---|---|---|
| QU1 | Scénarios réussis sans aide | 62 % (13 sur 21) | 100 % (24 sur 24) | au moins 85 % | Oui, numériquement (réserve ci-dessous). |
| QU2 | Scénarios réalisés vite ou normalement | 24 % (5 sur 21) | 100 % (24 sur 24) | au moins 60 % | Oui, numériquement (réserve ci-dessous). |
| QU3 | Facilité perçue, de 1 à 7 | 3,5 | 5,875 (minimum par scénario : 5,5) | au moins 5,0, aucun scénario sous 4 | Oui, numériquement (réserve ci-dessous). |
| QU4 | Score SUS court, sur 100 | 44,0 | 81,25 | au moins 65 | Oui, numériquement (réserve ci-dessous). |
| QU5 | Confiance dans la protection des données, de 1 à 5 | 3,57 | 4,375 | au moins 4,2 | Oui, numériquement (réserve ci-dessous). |

**Réserve QU1–QU5.** Les fichiers V1 fournis comportent huit codes (six étudiants, deux encadrants), contre sept en v0 ; la collecte sur staging n’a pas été validée indépendamment. Les notes du questionnaire portent le nom d’onglet « Simulation post-Improve » et sont identiques à celles de la simulation précédente, bien que le fichier ait été déclaré réel par son fournisseur. Les seuils sont donc atteints numériquement sur ces données, sans certification de leur provenance. Voir [les exports anonymisés et le calcul reproductible](questionnaire/staging/README.md).

## Processus de livraison (DORA)

| Indicateur | v0 | v1 | Cible | Atteinte ? |
|---|---|---|---|---|
| Fréquence de déploiement | 0 en 199 jours | 4 en 20 jours, soit 1,4 par semaine | au moins 2 par semaine sur le staging | Non. La chaîne de déploiement n'a été prête que le 23 décembre ; les quatre déploiements ont eu lieu entre le 23 et le 26. Il aurait fallu la mettre en place dès les premières semaines. |
| Délai de livraison via fusion (médiane) | 21,9 h | 7,9 h | 12 h au plus | Oui. |
| Livraisons problématiques | 7,1 % (5 sur 70) | 0 % (0 sur 17) | 5 % au plus | Oui, après revue manuelle, mais le résultat est fragile (voir ci-dessous). |
| Temps de rétablissement (médiane) | 23,2 h | sans objet | 12 h au plus | Non évaluable : aucune livraison problématique, donc rien à rétablir. |
| Temps de rétablissement (maximum) | 46,0 h | sans objet | 24 h au plus | Non évaluable, même raison. |

La v0 porte sur les deux dépôts d'origine, sur 199 jours. La v1 porte sur ce dépôt, sur une période bien plus courte. Les règles de calcul sont les mêmes, mais les durées ne le sont pas : l'écart se lit avec prudence.

**Revue manuelle des livraisons.** Une livraison est problématique si elle doit être corrigée dans les 48 heures. Le script ne suffit pas pour le voir en v1 : il ne compte une fusion comme correction que si son titre ou tous ses commits en parlent, alors que nos fusions regroupent plusieurs travaux. Chaque ligne reprise moins de 48 heures après sa livraison a donc été relue avec `git blame` ([`revue-livraisons.csv`](mesures/v1/dora/revue-livraisons.csv)) :

- aucune ligne de l'application n'a été reprise dans ce délai ;
- un cas est discutable : deux lignes d'un outil de mesure ont été améliorées 6,8 heures après leur livraison. L'ancienne version fonctionnait, ce n'est donc pas compté. En le comptant, le taux serait de 5,9 % (1 sur 17) et la cible ne serait pas atteinte.

**Limite de la comparaison.** Les livraisons de la v0 concernent toutes l'application. En v1, après l'import, seules 3 fusions sur 15 modifient l'application ; les autres livrent des mesures et des documents. Sur ces 3 fusions, il n'y a aucune livraison problématique et le délai médian est de 11,7 heures : la cible de 12 heures est encore atteinte, mais de peu.

## Mesures suivies sans seuil bloquant

| Famille | Mesure | v0 | v1 | Cible |
|---|---|---|---|---|
| ISO 5055 | Violations de fiabilité | 9 (0,45 pour 1 000 lignes) | 0 | suivi |
| ISO 5055 | Violations de sécurité | 0 | 0 | suivi |
| ISO 5055 | Violations de maintenabilité | 108 (5,46 pour 1 000 lignes) | 47 (2,46 pour 1 000 lignes) | suivi |
| ISO 5055 | Efficacité de performance | 0 (aucune règle de l'outil ne la couvre) | 0 (même limite) | suivi |
| Maintenabilité | Dette technique | 1 393 min | 662 min | suivi |
| Maintenabilité | Lignes dupliquées | 8,2 % | 5,5 % | 7,0 % au plus |
| Orientées objet | LCOM moyen | 0 (1 classe mesurable sur 31) | 0 (1 classe sur 31) | suivi |
| Orientées objet | Profondeur d'héritage maximale (DIT) | 1 | 1 (backend 1, frontend 0) | suivi |
| Orientées objet | Facteur de polymorphisme (PF) | non défini (0/0) | non défini (0/0) | suivi |
| Web | Performance Lighthouse | 100 | 100 sur les 6 écrans | pas de baisse |
| Web | Bonnes pratiques Lighthouse | 100 | 100 sur les 6 écrans | pas de baisse |
| Web | SEO Lighthouse | 82 | 82 sur les 6 écrans | suivi |

## Taille des images Docker

La v0 n'avait pas de Dockerfile. La colonne « avant » vient d'une image simple, sans optimisation ([`avant.Dockerfile`](../infra/docker/avant.Dockerfile)), construite pour la comparaison.

| Image | Avant optimisation | Après (multi-étapes) | Réduction |
|---|---|---|---|
| Backend | 1,75 Go | 286 Mo | 84 % |
| Frontend | 2,12 Go | 82,7 Mo | 96 % |

Source : [`images-docker.csv`](mesures/v1/images-docker.csv).

## D'où viennent les chiffres

| Mesures | Source v0 | Comment mesurer la v1 |
|---|---|---|
| M1, M2, M3, M5, M8, ISO 5055, maintenabilité | [`v0/iso5055/`](mesures/v0/iso5055/) | Automatique quand le tag `v1-final` est envoyé (workflow *Mesures*) |
| M14, M16, M17, M18, objet, web | [`v0/web/`](mesures/v0/web/) et [`v0/objet/`](mesures/v0/objet/) | Automatique quand le tag `v1-final` est envoyé (workflow *Mesures*) |
| M4, M6, M9, M10, M11 | aucun test en v0 | `npm run test:coverage` dans `backend-main` ; résultats dans [`v1/tests/`](mesures/v1/tests/) |
| M10, M15 | aucun test en v0 | `npm test` dans `frontend-main` ; résultats dans [`v1/tests/`](mesures/v1/tests/) |
| M7 | non mesurée | Étape 7 du pipeline après la fusion vers `main` : rapport `m7-zap-<version>` |
| M12 | non mesurée | [`m12-charge.js`](../scripts/measure/m12-charge.js) avec k6 sur le staging |
| M13 | rapport, chapitre Measure | Étape 7 du pipeline après la fusion vers `main` |
| QU1 à QU5 | [`questionnaire/`](questionnaire/) | [Exports V1 anonymisés, résultat et limites](questionnaire/staging/README.md), calcul avec [`calcul_qualite_utilisation.py`](questionnaire/calcul_qualite_utilisation.py) |
| DORA | [`v0/dora/`](mesures/v0/dora/) | Commande ci-dessous ; résultats dans [`v1/dora/`](mesures/v1/dora/) |

Les rapports v1 de SonarQube, npm audit et Gitleaks sont dans [`v1/iso5055/`](mesures/v1/iso5055/), celui de M12 dans [`m12-charge.json`](mesures/v1/m12-charge.json). Les exports [web](mesures/v1/web/synthese-web.json) et [objet](mesures/v1/objet/metriques-objet.json) proviennent de [Mesures 52021907592](https://github.com/Montaha-Sakly24/QualityDevops/actions/runs/52021907592). La [synthèse M7](mesures/v1/m7/README.md) documente le périmètre et les résultats. Le [rapport M7 de la livraison 1.0.88](https://github.com/Montaha-Sakly24/QualityDevops/actions/runs/52020833134/artifacts/17940476744) reste dans les artefacts à accès restreint. Le contrôle après M13 bloque sur High ou contrôle impossible. La cible inclut aussi Medium.

| Écran | Accessibilité v0 → v1 | LCP médian en ms v0 → v1 |
|---|---:|---:|
| Connexion | 98 → 98 | 209 → 206 |
| Projets | 88 → 100 | 296 → 288 |
| Sprints | 94 → 100 | 384 → 291 |
| Récits | 92 → 100 | 328 → 290 |
| Tâches | 89 → 100 | 405 → 300 |
| Réunions | 93 → 100 | 508 → 400 |

Trois passages Lighthouse Desktop 13.7.0 par écran. Le LCP baisse dans cet environnement de démonstration. La durée dépend aussi de la machine. Le [build frontend](mesures/v1/web/frontend-build.log) réussit (code 0 contre 2 en v0). Pour rejouer le calcul des noms et des violations, exécuter `node scripts/measure/accessibilite.mjs docs/mesures/v1/web`.

Pour les [essais QU](questionnaire/staging/README.md), le gain de deux clics ne renseigne pas sur la capacité des étudiants à découvrir le lien sans aide.

### Mesurer les indicateurs DORA de la v1

Le script est celui de la v0. Il a besoin de Git, de Python 3 et d'un clone complet du dépôt, nommé `QualityDevops`. La commande se lance à la racine :

```sh
git fetch --tags
python scripts/dora/dora_v0.py --repo ../QualityDevops --branch v1-final --deployments 4 --end 2026-12-26 --csv-dir docs/mesures/v1/dora --out docs/mesures/v1/dora/dora-v1.json
```

- `--deployments` : déploiements réussis de l'environnement `staging`, lus sur la page *Deployments* du dépôt.
- `--end` : date du dernier commit de `v1-final`, comme pour la v0.

Le script repère les corrections grâce aux mots des messages de commit. Comme en v0, il faut relire la liste des livraisons à la main avant de garder le taux et le temps de rétablissement. S'il n'y a aucune livraison problématique, le temps de rétablissement est « sans objet », et non zéro.
