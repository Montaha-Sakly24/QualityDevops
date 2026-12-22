# Plan d’action — PFE Tracker

Ce document reprend le §4.4 du rapport DMAIC. Il relie les constats de `v0-baseline` aux corrections prévues en phase Improve.

Le Pareto attribue 64,9 % de la gravité pondérée à la duplication, à l’accessibilité et aux dépendances vulnérables. Les premières corrections ciblent les dépendances à risque, le menu partagé et les erreurs ignorées du tableau de bord. Les tests et la CI avancent en parallèle. Le déploiement sur le staging dépend des images produites par la CI et d’une configuration reproductible. Les écarts de typage et de syntaxe relevés dans les points chauds du §4.3 sont traités dans les chantiers Tâches et Rapports HTML. Les retouches isolées sur les autres fichiers classés « peut attendre » sont reportées.

Une **livraison** est une arrivée de code sur `main` : un commit poussé directement ou une fusion de PR (70 à l’état zéro). Une **mise en service** est un déploiement sur un environnement accessible aux utilisateurs (0 à l’état zéro). Les 7,1 % de livraisons problématiques portent donc sur les arrivées sur `main`, pas sur des déploiements.

Chaque métrique témoin vient de la phase Measure et la cible porte sur cette même métrique. M7 et M12 n’ont pas pu être mesurées en v0 : cette absence de mesure est elle-même le constat à lever. La cause racine reprend la branche concernée des diagrammes d’Ishikawa (en italique) ou, à défaut de diagramme propre, la branche qui s’y applique ou la cause commune du §4.2.4.

