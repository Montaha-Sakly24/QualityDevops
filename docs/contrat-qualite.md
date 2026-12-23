# Contrat de qualité : PFE Tracker

> **Ce fichier fait référence.** Il fixe ce que l'on mesure, avec quel outil, et à partir de quel seuil le résultat est acceptable.
> Le Quality Gate du pipeline applique **ces seuils**, et non les valeurs par défaut des outils.
> Toute modification d'un seuil doit passer par un commit sur ce fichier. Le message de commit donne la justification, par exemple :
> `docs(contrat): couverture M9 60 % -> 50 % ; v0 mesurée à 0 %, 60 % irréaliste en 4 semaines`.

| | |
|---|---|
| **Version du contrat** | 1.6, lecture de M9 dans le rapport de Jest |
| **Normes** | ISO/IEC 25010:2023 (qualité du produit) · modèle de qualité à l'utilisation de l'ISO/IEC 25010:2011, équivalent ISO/IEC 25019:2023 · ISO/IEC 5055 (qualité du code source) |
| **Références de mesure** | Tag `v0-baseline` (état zéro), tag `v1-final` (état final) |
| **Détail** | Rapport, chapitre Define ; justification des seuils en section 1 bis ci-dessous |

---

## 1. Qualité du produit (ISO/IEC 25010:2023)

Caractéristiques retenues :

- **Sécurité** : priorité n° 1 pour 6 répondants sur 7.
- **Fiabilité** : priorité n° 2 pour 5 répondants sur 7.
- **Capacité d'interaction** : seuls 62 % des scénarios sont réussis sans aide.

Pour chaque mesure, la colonne « Bloquant » indique si un dépassement du seuil fait échouer le pipeline.

### Sécurité

| ID | Sous-caractéristique | Mesure | Outil | Seuil | Bloquant | Cible v1 |
|---|---|---|---|---|---|---|
| M1 | Confidentialité | Vulnérabilités dans le code / note de sécurité | SonarQube | 0 vulnérabilité (note A) sur tout le code | ✅ | 0 vulnérabilité (note A) |
| M2 | Confidentialité | Dépendances vulnérables de niveau *high* ou *critical* | `npm audit --audit-level=high` | 0 | ✅ après correction (transition, § 1 bis) | 0 |
| M3 | Confidentialité | Secrets présents dans le dépôt et dans l'historique | Gitleaks | 0 | ✅ | 0 |
| M4 | Confidentialité | Routes protégées qui renvoient 401 ou 403 sans jeton valide ou sans le bon rôle | Jest + Supertest | 100 % | ✅ (via les tests) | 100 % |
| M5 | Intégrité | *Security hotspots* revus | SonarQube | 100 % des hotspots revus sur le nouveau code | ✅ | 100 % sur tout le code |
| M6 | Intégrité | Requêtes malformées ou injectées acceptées par l'API | Jest + Supertest | 0 | ✅ (via les tests) | 0 |
| M7 | Authenticité | Alertes du scan dynamique (cookies, en-têtes de sécurité) | OWASP ZAP *baseline*, sur staging | 0 *High* | ✅ (stage CD) | 0 *High*, 0 *Medium* |

### Fiabilité

| ID | Sous-caractéristique | Mesure | Outil | Seuil | Bloquant | Cible v1 |
|---|---|---|---|---|---|---|
| M8 | Absence de défaut | Bugs, toutes sévérités / note de fiabilité (mode standard de SonarQube) | SonarQube | 0 nouveau bug sur le nouveau code | ✅ | 0 bug (note A) sur tout le code, hors faux positifs documentés |
| M9 | Absence de défaut | Couverture de tests (lignes) du nouveau code backend | Jest `--coverage`, lu par `infra/ci/quality-gate.mjs` | ≥ 60 % | ✅ | ≥ 50 % sur l'ensemble du backend |
| M10 | Absence de défaut | Taux de réussite des tests | Jest, Vitest | 100 % | ✅ | 100 % |
| M11 | Tolérance aux pannes | Réponses 500 ou arrêts du serveur sur des cas anormaux | Jest + Supertest | 0 | ✅ (via les tests) | 0 |
| M12 | Disponibilité | Taux d'erreurs 5xx avec 50 utilisateurs simultanés pendant 60 s | k6, sur staging | — | ❌ (mesure ponctuelle) | 0 % |
| M13 | Disponibilité | Réponse du healthcheck `/health` après déploiement | `deploy.sh` + `healthcheck` Docker | 200 | ✅ (stage CD) | 200 |

