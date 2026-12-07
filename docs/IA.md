# Déclaration d'usage de l'intelligence artificielle

Ce fichier est tenu à jour tout au long du projet, conformément à la charte d'usage de l'IA (section XI de l'énoncé). Chaque entrée précise quatre choses :

- l'outil utilisé ;
- la tâche confiée ;
- ce que l'équipe a **gardé**, **modifié** ou **rejeté** ;
- la raison de ce choix.

## Outil utilisé

| Outil                               | Version         | Mode d'usage                                                                               |
| ----------------------------------- | --------------- | ------------------------------------------------------------------------------------------ |
| Claude (application Claude Desktop) | Claude Opus 5.5 | Assistant conversationnel. Toutes ses productions ont été relues et décidées par l'équipe. |
| ChatGPT / Codex                     | non tracée      | Génération et exécution de scripts de mesure (sections 5 et 6). Productions relues, corrigées et validées par l'équipe. |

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

### 5. Mesures orientées objet et web

- **Outil utilisé** : ChatGPT / Codex.
- **Tâches** : préparer et exécuter les scripts de mesure orientée objet et web sur `v0-baseline`, puis rédiger une première version du compte rendu à partir des résultats.
- **Choix de mesure** : le compilateur TypeScript distingue les classes, les interfaces et les composants React fonctionnels. Le LCOM reste sans valeur quand le partage de champs d’instance ne peut pas être évalué.
- **Vérification critique** : la commande de build du frontend échoue sur la référence. Sa sortie est conservée. Vite sert à produire le bundle pour les audits sans corriger le code mesuré.
- **Complément M14** : ajout de deux parcours Playwright à partir du compte étudiant. Les clics de connexion sont documentés séparément. La création de réunion est vérifiée par la réponse HTTP et l’affichage dans la liste.
- **Complément orienté objet après relecture** : ajout du PF et de la moyenne LCOM au script et réexécution sur `v0-baseline`. Le PF sans dénominateur est conservé comme valeur non définie. La moyenne LCOM est accompagnée du nombre de classes mesurables.

### 6. Indicateurs DORA (Wiem ASSADI)

|            | |
| ---------- | --- |
| **Outil utilisé** | ChatGPT / Codex. |
| **Tâche** | Écrire `scripts/dora/dora_v0.py`, qui reconstitue les quatre indicateurs DORA depuis Git, produire les exports de `docs/mesures/v0/dora/` et rédiger la section Measure correspondante. |
| **Rejeté** | Une première version attribuait chaque correctif à toutes les livraisons antérieures partageant un fichier : elle donnait 13 livraisons problématiques et 18,6 %, un chiffre non reproductible. La règle a été ramenée à la livraison la plus récente, puis corrigée par une revue manuelle. L’IA proposait aussi de retenir la détection par mots-clés telle quelle ; les deux passes de formatage et les quatre correctifs sans livraison imputable ont été écartés après lecture des diffs. Enfin, les niveaux de la grille DORA n’ont pas été repris comme résultats : les proxys ne mesurent pas la production. |
| **Gardé** | Le script, le fichier de revue `revue-correctifs.csv` et les exports JSON et CSV. Chaque correctif a été vérifié par `git blame` sur la version précédente, puis par la première livraison de la ligne principale contenant le commit fautif. |
| **Vérifié par l’équipe** | Nous avons comparé les identifiants d’arbre de `v0-baseline` à ceux des deux dépôts d’origine : ils sont identiques, ce qui garantit que la mesure porte bien sur l’état zéro. Le script a été relancé avec et sans le fichier de revue pour retrouver le résultat brut et le résultat ajusté. |

### 7. Relecture critique de la section DORA (Claude)

|            | |
| ---------- | --- |
| **Outil utilisé** | Claude (relecture externe). |
| **Tâche** | Relire la section Measure DORA avant intégration : cohérence avec le chapitre Define et avec l’énoncé, exactitude des chiffres, unités, reproductibilité de la commande. |
| **Gardé** | Le script, le fichier de revue, la distinction résultat brut / résultat ajusté et l’avertissement que les quatre valeurs sont des proxys, pas des mesures de production. |
| **Corrigé après vérification** | (1) La soutenance n’est plus comptée comme déploiement : elle contredit « aucune mise en service réelle » du chapitre Define et se déroule en local (`nodemon`, CORS `localhost`). La fréquence passe à 0 ; la variante « 1 déploiement » est reportée à 0,035/semaine, sans être le résultat. (2) L’arithmétique du 12,9 % était fausse : cinq livraisons plus deux correctifs tardifs donnent 7 sur 70, soit 10,0 % ; 12,9 % n’est qu’une enveloppe haute, non défendable. (3) `corrections_hors_fenetre` valait 0 alors que deux correctifs sont hors fenêtre : le script compte désormais les correctifs déclarés sans livraison dont la livraison fautive est identifiée et trop ancienne (2). (4) Les médianes du chapitre Define (11,2 h et 0,6 h, ouverture→fusion d’une PR via `gh api`) ne sont pas celles de Measure (35,7 h et 7,8 h, auteur→fusion) : la différence de définition est explicitée, et la mesure DORA retient auteur→arrivée sur `main`. (5) `--branch HEAD` et `--generated-at` sont ajoutés à la commande de rejeu pour que deux exécutions donnent des fichiers identiques. |
| **Rejeté** | Conserver un déploiement au seul motif que l’énoncé évoque « souvent une seule mise en service, le jour de la soutenance » : l’énoncé parle de mises en service réelles, et la variante est documentée. Rejeté aussi de supprimer la borne à 12,9 % : elle est conservée, mais présentée comme une enveloppe explicitement non retenue. |