| Défaut | Métrique témoin (v0) | Cause racine | Action prévue en phase Improve | Cible v1 | Responsable |
| --- | --- | --- | --- | --- | --- |
| Dépendances vulnérables et absence de contrôle des secrets | M2 : 36 paquets `high` ou `critical`. M3 : 0 secret détecté dans le périmètre audité. | *Outils* : ni Dependabot ni `npm audit` dans une CI. *Méthode* : aucune mise à jour depuis mars 2026. | Mettre à jour les dépendances par lots, tester les changements de version majeure, puis exécuter `npm audit` et Gitleaks dans la CI. Activer Dependabot pour les mises à jour suivantes. | M2 : 0 paquet `high` ou `critical`. M3 : maintenir 0 secret détecté. | Montaha Sakly |
| Boutons sans nom accessible | M17 : 11 occurrences critiques. M18 : 71/82 noms accessibles (86,6 %). | *Main-d’œuvre* : règle du nom des boutons-icônes inconnue. *Outils* : ni règle ESLint d’accessibilité, ni axe-core dans une CI. | Nommer les boutons-icônes, en commençant par la fermeture du menu dans `app-layout.tsx` (5 occurrences). Corriger les défauts de contraste et rejouer axe-core sur les six écrans. | M17 : 0 critique et 0 sérieux. M18 : 100 % des occurrences évaluées. | Ismail Mohamed |
| Erreurs détectées puis ignorées | 9 constats SonarQube S2486 rattachés à CWE-390. | *Méthode* : aucun test automatisé, donc chemins d’erreur non vérifiés. Cause commune : aucun outil ne signalait ces constats avant fusion. | Traiter ou propager les erreurs selon le cas, en commençant par `dashboard.controller.ts`. Tester les cas d’échec et rejouer l’analyse statique. | 0 constat S2486 sur le même périmètre d’analyse. Tests des cas corrigés réussis. | Wiem Assadi |
| Commandes de tâches et validation du formulaire | 8 constats S1082/S6848 dans `TasksPage.tsx` et 1 S2486 dans `task-form.tsx` (trois points chauds, 171 min de dette). | *Méthode* : application vérifiée à la souris seulement, sans test automatisé. | Remplacer les commandes non accessibles de la page par des contrôles natifs. Traiter l’exception du formulaire et vérifier la navigation au clavier dans `task-card.tsx`. | 0 S1082/S6848 dans `TasksPage.tsx` et 0 S2486 dans `task-form.tsx`. Scénarios clavier et formulaire valide/invalide réussis. | Ismail Mohamed |
| Typage et syntaxe des rapports HTML | 13 constats S6759 dans les vues et 6 S7728 dans `htmlReport.service.ts` (trois points chauds, 156 min de dette). | Cause commune : ni revue obligatoire ni outil de mesure pour signaler ces écarts avant fusion. | Typer les propriétés de `global-report-view.tsx` et `sprint-report-view.tsx` en lecture seule. Corriger les six constats S7728 du service et tester les rapports global et de sprint. | 0 S6759 dans les deux vues et 0 S7728 dans le service. Génération et affichage vérifiés pour les deux rapports. | Wiem Assadi |
| Workflow Git sans revue systématique | Historique Git : 33 livraisons sur 70 sont des poussées directes sur `main`, soit 47 %. | *Méthode* : revue non obligatoire et branche `main` non protégée. | Travailler sur `feature/*` ou `refactor/*` vers `develop`. Protéger `main`, exiger une revue et des contrôles verts, et appliquer la convention de commits. | 0 % de poussées directes sur `main`. Toutes les PR relues avant fusion, dont au moins 4 commentées et fusionnées vers `develop`. | Montaha Sakly |
| Absence de tests automatisés | M9 : 0 % de couverture. M10 : non mesurable (0 test). | *Méthode* : aucun test automatisé, vérifications manuelles. *Milieu* : date de soutenance fixe. | Écrire au moins 5 tests unitaires métier ciblés sur les points chauds et 2 tests d’intégration. Publier la couverture Jest dans la CI. | M9 : au moins 60 % sur le nouveau code dans la CI et 50 % sur l’ensemble du backend en v1. M10 : 100 % de réussite. | Wiem Assadi |
| CI de livraison absente en v0 | DORA : 7,1 % de livraisons problématiques (5 des 70 arrivées sur `main`). Le build frontend échoue à l’étape TypeScript (20 erreurs, `docs/mesures/v0/web/frontend-build.log`). | *Outils* : ni CI ni Quality Gate. Rien n’arrête un build cassé avant fusion. | Corriger le build, puis ajouter les étapes de compilation, de tests, d’analyse et de publication d’artefacts. Déclencher la CI sur les PR et les poussées vers `develop` et `main`. | Au plus 5 % de livraisons problématiques et 0 correctif de build livré. Un test en échec ou un seuil bloquant dépassé arrête le pipeline. | Montaha Sakly |
| Mise en route manuelle | M12 : non mesurée en v0, car le backend ne se lance qu’en mode développement (`nodemon`). | *Milieu* : date de soutenance fixe, application lancée seulement sur le poste du développeur. | Créer des Dockerfiles multi-étapes et un Compose pour le frontend, l’API et MongoDB, avec volume persistant. Mesurer les tailles des images avant et après optimisation. Mesurer ensuite M12 avec k6 sur le staging. | M12 : 0 % d’erreurs 5xx avec 50 utilisateurs simultanés. L’application démarre par `docker compose up` sur un poste vierge équipé de Docker. | Ismail Mohamed |
| Déploiement continu absent | DORA : 0 mise en service réelle en 199 jours. M13 : contrôle de santé en échec, route absente. | *Outils* : aucune CI, donc aucune chaîne entre la fusion et un staging. | Après fusion vers `main`, publier l’image versionnée au registre et déployer via `scripts/deploy.sh`. Vérifier la santé et rejouer les scénarios d’usage sur le staging. | DORA : au moins 2 déploiements par semaine sur le staging. M13 : réponse HTTP 200. | Montaha Sakly |
| Environnements à configurer à la main | M7 : scan ZAP non mesuré en v0, faute d’environnement stable et comparable. | *Milieu* : aucune maintenance après le dernier commit, configuration restée propre à chaque poste. | Versionner les configurations d’exécution et de mesure. Réutiliser le Compose de mesure et documenter les variables d’environnement sans leurs valeurs sensibles. Lancer ZAP sur le staging ainsi construit. | M7 : 0 alerte *High* et 0 *Medium*. Un tiers reconstruit le staging et rejoue les mesures avec la procédure documentée. | Ismail Mohamed |
| Blocs Swagger copiés | 8,2 % de lignes dupliquées. Swagger contient 74 des 105 blocs et 1 137 des 1 787 lignes dupliquées. | *Matière* : documentation Swagger écrite à la main. *Outils* : aucun outil ne signalait la duplication. | Mutualiser d’abord les réponses d’erreur communes dans des composants OpenAPI. Vérifier les routes documentées et relancer SonarQube avec la même configuration. | Taux global de duplication ≤ 7,0 % à périmètre constant (baisse visée de 1,2 point). Indicateur de suivi. | Wiem Assadi |
| Parcours de planification d’une réunion trop long | M14 : 5 clics pour S3 et 3 clics pour S1, depuis le tableau de bord étudiant. | Cause commune : aucune mesure de l’usage avant la phase Measure. Le menu *Meetings* ouvre la liste, mais la création exige de passer par *Projects*. | Ajouter au tableau de bord un lien vers l’écran de réunion existant du projet, sans nouvelle fonction, puis rejouer S1 et S3 avec Playwright en conservant le rôle, le point de départ et la règle de comptage. | M14 : au plus 3 clics pour chaque parcours. La réunion créée apparaît dans la liste. | Ismail Mohamed |

## Contrôles de fusion et re-mesure