### Capacité d'interaction

| ID | Sous-caractéristique | Mesure | Outil | Seuil | Bloquant | Cible v1 |
|---|---|---|---|---|---|---|
| M14 | Opérabilité | Nombre de clics pour atteindre le sprint en cours (S1) et pour planifier une réunion (S3) | Playwright | — | ❌ | ≤ 3 |
| M15 | Protection contre les erreurs de l'utilisateur | Formulaires principaux qui bloquent une saisie invalide et affichent un message | Vitest + Testing Library | 100 % des formulaires testés | ✅ (via les tests) | 100 % |
| M16 | Inclusivité | Score d'accessibilité Lighthouse (moyenne sur 6 écrans : `/login`, `/projects`, `/sprints`, `/user-stories`, `/tasks`, `/meetings`) | Lighthouse CI | ≥ 80 | ✅ | ≥ 90 |
| M17 | Inclusivité | Violations d'accessibilité de niveau *critical* | axe-core | 0 | ✅ après correction (transition, § 1 bis) | 0 *critical*, 0 *serious* |
| M18 | Inclusivité | Boutons et liens qui ont un nom accessible | axe-core | — | ❌ | 100 % |

## 1 bis. Justification des seuils

Le Quality Gate applique ces seuils, et non les valeurs proposées par défaut par les outils.

| Seuil | Mesures | Pourquoi |
|---|---|---|
| 0 | M1, M2, M3, M6, M8, M11, M17 | La sécurité est la première priorité des répondants. Une seule faille, un seul secret publié ou un seul plantage suffit à exposer les comptes ou à perdre des données. Pour `npm audit`, seuls *high* et *critical* bloquent, car une partie des alertes plus faibles n'a pas encore de correctif publié. |
| 100 % | M4, M5, M10, M15 | Un test qui échoue ou une route non protégée est un défaut connu. Pour M5, « revu » veut dire que chaque hotspot a été examiné puis corrigé ou accepté avec une justification. |
| ≥ 60 % | M9 (nouveau code) | La valeur par défaut de SonarQube est 80 %. Nous partons de zéro test, sur un code qui n'a pas été écrit pour être testé, à trois : 60 % couvre les cas nominaux et les cas d'erreur des services. Le « nouveau code » est compté à partir du tag `v0-baseline`. La cible globale de 50 % sur le backend (environ 8 500 lignes) reste réaliste. |
| ≥ 80 | M16 | Lighthouse classe 90 à 100 comme bon et 50 à 89 comme à améliorer. 80 évite de bloquer pour des détails mineurs tout en refusant une vraie régression ; la cible de 90 correspond à la zone « bon ». La moyenne porte sur les six écrans parcourus dans les scénarios. |
| 0 *High* | M7 | ZAP bloque sur les alertes graves. Les alertes *Medium* (par exemple la politique CSP) dépendent de la configuration du serveur web : elles sont visées en v1 sans bloquer dès le départ. |
| 200 | M13 | Tout autre code après déploiement signifie que la version ne doit pas être mise en service. |
| — | M12, M14, M18 | Mesures ponctuelles hors pipeline : une cible v1, pas de blocage. |

