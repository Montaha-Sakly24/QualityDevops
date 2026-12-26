# Tableau de bord avant/après

Ce tableau compare l'état de départ (tag `v0-baseline`) et l'état final (tag `v1-final`), avec les mêmes outils et les mêmes réglages. Les cibles viennent du [contrat de qualité](contrat-qualite.md).

> **État au 27 décembre 2026 :** le tag `v1-final` est posé (commit `8d2d64f`). Il reste à remplir les mesures web, orientées objet et de qualité à l'utilisation, le scan ZAP et le taux de duplication.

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
| M4 | Routes protégées qui refusent un accès non autorisé | non mesurable | 100 % (50 routes) | 100 % | Oui. Un test vérifie que la liste contient toutes les routes de l'API. |
| M5 | *Hotspots* revus | 0 sur 3 | 100 % (aucun point non revu) | 100 % | Oui, les trois points ont été corrigés. |
| M6 | Requêtes invalides acceptées par l'API | non mesurable | 0 | 0 | Oui, sur les cas testés. |
| M7 | Alertes OWASP ZAP sur le staging | non mesurée | à mesurer | 0 *High*, 0 *Medium* | |

## Fiabilité

| ID | Mesure | v0 | v1 | Cible | Atteinte ? |
|---|---|---|---|---|---|
| M8 | Bugs SonarQube | 9 (8 hors faux positif), note C | 1 (0 hors faux positif), note C | 0 hors faux positif, note A | Oui, hors faux positif. Celui-ci vient d'une directive de Tailwind CSS et explique la note C. |
| M9 | Couverture de tests du backend (lignes) | 0 % | 88,52 % (1 496 sur 1 690) | au moins 50 % | Oui. |
| M10 | Tests réussis | non mesurable | 100 % (59 sur 59) | 100 % | Oui : 51 tests du backend et 8 du frontend. |
| M11 | Réponses 500 ou arrêts sur des cas anormaux | non mesurable | 0 | 0 | Oui, sur les cas testés. |
| M12 | Erreurs 5xx avec 50 utilisateurs pendant 60 s | non mesurée | 0 % (5 442 requêtes) | 0 % | Oui. Test fait sur un seul poste : il prouve l'absence d'erreurs, pas la rapidité. |
| M13 | Réponse de `/health` après déploiement | échec, route absente | 200 | 200 | Oui, version déployée `1.0.88`. |

## Capacité d'interaction

| ID | Mesure | v0 | v1 | Cible | Atteinte ? |
|---|---|---|---|---|---|
| M14 | Clics pour trouver le sprint (S1) | 3 | à mesurer | 3 au plus | |
| M14 | Clics pour planifier une réunion (S3) | 5 | à mesurer | 3 au plus | |
| M15 | Formulaires qui bloquent une saisie invalide | non mesurable | 100 % (8 sur 8) | 100 % | Oui. |
| M16 | Accessibilité Lighthouse, moyenne sur 6 écrans | 92,33 | à mesurer | au moins 90 | |
| M17 | Problèmes d'accessibilité axe-core | 11 *critical*, 8 *serious* | à mesurer | 0 et 0 | |
| M18 | Boutons et liens avec un nom accessible | 71 sur 82 (86,6 %) | à mesurer | 100 % | |

## Qualité à l'utilisation

| ID | Mesure | v0 (en local) | v1 (sur le staging) | Cible | Atteinte ? |
|---|---|---|---|---|---|
| QU1 | Scénarios réussis sans aide | 62 % (13 sur 21) | à mesurer | au moins 85 % | |
| QU2 | Scénarios réalisés vite ou normalement | 24 % (5 sur 21) | à mesurer | au moins 60 % | |
| QU3 | Facilité perçue, de 1 à 7 | 3,5 | à mesurer | au moins 5,0, aucun scénario sous 4 | |
| QU4 | Score SUS court, sur 100 | 44,0 | à mesurer | au moins 65 | |
| QU5 | Confiance dans la protection des données, de 1 à 5 | 3,57 | à mesurer | au moins 4,2 | |

## Processus de livraison (DORA)