Le service de mesure (`infra/mesure/`) sert de point de départ. Les contrôles de fusion appliqueront l’ensemble des seuils du Quality Gate ([contrat de qualité](../contrat-qualite.md), section 4). Ils bloqueront notamment au premier secret détecté (M3) ou si la couverture M9 du nouveau code descend sous 60 %. M2 et M17 partent de 36 paquets et de 11 occurrences : ils seront d’abord affichés sans bloquer, puis deviendront bloquants dès que la correction correspondante sera fusionnée (règle de transition, version 1.5 du contrat). La cible finale de M17 inclut également les occurrences sérieuses. M13 et M7 seront contrôlés après le déploiement sur le staging.

Le premier déploiement automatisé valide le fonctionnement du pipeline. La cible de fréquence fixée dans le contrat est d’au moins **deux déploiements de staging par semaine**. Les mesures seront rejouées sur `v1-final` avec les mêmes outils et paramètres, sur les périmètres définis en phase Measure.

## Métriques sans ligne dédiée

Pour la qualité à l’utilisation, le lien entre action et métrique est une hypothèse, que la re-mesure de la phase Control vérifiera.

| Métrique | Valeur v0 et cible v1 | Décision |
| --- | --- | --- |
| Orientées objet (DIT, LCOM, PF) | DIT maximal 1 ; LCOM moyen 0 ; PF non défini | Aucune action : une seule classe sur 31 est mesurable en LCOM et aucun défaut n’apparaît. Suivi seulement. |
| Lighthouse, performance et bonnes pratiques | 100 sur les six écrans | Aucune action : vérifier que la v1 ne régresse pas. |
| Lighthouse, SEO | 82 sur les six écrans | Aucune action : l’application s’utilise après connexion. Suivi seulement. |
| M16 | 92,33 ; cible ≥ 90 | Cible déjà atteinte : le Quality Gate empêche une régression. |
| DORA, délai de mise en production | 21,9 h via fusion ; cible ≤ 12 h | Actions Workflow Git et CI. La revue obligatoire peut l’allonger : à surveiller. |
| DORA, temps de rétablissement | Médiane 23,2 h ; cible ≤ 12 h | Actions CI et Déploiement continu. |
| QU1, QU2, QU3 | 62 %, 24 % et 3,5 ; cibles 85 %, 60 % et 5,0 | Actions Parcours réunion, Boutons et Tâches. |
| QU4 | 44 sur 100 ; cible ≥ 65 | Mêmes actions que QU1. |
| QU5 | 3,57 sur 5 ; cible ≥ 4,2 | Actions Dépendances vulnérables et Erreurs ignorées. |
| M1 | 0 ; cible 0 | Cible déjà atteinte : le Quality Gate la maintient. |
| M5 | 0 sur 3 ; cible 100 % | Les trois hotspots sont revus avec l’action Dépendances vulnérables. |
| M8 | 8 hors faux positif ; cible 0 | Quatre dans `TasksPage.tsx` (S1082, action Tâches ; les quatre S6848 du même fichier sont des *code smells*), les quatre autres avec l’action Boutons. |
| M4, M6, M11, M15 | Non mesurables (0 test) | Mesurées par les tests que crée l’action Absence de tests. |
| Dette technique | 1 393 min ; pas de cible | Baisse avec les corrections des points chauds. Suivi seulement. |

## Motifs et constats reportés

« Au passage » signifie : corrigé si une action du plan modifie déjà le fichier, une fois ses tests écrits.

| Motif ou chantier | Poids en v0 | Décision |
| --- | --- | --- |
| Fonctions trop complexes | 13 défauts, gravité 63 | Reporté, corrigé au passage. Aucune mesure du contrat n’échoue, et réécrire ces fonctions sans tests risquerait une régression. |
| Code mort et imports superflus | 51 défauts, gravité 61 | Les déclarations inutilisées qui bloquent le build sont corrigées par l’action CI. Le reste au passage. |
| Rendu React inefficace | 12 défauts, gravité 36 | Reporté, corrigé au passage. Aucun effet mesurable : la performance Lighthouse est à 100. |
| Typage laxiste et syntaxe datée, hors rapports HTML | Mineurs pour l’essentiel | Reporté, corrigé au passage. |
| Chantier Réunions, authentification, projets | 164 min, 13 constats | Les deux erreurs ignorées sont corrigées par l’action Erreurs ignorées. Le code mort de `meeting.service.ts` et la syntaxe de `project.controller.ts` sont reportés, corrigés au passage. |

## Sources

- **Preuves du projet** — [Pareto des défauts](pareto.csv), [points chauds de dette technique](hotspots-v0.csv), [mesures v0](../mesures/v0/) et [contrat de qualité](../contrat-qualite.md). Le tableau suit les six colonnes et les sept chantiers de l’énoncé du projet, sections 3.4 et 4.1 à 4.7.