**Nouveau code ou tout le code.** Le « nouveau code » est compté à partir du tag `v0-baseline`. M1 porte sur tout le code, car la v0 compte déjà 0 vulnérabilité : le seuil peut être tenu dès le premier pipeline. M5 et M8 portent sur le nouveau code : la v0 compte 3 *hotspots* non revus et 9 bugs, et un seuil sur tout le code bloquerait chaque PR, même une PR qui n'ajoute que des tests, tant que ces défauts ne sont pas corrigés. Leur correction sur tout le code reste la cible v1.

**Transition pour M2 et M17.** Ces deux mesures portent sur toute l'application, et la v0 dépasse déjà leur seuil : 36 paquets *high* ou *critical* pour M2, 11 occurrences *critical* pour M17. Un blocage immédiat arrêterait toutes les PR, même celles qui n'en corrigent qu'une partie. Chaque mesure est donc d'abord exécutée et affichée dans la CI sans bloquer. Elle devient bloquante dès que sa correction est fusionnée, c'est-à-dire dès qu'elle atteint 0 sur `develop`, et au plus tard avant le tag `v1-final`. Les seuils (0) et les cibles v1 ne changent pas. M3 n'est pas concerné : la v0 compte 0 secret, il bloque dès le premier pipeline.

**Mode de SonarQube.** M1 et M8 sont lus dans le mode standard de SonarQube (types *Bug* et *Vulnerability*, notes de A à E). En mode standard, la note A exige 0 bug de toute sévérité ; un bug mineur donne B, un bug majeur C. Le mode MQR, qui compte une violation par qualité logicielle touchée, est cité en complément seulement ; v0 et v1 utilisent le même mode.

**Faux positifs.** Un faux positif est déclaré dans `infra/mesure/faux-positifs.json`, avec sa raison. La mesure garde le chiffre brut, et le tableau de bord donne les deux valeurs, brute et hors faux positifs documentés, en v0 comme en v1.

Ces seuils restent provisoires jusqu'à la mesure de l'état zéro. S'ils se révèlent irréalistes, ils seront révisés par un commit sur ce fichier, avec la raison dans le message.

## 2. Qualité à l'utilisation

Les mesures se font par mise en situation, avec 6 scénarios, le questionnaire et la fiche d'observation Google Forms. Les valeurs sont calculées par [`docs/questionnaire/calcul_qualite_utilisation.py`](questionnaire/calcul_qualite_utilisation.py). La v0 a été mesurée en local ; la v1 sera mesurée sur le staging.

| ID | Caractéristique | Mesure | v0 (mesuré) | Cible v1 |
|---|---|---|---|---|
| QU1 | Efficacité | Scénarios réussis sans aide | 62 % (13 sur 21) | ≥ 85 % |
| QU2 | Efficience | Scénarios réalisés « vite » ou « normalement » | 24 % (5 sur 21) | ≥ 60 % |
| QU3 | Efficience perçue | Facilité perçue (SEQ, de 1 à 7) | 3,5 | ≥ 5,0, aucun scénario sous 4 |
| QU4 | Satisfaction (utilité) | Score SUS court, sur 100 | 44,0 | ≥ 65 |
| QU5 | Satisfaction (confiance) | Confiance dans la protection des données (de 1 à 5) | 3,57 | ≥ 4,2 |

Pour QU2, l'observateur note « vite fait » quand le participant enchaîne les étapes sans hésiter ni revenir en arrière, et « normalement » quand il hésite un peu mais trouve seul. QU4 vient de six items repris du SUS, notés de 1 à 5 : un item positif vaut sa note moins 1, un item négatif 5 moins sa note, et la somme (sur 24) est ramenée sur 100. Ce n'est pas le SUS standard à dix items : le score ne se compare pas à la moyenne de référence du SUS (68), et la cible de 65 mesure seulement le progrès entre v0 et v1.

## 3. Mesures suivies sans seuil bloquant (phase Measure)

