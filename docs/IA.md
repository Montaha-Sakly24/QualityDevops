# Déclaration d'usage de l'intelligence artificielle

Ce fichier est tenu à jour tout au long du projet, conformément à la charte d'usage de l'IA (section XI de l'énoncé). Chaque entrée précise quatre choses :

- l'outil utilisé ;
- la tâche confiée ;
- ce que l'équipe a **gardé**, **modifié** ou **rejeté** ;
- la raison de ce choix.

## Outil utilisé

| Outil                               | Version                   | Mode d'usage                                                                                                            |
| ----------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Claude (application Claude Desktop) | Claude Opus 5.5, puis 5.6 | Assistant conversationnel. Toutes ses productions ont été relues et décidées par l'équipe.                              |
| ChatGPT / Codex                     | non tracée                | Génération et exécution de scripts de mesure (sections 5 et 6). Productions relues, corrigées et validées par l'équipe. |

---

## Phase 1 - Define (5 et 6 décembre 2026)

### 1. Vérifier nos choix de modèles de qualité

|                                     |                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tâche**                           | Vérifier notre choix de caractéristiques ISO/IEC 25010:2023 pour le **modèle de qualité du produit** (Sécurité, Fiabilité, Capacité d'interaction) et pour le **modèle de qualité à l'utilisation** (Efficacité, Efficience, Satisfaction). Vérifier que chaque mesure a un outil et un seuil, et que ces choix sont cohérents avec les résultats du questionnaire. Proposer la rédaction des tableaux. |
| **Gardé**                           | Les trois caractéristiques du produit et leurs sous-caractéristiques, avec le vocabulaire de la version 2023 (_Capacité d'interaction_, _Absence de défaut_, _Inclusivité_). La justification des caractéristiques écartées.                                                                                                                                                                            |
| **Modifié ou vérifié par l'équipe** | Nous avons validé les seuils un par un. Ils restent provisoires jusqu'à la mesure de l'état zéro : la couverture minimale de 60 % sera revue une fois la v0 connue. Toute révision se fera par commit dans le contrat de qualité.                                                                                                                                                                       |
| **Point critique relevé**           | L'IA a signalé que, depuis la révision de 2023, le modèle de qualité à l'utilisation ne fait plus partie de la norme 25010. Il est désormais publié dans l'ISO/IEC 25019:2023. Nous avons vérifié ce point dans le cours (famille SQuaRE). Nous gardons le vocabulaire du cahier des charges et indiquons l'équivalent dans la 25019.                                                                   |

### 2. Vérifier l'audit DevOps de l'existant

|                          |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Tâche**                | Vérifier notre audit DevOps, point par point : workflow Git, tests, conteneurisation, CI, déploiement, supervision, documentation, secrets. Recompter les chiffres à partir des sources : nombre de fichiers et de lignes de code (`find` et `wc`, lignes vides exclues), nombre de commits, de branches, de PR et de revues, commits poussés directement sur `main`, délai de fusion des PR (`git log` et `gh api` sur les dépôts d'origine). Rechercher des tests, des Dockerfile, des workflows de CI et toute automatisation du déploiement. |
| **Gardé**                | Les chiffres recalculés : 180 commits, 15 PR relues sur 42, 33 commits poussés directement sur `main`, 0 test, 0 exécution de CI, 0 tag. Le constat que `JWT_SECRET=secret` reste dans l'historique Git.                                                                                                                                                                                                                                                                                                                                         |
| **Vérifié par l'équipe** | Nous avons relancé l'application en local pour confirmer les constats (démarrage sans `.env.example`, origine CORS écrite en dur dans le code).                                                                                                                                                                                                                                                                                                                                                                                                  |

### 3. Fichiers de travail générés au-delà du cahier des charges

|            |                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tâche**  | Préparer les livrables de la phase Define.                                                                                                                                                                                                                                                                                                                                              |
| **Rejeté** | L'IA a créé un fichier `.md` par sous-section (`1.1-questionnaire.md` … `1.4-…`, `fiche-de-cadrage.md`, `rapport/01-define.md`). En relisant l'énoncé (§ 1.5 et arborescence § IX), nous avons constaté que seul `docs/contrat-qualite.md` est exigé dans le dépôt. Le contenu a été intégré au rapport LaTeX unique, puis les brouillons ont été supprimés avant la création du dépôt. |
| **Gardé**  | Les exports anonymisés du questionnaire et le script de calcul dans `docs/questionnaire/`, pour que les mesures d'usage puissent être refaites.                                                                                                                                                                                                                                         |

---

## Phase 2 - Measure

### 4. Rattacher les constats SonarQube aux CWE de l'ISO 5055 (Montaha SAKLY)

|            |                                                                                                                                                                                                                                                                                                                                              |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tâche**  | Aider à écrire le service d'analyse conteneurisé (`infra/mesure/`) et à relier les règles SonarQube aux CWE de la liste ISO 5055.                                                                                                                                                                                                            |
| **Gardé**  | Le service d'analyse, que nous avons relancé deux fois sur une base vierge pour vérifier qu'il redonne les mêmes chiffres.                                                                                                                                                                                                                   |
| **Rejeté** | L'IA proposait de classer la complexité cognitive et les imports inutilisés en Maintenabilité ISO 5055. En comparant avec la liste officielle des CWE (vue CWE-1305 du MITRE), nous avons constaté que leurs CWE n'y figurent pas : nous les avons laissés hors ISO 5055, avec la raison écrite dans `infra/mesure/correspondance-cwe.json`. |

### 5. Mesures orientées objet et web (Ismail Mohamed)

- **Outil utilisé** : ChatGPT / Codex.
- **Tâches** : préparer et exécuter les scripts de mesure orientée objet et web sur `v0-baseline`, puis rédiger une première version du compte rendu à partir des résultats.
- **Choix de mesure** : le compilateur TypeScript distingue les classes, les interfaces et les composants React fonctionnels. Le LCOM reste sans valeur quand le partage de champs d’instance ne peut pas être évalué.
- **Vérification critique** : la commande de build du frontend échoue sur la référence. Sa sortie est conservée. Vite sert à produire le bundle pour les audits sans corriger le code mesuré.
- **Complément M14** : ajout de deux parcours Playwright à partir du compte étudiant. Les clics de connexion sont documentés séparément. La création de réunion est vérifiée par la réponse HTTP et l’affichage dans la liste.
- **Complément orienté objet après relecture** : ajout du PF et de la moyenne LCOM au script et réexécution sur `v0-baseline`. Le PF sans dénominateur est conservé comme valeur non définie. La moyenne LCOM est accompagnée du nombre de classes mesurables.

### 6. Indicateurs DORA (Wiem Assadi)

ChatGPT / Codex a aidé à écrire `scripts/dora/dora_v0.py`, produire les exports `docs/mesures/v0/dora/`, ajouter `dora` à `infra/mesure/compose.yaml` et rédiger la section DORA. Les résultats ont été vérifiés par `git blame`, lecture des diffs, rejeu identique octet pour octet, empreinte SHA-256 et contrôle des arbres `v0-baseline`.

### 7. Relecture critique de la section DORA

Claude a relu la section ; retenues les corrections soutenance ≠ déploiement, arithmétique `7/70 = 10,0 %`, `corrections_hors_fenetre=2`, délais Define vs DORA et reproductibilité. Rejeté de compter la soutenance sans mise en service réelle.

### 8. Mesures dans la CI (Montaha SAKLY)

Claude a aidé à conteneuriser les mesures objet et web et à écrire le workflow `mesures.yml` (PR #7). Nous avons vérifié que la CI redonne les chiffres de `v0-baseline`.

## Phase 3 - Analyze

### 9. Pareto et Ishikawa

Claude a aidé à écrire `scripts/analyse/pareto.py`, à ajouter l'export par fichier et des groupes dupliqués dans `infra/mesure/sonar.mjs`, et à construire les diagrammes (PR #9). Nous avons revu le classement des règles en motifs et recompté les chiffres cités.

### 10. Points chauds de dette technique

|                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tâche**                           | Écrire `scripts/analyse/hotspots.py`, croiser la dette SonarQube par fichier avec la churn Git des dépôts d'origine, produire `docs/analyse/hotspots-v0.csv` et rédiger la section 4.3.                                                                                                                                                                                                                                                                                                                                            |
| **Gardé**                           | Le croisement au premier quintile, ex aequo inclus. La fragilité combine deux dimensions : la dette de remédiation (minutes), retenue plutôt que la gravité 1-3-9, et la duplication (`duplicated_lines` de `iso5055/fichiers.csv`, ajoutée après la relecture de la PR #8). Un fichier est fragile s'il entre dans le top 20 % de l'une ou l'autre. La dette fait apparaître `meeting.controller.ts` et `auth.service.ts`, porteurs chacun d'un `S2486` d'une heure, que la gravité masque. Les compteurs sont figés dans le CSV. |
| **Modifié ou vérifié par l'équipe** | Nous avons relu les 11 fichiers, validé les deux critères de fragilité et fixé la règle des six mois par rapport au dernier commit d'origine (30/03/2026), et non à la date de rédaction. Après ajout de la duplication, la liste reste à 11 points chauds : les cinq fichiers les plus dupliqués (quatre modules Swagger et `dashboard.service.ts`, 124 à 183 lignes) sont peu modifiés (1 à 3 commits) et rejoignent la liste « peut attendre ».                                                                                 |
| **Rejeté**                          | Le critère de gravité seul, qui remplace deux fichiers à forte dette de fiabilité par des fichiers à 9 et 12 minutes. Rejeté aussi le classement par volume de duplication sans la churn : il aurait promu les modules Swagger, froids depuis décembre 2025. Le script garde `--critere gravite` pour reproduire la sensibilité.                                                                                                                                                                                                   |
| **Point critique**                  | Le dépôt `QualityDevops` ne contient pas l'historique du produit : la churn doit être lue dans les clones privés de `2ING-PROJECT/backend` et `frontend`, puis figée dans le CSV.                                                                                                                                                                                                                                                                                                                                                  |

### 11. Plan d’action

- **Outil** — ChatGPT / Codex pour la première version, Claude pour les corrections.
- **Tâche** — Aider l’équipe à structurer le plan d’action, à l’intégrer au §4.4 dans Overleaf, à vérifier les références officielles et la compilation, puis à préparer sa version Markdown dans [le dépôt](analyse/plan-action.md).
- **Gardé** — Les constats mesurés en v0, leur lien avec les causes observées et les cibles du contrat qualité.
- **Modifié après lecture de l’énoncé** — La première proposition couvrait les défauts prioritaires. Le tableau final a été complété avec les six colonnes et les sept chantiers d’Improve exigés. La version du dépôt précise la différence entre un premier déploiement réussi et la cible de fréquence du contrat.
- **Après la première relecture de Montaha** — La répartition initiale est validée. Le plan précise les chantiers Tâches et Rapports HTML et fixe la cible de duplication à 7,0 %. Le paragraphe de références techniques a été retiré du §4.4.
- **Corrigé ensuite (décembre 2026)** — Nous avons comparé le plan à l’énoncé (§ 3.4) et relevé les écarts. Claude a aidé à les corriger, dans le §4.4 et dans le dépôt ; l’équipe a décidé des changements :
  - chaque métrique témoin vient de la phase Measure, chaque cause est reliée à l’Ishikawa et chaque cible porte sur sa métrique ;
  - les responsables sont rééquilibrés (4/4/5) ;
  - « livraison » et « mise en service » sont définies ;
  - les métriques et les motifs sans action ont une décision écrite ;
  - M2 et M17 suivent une règle de transition (contrat, version 1.5).
- **Point critique** — M7 et M12 n’ont pas pu être mesurées en v0 : le plan le dit explicitement, sans valeur estimée.

## Phase 4 - Improve

### Reproduction du staging et suivi de M7

Codex a préparé la [synthèse locale M7](mesures/m7-local.md) à partir de l'export JSON et de la vérification Docker. Le rapport ne permet pas de rattacher les alertes à un commit précis.

Codex a proposé les en-têtes nginx, la procédure de [reproduction du staging](staging.md) et la lecture hors ligne des rapports. Les tests du lecteur utilisent des données fictives. Seul un rapport du staging correspondant à la version évaluée permet de renseigner M7.

La première politique de sécurité du contenu a laissé trois alertes Medium. Une politique plus stricte bloquait certains styles des notifications et des listes. La correction utilise des empreintes de styles et un nonce par réponse. Les contrôles locaux dans Chrome avec API simulée couvrent six écrans. Ils ne valident pas le déploiement.

### 12. Tests automatisés du backend (Wiem Assadi)

Claude a aidé à écrire les 10 tests, la configuration de Jest et l'étape de couverture dans la CI (PR #18). Wiem a fixé le cadre, puis validé l'ordre des actions et le plan. Rejeté : une version de `mongodb-memory-server` avec 3 failles critiques. Corrigé : un calcul de couverture faux (41,6 % au lieu de 7,5 %) et des tests d'intégration qui échouaient dans la CI.

### 13. Erreurs ignorées (Wiem Assadi)

Claude a aidé à corriger les 8 erreurs ignorées du périmètre de Wiem, 3 bugs trouvés en relisant ce code, et à écrire les tests des cas d'échec. Wiem a validé le plan et le périmètre avant toute modification. Corrigé : le premier plan changeait seulement l'adresse de renouvellement de session, ce qui aurait effacé l'utilisateur enregistré.

### 14. CI, sécurité, Docker et déploiement (Montaha SAKLY)

- **Outil** : Claude
- **Tâche** : aide à l'écriture du pipeline (`ci.yml`, `infra/ci/`), à la correction du build et des dépendances (M2), au traitement des 3 _hotspots_ (M5), à la route `/health`, aux Dockerfiles, au déploiement (`scripts/deploy.sh`), au scan ZAP du staging (`scripts/scan-zap.sh`) et au test de charge k6 (`scripts/measure/m12-charge.js`) (PR nº 14 à 17, 19, 20, 24, 32 et 43).
- **Gardé** : les cinq étapes de la CI, les deux étapes de déploiement et les seuils du contrat. M2 est passée de 37 à 0, M5 de 3 à 0.
- **Erreur de l'IA rattrapée par le pipeline** : le premier passage de la CI signalait 448 faux secrets, des identifiants de nos rapports SonarQube. L'exception Gitleaks proposée n'avait aucun effet : le Quality Gate a refusé la PR une seconde fois.
- **Rejeté** : la deuxième version de cette exception. Un faux secret ajouté exprès n'était plus détecté, car les deux fichiers étaient ignorés en entier. La version retenue ne vise que ces identifiants.
- **Vérification** : mêmes réponses de l'API avant et après la mise à jour de Mongoose, puis essai des pages par Wiem (PR nº 16). `/health` a été testée avec et sans MongoDB, et l'application lancée avec `docker compose up`, y compris sur le poste de Wiem (PR nº 20). `deploy.sh` a été essayé en local avec une version correcte, une version en panne (retour à la précédente) et une version inexistante. Le test k6 a été essayé avec des pannes provoquées : la première version ne comptait pas les requêtes bloquées, un délai de 10 s par requête a corrigé ce défaut. M12 mesurée sur le staging : 0 % d'erreurs 5xx.
- **Ce que nous en retenons** : une option décrite dans la documentation peut rester sans effet dans la version utilisée. Une règle de sécurité se teste aussi avec un cas qui doit échouer.

### 15. Accessibilité web (M17 et M18)

Codex a aidé à relier les rapports axe-core aux composants React, à corriger les noms accessibles, les contrastes et les commandes au clavier, puis à vérifier le seuil M17. Le script `node scripts/measure/accessibilite.mjs docs/mesures/v0/web` retrouve 11 occurrences critiques, 8 sérieuses et 71 noms accessibles sur 82.

Le contrôle local utilise des réponses API simulées, les dépendances disponibles hors ligne et axe-core 4.10.2. Il faut confirmer les résultats avec la version 4.14.1 du projet et les données de démonstration. Le menu fermé ne figure plus dans l’arbre d’accessibilité. Il faut donc aussi vérifier le menu ouvert, le retour du focus et la fermeture par Échap. Pour M18, on recalcule le dénominateur à partir des occurrences effectivement évaluées.

### 16. Commandes et formulaire de tâches

Codex a aidé à remplacer les quatre filtres cliquables par des boutons et à séparer la vérification de l’encadrant de l’enregistrement. La page et le formulaire recherchaient deux fois le même utilisateur. Le formulaire réutilise désormais l’identifiant obtenu à la première recherche.

Après compilation du frontend et installation des dépendances de `scripts/measure`, lancer `node --test scripts/measure/taches.test.mjs` à la racine. Le test Playwright simule les réponses HTTP et vérifie la navigation au clavier, le refus d’un étudiant, le compte introuvable, les erreurs du service, la création et la modification. Il ne mesure pas le backend. Les constats S1082, S6848 et S2486 restent à confirmer avec SonarQube.

### 17. Accès aux réunions depuis le tableau de bord (M14)

Codex a aidé à transformer le compteur de réunions en lien vers la page du projet et à adapter le scénario Playwright S3. Le scénario S1 reste identique. S3 compte chaque clic après connexion, sans clic pour la saisie au clavier, et conserve le parcours par Projects si le raccourci est absent. Le test vérifie le projet envoyé à l'API, le statut HTTP 201 et la présence de la réunion dans la liste.

Sur le commit 7029e18, la mesure Docker donne 3 clics pour S1 et 5 pour S3. Les essais locaux avec réponses simulées reproduisent ce résultat puis donnent 3 et 3 avec le raccourci. Seule la re-mesure Docker sur la version modifiée permet de confirmer le gain avec le backend et les données de démonstration du projet.

### 18. Rapports HTML, Swagger et mesures M4, M6, M11 et M15 (Wiem Assadi)

Claude a aidé à corriger le typage des rapports HTML (PR #22), à regrouper les blocs Swagger répétés (PR #23), puis à écrire les tests de sécurité, de robustesse et des formulaires, et à corriger les défauts trouvés. Wiem a validé les plans des PR #22 et #23 avant toute modification. Vérification : les nouveaux tests ont d'abord été lancés sur l'ancien code, où 10 tests du backend et 4 des 8 tests de formulaires échouaient.

## Phase 5 - Control

### 19. README et tableau de bord (Wiem Assadi)

Claude a aidé à rédiger le `README.md`, à préparer `docs/tableau-de-bord.md` et à y reporter les mesures des tests et de DORA sur `v1-final`. Vérification : le lancement avec Docker a été essayé sur une copie neuve et le lancement pour développer sur une base vide ; les valeurs v0 ont été comparées aux rapports de `docs/mesures/v0/`. L'essai a montré que les tests échouent si le téléchargement de MongoDB dépasse 10 minutes ; le README explique comment l'éviter.

### Vérification des parcours, du staging et du questionnaire (Ismail Mohamed)

Codex a aidé à documenter la reproduction du staging, à contrôler les exports et à rédiger les sections Improve et Control. Le recalcul sur les six fichiers axe-core donne 57 noms conformes sur 57. Les quatre tests du lecteur M7 passent. La lecture du rapport de la livraison 1.0.88 confirme le respect des deux seuils. Les captures Playwright illustrent une exécution locale avec réponses simulées. Elles ne constituent pas une enquête auprès des participants.

L'IA a aussi aidé à préparer le questionnaire et une simulation des réponses, à anonymiser les fichiers v1 et à recalculer QU1 à QU5 avec le script du dépôt. Les notes transmises comme réelles sont identiques à celles de la simulation. Leur origine reste donc à confirmer, et le tableau de bord ne déclare pas ces cibles atteintes ([détail](questionnaire/staging/README.md)). Claude a repéré que cette réserve avait disparu des documents et a aidé à la rétablir.

### 20. Quality Gate, version finale et re-mesure (Montaha SAKLY)

- **Outil** : Claude
- **Tâche** : aide au blocage de M9 dans le Quality Gate (PR nº 38), à la correction du dernier bug M8 et au contrat 1.6 (PR nº 39), au code de la démonstration du refus (PR nº 41), à la préparation des livraisons, à la pose du tag `v1-final`, au lancement de M12 et à la lecture des rapports ISO 5055. Aide aussi à la rédaction des sections de Montaha dans le chapitre Control du rapport.
- **Gardé** : le calcul de M9 à partir du rapport de Jest et du tag `v0-baseline`, avec le seuil du contrat (60 %). Les valeurs v1 viennent des rapports des outils, rangés dans `docs/mesures/v1/`.
- **Oubli corrigé** : le pipeline préparé en Improve ne contrôlait pas M9, alors que le contrat la déclare bloquante. L'écart a été vu en relisant le chapitre Improve, puis corrigé par la PR nº 38.
- **Rejeté** : l'exploration de ZAP avec un navigateur (option `-j`), proposée dans la première version de `scripts/scan-zap.sh`. À l'essai, elle ouvrait de nombreux Firefox et dépassait les délais. Nous gardons le scan _baseline_ standard, prévu par le contrat.
- **Vérification** : le refus a été prouvé sur GitHub, avec M9 à 55,6 % (PR nº 41). Le lecteur M7 a été essayé avec une alerte High fictive et un rapport absent, et le scan avec un réseau inexistant : les trois cas sont refusés. Le seul bug SonarQube restant en v1 est le faux positif déjà documenté en v0.
- **Limites** : le scan ZAP ne couvre pas les écrans qui demandent une connexion. M12 est mesurée sur un seul poste : elle prouve l'absence d'erreurs, pas la rapidité.
- **Ce que nous en retenons** : un seuil écrit dans le contrat ne protège rien tant que le pipeline ne l'applique pas. Il faut le vérifier avec un cas qui doit échouer.

### 21. Vérification des mesures et rapport (Wiem Assadi)

Claude a aidé à rédiger les parties de Wiem dans les chapitres Improve et Control du rapport, et à préparer deux captures de GitHub. Wiem a remis en question les résultats DORA et demandé une vérification complète. Corrigé : le script donnait 0 livraison problématique sans pouvoir repérer les corrections dans nos fusions groupées ; une revue manuelle a été ajoutée. Précisé : la limite de M4 sur les fichiers PDF, et la couverture, alignée sur la valeur du pipeline (88,46 %).

Claude a aussi trouvé pourquoi la CI de la PR nº 51 échouait alors qu'elle ne changeait que des documents : les fichiers de test, écrits avec son aide (section 12), téléchargeaient MongoDB en même temps. Le téléchargement se fait maintenant une seule fois, avant les tests.

### 22. Rapport et relectures de PR (Montaha SAKLY)

Claude a aidé à rédiger et à corriger les chapitres Define, Measure, Analyze et Improve du rapport, et à mettre en forme des sections d'autres membres dans Overleaf. Il a aussi aidé Montaha à relire des PR : vérification des chiffres et du code, puis préparation des commentaires publiés depuis son compte.

## Analyse critique

### Où l'IA nous a aidés

- **Écrire du code d'outillage** : pipeline, conteneurs de mesure, scripts de calcul et tests (sections 4 à 14 et 18).
- **Vérifier** : recompter les chiffres du rapport et comparer nos documents à l'énoncé. La relecture du contrat a montré que le pipeline ne contrôlait pas M9 (section 20).
- **Trouver des défauts** : 3 bugs ont été trouvés en relisant le code des erreurs ignorées (section 13).

### Où elle nous a induits en erreur ou fait perdre du temps

| Proposition de l'IA | Comment l'erreur a été vue | Section |
| --- | --- | --- |
| Exception Gitleaks sans effet, puis trop large | Le Quality Gate a refusé la PR une seconde fois ; un faux secret de test n'était plus détecté | 14 |
| Version de `mongodb-memory-server` avec 3 failles critiques | Version écartée | 12 |
| Couverture annoncée à 41,6 % au lieu de 7,5 % | Calcul repris et corrigé | 12 |
| Règles classées à tort en ISO 5055 | Comparaison avec la liste officielle des CWE | 4 |
| Test de charge qui ne comptait pas les requêtes bloquées | Essai avec une panne provoquée | 14 |
| Scan ZAP avec navigateur, trop lent | Essai en local : délais dépassés | 20 |

### Ce que nous avons appris

- **Une réponse bien écrite peut être fausse.** Il faut la comparer à une source : un rapport d'outil, une liste officielle ou le code.
- **Un contrôle doit aussi être essayé avec un cas qui doit échouer.** L'exception Gitleaks et le test de charge semblaient corrects avant cet essai.
- **Le pipeline protège aussi contre les erreurs de l'IA**, car il applique les mêmes seuils à tout le code, quel que soit son auteur.
- **La décision reste à l'équipe** : les seuils, les cibles et les limites acceptées sont écrits dans le contrat et dans le tableau de bord.
