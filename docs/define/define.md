# Phase Define : charte de projet, SIPOC et voix du client

Ce document regroupe les trois livrables de cadrage de la phase Define. Ils s'appuient sur les données du questionnaire et de la fiche d'observation (`docs/questionnaire/`). Les métriques et les seuils qui en découlent sont fixés dans le [contrat de qualité](../contrat-qualite.md).

## 1. Charte de projet

| Rubrique | Contenu |
|---|---|
| **Titre** | Amélioration de la qualité de PFE Tracker par une démarche DMAIC DevOps × Qualité |
| **Équipe** | Montaha Sakly (cheffe de projet), Wiem Assadi, Ismail Mohamed. Define et Analyze en groupe ; Measure, Improve et Control répartis entre les membres. |
| **Produit** | PFE Tracker, application web de suivi des projets de fin d'études (sprints, user stories, tâches, réunions, rapports). Backend Node.js/Express en TypeScript, frontend React, base MongoDB. |
| **Contexte (business case)** | Étudiants et encadrants suivent aujourd'hui un PFE par e-mail et messagerie. PFE Tracker doit centraliser ce suivi, mais l'application d'origine n'a ni tests, ni intégration continue, ni déploiement, et les premiers utilisateurs peinent à s'en servir. Une application peu fiable ou mal protégée ne remplacera pas les e-mails. |
| **Énoncé du problème** | Les premiers utilisateurs peinent à réaliser seuls des tâches courantes, comme trouver leur sprint ou planifier une réunion, et doutent de la protection de leurs données. Le code n'est ni testé ni contrôlé avant sa fusion, et aucune version n'a été mise en service. |
| **Objectif** | Démontrer, au tag `v1-final` et avec les mêmes outils et paramètres qu'au tag `v0-baseline`, que l'application respecte les seuils du contrat de qualité en sécurité, en fiabilité et en capacité d'interaction, et qu'elle est construite, testée et déployée automatiquement sur un staging. |
| **Périmètre inclus** | Code du dépôt PFE Tracker (backend et frontend), workflow Git, pipeline CI/CD, conteneurisation, déploiement sur un staging, mesures de qualité. |
| **Hors périmètre** | Nouvelles fonctionnalités métier, refonte graphique complète, mise en production réelle auprès de l'établissement. |
| **Parties prenantes** | Clients : étudiants et encadrants (académiques et en entreprise). Commanditaires : enseignants des modules DevOps et Qualité logicielle. Réalisation : l'équipe. |
| **Jalons** | Define, Measure, Analyze terminés à la validation de mi-parcours (09/12/2026). Improve puis Control jusqu'à la soutenance finale (date fixée par les enseignants). |
| **Risques et contraintes** | Équipe de trois personnes ; code non conçu pour être testé ; mises à jour majeures de dépendances pouvant casser l'application ; outils gratuits uniquement ; mesure v1 obligatoirement faite avec les mêmes outils et paramètres que v0. |

## 2. SIPOC

Le processus étudié est le **cycle de développement et de livraison** de PFE Tracker : c'est lui qui produit la qualité (ou les défauts) que perçoivent les utilisateurs.

| Fournisseurs (S) | Entrées (I) | Processus (P) | Sorties (O) | Clients (C) |
|---|---|---|---|---|
| Équipe de développement | Besoins et retours des utilisateurs | 1. Recueillir et prioriser les besoins | Version de PFE Tracker déployée | Étudiants |
| Utilisateurs (étudiants, encadrants) | Code source du dépôt | 2. Développer sur une branche | Rapports de mesure (SonarQube, Lighthouse, DORA…) | Encadrants académiques et en entreprise |
| Registre npm (bibliothèques) | Dépendances npm | 3. Relire et fusionner (PR) | Historique Git et PR relues | Équipe de maintenance |
| GitHub (dépôt, Actions) | Configuration et variables d'environnement | 4. Construire et tester (CI) | Images Docker versionnées | Enseignants (jury) |
| Outils de mesure (SonarQube, npm audit, Gitleaks, Lighthouse, axe-core, Playwright) | Contrat de qualité (seuils) | 5. Mesurer la qualité (Quality Gate) | | |
| Docker | | 6. Déployer sur le staging et vérifier la santé | | |