Ces familles sont exigées par l'énoncé. Elles sont mesurées en v0 et en v1 avec les mêmes outils, mais ne font pas partie du modèle ciblé :

- **ISO 5055** : les 4 caractéristiques, dont la maintenabilité et l'efficacité de performance, avec la densité de violations (SonarQube). La maintenabilité n'est pas ciblée, mais elle est suivie (dette technique, densité de violations, LCOM) pour qu'un refactoring en phase Improve puisse être justifié par un défaut mesuré.
- **Métriques orientées objet** : outil précisé en phase Measure.
- **Métriques web** : performance, bonnes pratiques et SEO (Lighthouse).
- **Les 4 indicateurs DORA.**

## 3 bis. Indicateurs DORA : cibles v1

Les définitions et la méthode sont dans le rapport, chapitre Measure (section « Indicateurs DORA »). La v0 est mesurée sur 199 jours, du premier au dernier commit. Les exports sont dans `docs/mesures/v0/dora/`. La v0 est reproductible avec `scripts/dora/dora_v0.py`, en local ou en conteneur : `docker compose -f infra/mesure/compose.yaml run --rm dora`. Pour une comparaison octet pour octet, fixer `GENERATED_AT`. Aucune mise en service réelle n'a eu lieu : la soutenance n'est pas comptée comme déploiement, car elle se déroule sur un poste local (`nodemon`, CORS `localhost`).

| Indicateur | v0 mesuré | Cible v1 | Mesure en v1 |
|---|---|---|---|
| Fréquence de déploiement | 0 mise en service sur 199 jours | ≥ 2 déploiements staging par semaine | Jobs de déploiement réussis dans le pipeline, images taguées |
| Délai de livraison (auteur→`main`) | 12,6 h en médiane ; 21,9 h via fusion | ≤ 12 h en médiane via fusion | `scripts/dora/dora_v0.py` rejoué sur `v1-final`, même règle |
| Taux de livraisons problématiques | 7,1 % (5 sur 70) après revue ; 11,4 % brut | ≤ 5 %, 0 correctif de build livré, 0 régression de build | Même script, même fenêtre de 48 h, revue manuelle de la v1 |
| Temps de rétablissement | 23,2 h en médiane ; 46,0 h au maximum | ≤ 12 h en médiane ; ≤ 24 h au maximum | Même script, appariement livraison-correctif |

Deux précautions de lecture. D'abord, la fréquence v0 n'est pas une référence de performance : elle vaut 0 parce qu'il n'existe aucune chaîne de déploiement ; la cible v1 mesure l'existence de cette chaîne, pas un progrès de cadence. Ensuite, le taux v0 porte sur les livraisons sur `main` (70), conformément à la définition de l'énoncé, et non sur les déploiements : avec 0 déploiement, le CFR de DORA au sens strict serait indéfini. La comparaison v0/v1 se fait donc à règle identique, sur la valeur ajustée (7,1 %) et non sur la valeur brute (11,4 %), que l'heuristique par mots-clés surestime.

## 4. Quality Gate : récapitulatif des contrôles bloquants

| Stage du pipeline | Contrôle | Seuil |
|---|---|---|
| Test | M10 tests (M4, M6, M11 et M15 en font partie) | 100 % réussis |
| Analyse | M1 vulnérabilités (tout le code) ; M8 bugs, M5 hotspots et M9 couverture (nouveau code) | 0 vulnérabilité (note A), 0 nouveau bug, 100 % des hotspots revus, ≥ 60 % |
| Sécurité | M2 `npm audit`, M3 Gitleaks | 0 *high*, 0 secret |
| Web | M16 Lighthouse accessibilité, M17 axe-core | ≥ 80, 0 *critical* |
| Déploiement staging | M13 healthcheck, M7 ZAP | 200, 0 *High* |

M2 et M17 sont affichés sans bloquer jusqu'à la fusion de leur correction, puis bloquants (règle de transition, § 1 bis).