| Indicateur | v0 | v1 | Cible | Atteinte ? |
|---|---|---|---|---|
| Fréquence de déploiement | 0 en 199 jours | 4 en 20 jours, soit 1,4 par semaine | au moins 2 par semaine sur le staging | Non. La chaîne de déploiement n'a été prête que le 23 décembre ; les quatre déploiements ont eu lieu entre le 23 et le 26. Il aurait fallu la mettre en place dès les premières semaines. |
| Délai de livraison via fusion (médiane) | 21,9 h | 7,9 h | 12 h au plus | Oui. |
| Livraisons problématiques | 7,1 % (5 sur 70) | 0 % (0 sur 17) | 5 % au plus | Oui, mais 17 livraisons donnent un résultat fragile. |
| Temps de rétablissement (médiane) | 23,2 h | sans objet | 12 h au plus | Non évaluable : aucune livraison à rétablir. |
| Temps de rétablissement (maximum) | 46,0 h | sans objet | 24 h au plus | Non évaluable, même raison. |

La v0 porte sur les deux dépôts d'origine, sur 199 jours. La v1 porte sur ce dépôt, sur une période bien plus courte. Les règles de calcul sont les mêmes, mais les durées ne le sont pas : l'écart se lit avec prudence.

Le script cherche les corrections dans les fusions vers `main`. Les commits `fix:` du code, écrits depuis le 23 décembre, ont aussi été contrôlés avec `git blame` : ils corrigent des lignes venues de la v0, pas des erreurs causées par une livraison récente.

## Mesures suivies sans seuil bloquant

| Famille | Mesure | v0 | v1 | Cible |
|---|---|---|---|---|
| ISO 5055 | Violations de fiabilité | 9 (0,45 pour 1 000 lignes) | 0 | suivi |
| ISO 5055 | Violations de sécurité | 0 | 0 | suivi |
| ISO 5055 | Violations de maintenabilité | 108 (5,46 pour 1 000 lignes) | 47 (2,46 pour 1 000 lignes) | suivi |
| ISO 5055 | Efficacité de performance | 0 (aucune règle de l'outil ne la couvre) | à mesurer | suivi |
| Maintenabilité | Dette technique | 1 393 min | 662 min | suivi |
| Maintenabilité | Lignes dupliquées | 8,2 % | à mesurer | 7,0 % au plus |
| Orientées objet | LCOM moyen | 0 (1 classe mesurable sur 31) | à mesurer | suivi |
| Orientées objet | Profondeur d'héritage maximale (DIT) | 1 | à mesurer | suivi |
| Orientées objet | Facteur de polymorphisme (PF) | non défini (0/0) | à mesurer | suivi |
| Web | Performance Lighthouse | 100 | à mesurer | pas de baisse |
| Web | Bonnes pratiques Lighthouse | 100 | à mesurer | pas de baisse |
| Web | SEO Lighthouse | 82 | à mesurer | suivi |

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
| QU1 à QU5 | [`questionnaire/`](questionnaire/) | Mêmes scénarios sur le staging, puis [`calcul_qualite_utilisation.py`](questionnaire/calcul_qualite_utilisation.py) |
| DORA | [`v0/dora/`](mesures/v0/dora/) | Commande ci-dessous ; résultats dans [`v1/dora/`](mesures/v1/dora/) |

Les valeurs v1 de M1, M2, M3, M5, M8, M12, M13, de l'ISO 5055 et de la dette viennent du rapport, chapitre Control. Le workflow joint ses rapports à l'exécution GitHub. Il faut ensuite les ranger dans `docs/mesures/v1/`.

### Mesurer les indicateurs DORA de la v1

Le script est celui de la v0. Il a besoin de Git, de Python 3 et d'un clone complet du dépôt, nommé `QualityDevops`. La commande se lance à la racine :

```sh
git fetch --tags
python scripts/dora/dora_v0.py --repo ../QualityDevops --branch v1-final --deployments 4 --end 2026-12-26 --csv-dir docs/mesures/v1/dora --out docs/mesures/v1/dora/dora-v1.json
```

- `--deployments` : déploiements réussis de l'environnement `staging`, lus sur la page *Deployments* du dépôt.
- `--end` : date du dernier commit de `v1-final`, comme pour la v0.

Le script repère les corrections grâce aux mots des messages de commit. Comme en v0, il faut relire la liste des livraisons à la main avant de garder le taux et le temps de rétablissement. S'il n'y a aucune livraison problématique, le temps de rétablissement est « sans objet », et non zéro.