**État de chaque étape en v0 :**

| Étape | État en v0 |
|---|---|
| 1. Besoins | aucune trace écrite des priorités des utilisateurs |
| 2. Développement | 33 commits directs sur `main` |
| 3. Revue | 27 PR sur 42 sans revue |
| 4. Construction et tests | aucune CI, 0 test, le build frontend échoue |
| 5. Mesure | aucune mesure de qualité |
| 6. Déploiement | aucune mise en service en 199 jours |

## 3. Voix du client (VOC) et arbre CTQ

### 3.1 Recueil

- **Questionnaire** : 7 répondants, 5 étudiants et 2 encadrants (1 académique, 1 en entreprise).
- **Observation** : 6 scénarios réalisés sur l'application, 21 passages observés.

### 3.2 Ce que disent les clients

**Irritants actuels (question 2.1 et 3.1)** :
- Informations dispersées entre e-mails, messages et fichiers : 5 étudiants sur 5.
- L'encadrant valide en retard ou de façon informelle : 5 étudiants sur 5.
- L'étudiant ne met pas son avancement à jour : 2 encadrants sur 2.

**Verbatims (questions 2.2, 3.2 et 5.2)** :
- « L'encadrant valide toujours en retard » (étudiant).
- « L'étudiant a pris du retard sans m'en informer régulièrement » (encadrant en entreprise).
- « Les informations et les avancées sont dispersées, ce qui complique la centralisation et le suivi » (encadrante académique).
- « La manière d'accéder à un sprint, puis une user story, puis une tâche » (étudiant, ce qu'il changerait).
- « Rendre la navigation entre les différentes phases plus claire et plus simple » (encadrante académique).

**Ce qui compte le plus (question 4.3, 3 choix sur 6)** :
- « Mes documents et mon compte sont protégés » : 6 sur 7.
- « Elle ne plante pas et ne perd pas mes données » : 5 sur 7.

**Ce que montre l'observation** :
- 62 % des scénarios réussis sans aide (13 sur 21).
- Planifier une réunion (S3) : 1 étudiant sur 5 seulement y arrive sans aide.
- Facilité perçue (SEQ) : 3,5 sur 7.

### 3.3 De la voix du client aux CTQ

| Voix du client | Besoin | Caractéristique ISO 25010 | CTQ (mesurable) | v0 | Cible v1 |
|---|---|---|---|---|---|
| « Mes documents et mon compte sont protégés » (priorité choisie par 6 sur 7) | Données et comptes protégés | Sécurité | M2 dépendances vulnérables *high*/*critical* | 36 | 0 |
| | | | M3 secrets dans le dépôt | 0 | 0 |
| | | | M5 hotspots de sécurité revus | 3 non revus | 100 % |
| « Elle ne plante pas et ne perd pas mes données » (priorité choisie par 5 sur 7) | Application qui fonctionne sans erreur | Fiabilité | M8 bugs (note de fiabilité) | 9 (C) | 0 (A), hors faux positif |
| | | | M9 couverture de tests | 0 % | ≥ 50 % sur le backend |
| | | | M13 santé après déploiement | route absente | HTTP 200 |
| « La manière d'accéder à un sprint, puis une user story, puis une tâche » ; observation | Trouver et faire les actions sans aide | Capacité d'interaction | QU1 scénarios réussis sans aide | 62 % | ≥ 85 % |
| | | | M14 clics pour planifier une réunion | 5 | ≤ 3 |
| | | | M17 violations d'accessibilité critiques | 11 | 0 |
| | | | QU4 satisfaction (SUS court) | 44/100 | ≥ 65 |
| « Les informations et les avancées sont dispersées » | Suivi centralisé et à jour | Adéquation fonctionnelle | — | — | Couvert par les fonctionnalités existantes ; hors périmètre (pas de nouvelle fonctionnalité) |

Le dernier besoin est réel, mais il demande de nouvelles fonctionnalités : il est noté et laissé hors périmètre, conformément à la charte.