Trois contrôles de sécurité sont bloquants (`npm audit`, Gitleaks, OWASP ZAP), un de plus que les deux contrôles DevSecOps exigés.

## 5. Definition of Done

Une tâche est terminée seulement si toutes les conditions suivantes sont remplies :

1. La PR est fusionnée dans `develop` après au moins une revue.
2. Le pipeline est vert et le Quality Gate de la section 4 est respecté.
3. La modification est couverte par des tests, si elle modifie du code.
4. Elle n'introduit ni secret ni vulnérabilité *high*.
5. La documentation est à jour.
6. La modification est vérifiée sur le staging.

Les critères 2 et 6 s'appliquent dès que le pipeline et le staging sont en place (phase Improve).

## Historique des modifications

Ce tableau résume les versions. La justification de chaque changement de seuil figure dans le message du commit correspondant, qui fait foi.

| Version | Date | Modification | Justification |
|---|---|---|---|
| 1.0 | 06/12/2026 | Création du contrat (phase Define) | Questionnaire de 7 répondants (§ 1.1), audit DevOps (§ 1.4) |
| 1.1 | 07/12/2026 | M8 : « bloquants ou critiques » retiré, seuil sur le nouveau code ; M5 sur le nouveau code ; M1 sur tout le code ; mode standard et faux positifs précisés | « Bloquants ou critiques » contredisait la note A ; v0 = 9 bugs (0 bloquant, note C) et 3 *hotspots* non revus |
| 1.2 | 07/12/2026 | Section 3 bis : cibles v1 des quatre indicateurs DORA | Mesure v0 : 0 mise en service, 12,6 h de délai médian, 7,1 % de livraisons problématiques, 23,2 h de rétablissement. La soutenance n'est pas comptée comme déploiement (démonstration locale) ; la cible de fréquence mesure la mise en place du staging |
| 1.3 | 07/12/2026 | Cibles v1 DORA validées : fréquence ≥ 2 déploiements staging/semaine, délai via fusion ≤ 24 h, taux ≤ 7 % + 0 correctif de build, rétablissement médian ≤ 24 h + max ≤ 48 h | Relecture demandée de la proposition v1 `12 h / 5 % / 8 h` : seuils plus ambitieux, mais non soutenus par la v0 ni nécessaires pour fixer une cible v1 ; proposition retenue plus simple. Ajout `docker compose run dora`, retrait des doublons repo `mesure-dora.tex` et `dora.md`, raccourcissement `docs/IA.md`. Références corrigées vers `docs/mesures/v0/dora/`. Choix justifié en message de commit.
| 1.4 | 07/12/2026 | Cibles DORA v1 renforcées : délai via fusion ≤ 12 h, taux ≤ 5 % + 0 correctif de build + 0 régression de build, rétablissement médiane ≤ 12 h + maximum ≤ 24 h ; fréquence inchangée | Choix retenu après relecture : compromis plus strict que la v0 sans retenir `12 h / 5 % / 8 h` comme version finale ; `8 h` préciser si médiane ou maximum ; retenu ici `12 h / 5 % / médiane 12 h + maximum 24 h`. Conteneurisation DORA complétée : clonage automatique, provenance, `OUT`, nom `dora-v1`.
| 1.5 | 22/12/2026 | M2 et M17 : affichés sans bloquer jusqu'à la fusion de leur correction, puis bloquants ; seuils et cibles v1 inchangés | v0 = 36 paquets et 11 occurrences : un blocage immédiat arrêterait toutes les PR |
| 1.6 | 23/12/2026 | M9 : le rapport de Jest est lu par le Quality Gate, et non par SonarQube ; périmètre précisé (backend) ; seuil et cible inchangés | Le SonarQube de la CI repart de zéro à chaque passage : il ne connaît pas le nouveau code. Le frontend n'a pas de tests unitaires |
