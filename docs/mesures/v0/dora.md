# Measure — Indicateurs DORA

## Référence

Les mesures portent sur le tag `v0-baseline` (commit `330fa9b408c43e723311d58c0949ffbdc361a451`). Le contenu de ses arbres `backend-main` et `frontend-main` est identique à celui des deux dépôts d’origine analysés, `backend` (`104c9b1d53d59805d61db3ee5a9fb780a179dbcd`) et `frontend` (`e3a4a32f4ad04de40d8ac8a85da59fc91c3a1c63`). L’égalité se vérifie en comparant les identifiants d’arbre : `git rev-parse v0-baseline:backend-main` renvoie `fe22252819648dbcf35735b4f0952997cb026f1a`, soit exactement l’arbre de `backend@104c9b1`.

La période mesurée va du premier commit, le 12 septembre 2025, au dernier commit, le 30 mars 2026, soit 199 jours. La date de soutenance n’est consignée ni dans le dépôt ni dans un document du projet : elle n’est donc pas utilisée. La ligne principale est `HEAD`, épinglé sur les deux SHA ci-dessus (`origin/main` au moment du clone) : elle contient 70 livraisons, 33 commits poussés directement et 37 fusions, qui ont amené 97 commits supplémentaires.

## Quatre proxys, et ce qu’ils ne mesurent pas

Le projet n’a jamais été livré automatiquement : il n’existe ni pipeline de déploiement, ni environnement de production, ni supervision. Les quatre indicateurs DORA sont donc reconstitués à partir de Git. Chaque définition est adaptée au contexte et le tableau indique précisément ce qui est mesuré.

| Indicateur | Définition retenue | Ce que le proxy ne mesure pas |
| --- | --- | --- |
| Fréquence de déploiement | Nombre de mises en service réelles divisé par la durée de vie du projet | Aucun déploiement automatisé, aucun environnement de production : la valeur mesure une absence, pas une cadence |
| Délai de mise en production | Temps médian entre la date d’auteur d’un commit et son arrivée sur `HEAD` : date de la fusion, ou date de commit pour un push direct | Le temps de build, de validation et de déploiement, qui n’existe pas ici |
| Taux de livraisons problématiques | Part des livraisons de la ligne principale suivies, dans les 48 heures, d’un correctif qui touche un fichier ou un contrat livré | La notion d’incident en production : aucun incident n’est tracé |
| Temps de rétablissement | Délai entre la livraison fautive et le correctif qui la répare | Le délai de détection, faute de supervision : la détection est supposée immédiate |

Trois précisions de vocabulaire, parce qu’elles changent la lecture des chiffres.

**Aucune mise en service réelle.** L’énoncé prévoit qu’un projet étudiant compte souvent une seule mise en service, le jour de la soutenance (cahier des charges, p. 5). Nous ne retenons pas cette convention comme résultat principal : une soutenance est une démonstration locale (`npm start` lance `nodemon`, le CORS est écrit en dur sur `localhost:5173`), sans build de production, sans environnement déployé et sans utilisateur. L’audit Define conclut d’ailleurs à « aucune mise en service réelle ». La fréquence vaut donc 0. La variante conforme à la convention de l’énoncé, qui compte la soutenance pour un déploiement, donnerait 1 événement sur 199 jours, soit 0,035 par semaine (0,15 par mois) ; elle ne change pas l’interprétation.

**Les deux taux n’ont pas le même dénominateur.** La fréquence se divise par les déploiements (0 ici) ; le taux de livraisons problématiques se divise par les livraisons sur la ligne principale (70), conformément à la définition de l’énoncé : « part des livraisons ayant nécessité un correctif immédiat ». Au sens strict de DORA, le *change failure rate* se divise par les déploiements ; avec zéro déploiement il serait indéfini. Le chiffre de 7,1 % est donc un proxy sur les livraisons, pas le CFR de DORA, et il est nommé ainsi dans tout le document.

**Le nom de l’énoncé, et le nôtre.** L’énoncé appelle ce troisième indicateur « taux de déploiements problématiques » et le définit comme « la part des livraisons ayant nécessité un correctif immédiat » (p. 5). Comme aucun déploiement n’a eu lieu, nous l’appelons « taux de livraisons problématiques » : c’est la même définition, appliquée aux livraisons de la ligne principale.

## Résultats

Les quatre valeurs proviennent d’une seule exécution du script `scripts/dora/dora_v0.py`, avec Python 3.15.0 et Git 2.56.0, sur des clones des deux dépôts d’origine.

```bash
python scripts/dora/dora_v0.py \
  --repo ../dora-origine/backend ../dora-origine/frontend \
  --branch HEAD --deployments 0 \
  --review-file docs/mesures/v0/dora/revue-correctifs.csv \
  --csv-dir docs/mesures/v0/dora \
  --out docs/mesures/v0/dora/dora-v0.json \
  --generated-at 2026-12-07T12:00:00+01:00
```

| Indicateur | Valeur à l’état zéro | Outil |
| --- | ---: | --- |
| Fréquence de déploiement | **0,00 par semaine** : aucune mise en service réelle sur 199 jours (0,035 par semaine si l’on compte la soutenance) | `scripts/dora/dora_v0.py`, `git log --first-parent` |
| Délai de mise en production | **12,6 h** en médiane (0,52 jour), 27,4 h en moyenne, 41,7 h au 75ᵉ centile, 209,9 h au maximum | `scripts/dora/dora_v0.py`, dates d’auteur et de commit |
| Taux de livraisons problématiques | **7,1 %** après revue manuelle (5 livraisons sur 70) ; 11,4 % avant revue (8 sur 70) | `scripts/dora/dora_v0.py`, revue `revue-correctifs.csv` |
| Temps de rétablissement | **23,2 h** en médiane, 22,8 h en moyenne, 46,0 h au maximum | `scripts/dora/dora_v0.py`, appariement livraison-correctif |

Les détails par dépôt et par livraison sont dans `dora-v0.json`, `livraisons-backend.csv` et `livraisons-frontend.csv`.

Le chapitre Define annonce « 11,2 h » et « 0,6 h » de délai médian. Ce sont des délais d’ouverture de PR à fusion, lus avec `gh api` ; le délai mesuré ici part du commit et inclut l’attente sur la branche avant l’ouverture de la PR. Les deux ne se comparent pas : 11,2 h et 0,6 h ne doivent pas être opposés à 35,7 h et 7,8 h. C’est la définition DORA (commit → état livrable) qui est retenue, et c’est elle que la v1 devra améliorer.

- **Fréquence de déploiement.** Zéro mise en service sur 199 jours. Le chiffre traduit l’absence de chaîne de livraison, pas la performance de l’équipe : il n’y a jamais eu de déploiement automatisé à mesurer. Il ne dit rien non plus de la qualité du logiciel. La variante « soutenance = 1 déploiement », autorisée par l’énoncé, vaut 0,035 par semaine ; nous la reportons pour la transparence, sans en faire le résultat.
- **Délai de mise en production.** La médiane de 12,6 h est tirée vers le bas par les 33 poussées directes : 31 ont un délai nul (même auteur et même committer), les deux autres 29 s et 52 s. Les commits arrivés par une fusion attendent 21,9 h en médiane ; le backend est plus lent (14,3 h en médiane globale, 35,7 h via fusion) que le frontend (3,0 h et 7,8 h). Le maximum de 209,9 h vient de la pull request #10, dont la branche est restée ouverte neuf jours ; quatre des cinq plus longs délais appartiennent à cette même branche.
- **Taux de livraisons problématiques.** La détection automatique par mots-clés trouve 11 correctifs, dont 9 seulement sont de vrais correctifs : deux passes de formatage sont écartées. Sur ces 9, 4 n’entrent pas dans le taux : 2 sont tardifs (`aeb6412` à 123 h et `2fa7b9b` à 2 853 h), 1 a été corrigé à l’intérieur de sa propre PR avant d’atteindre `main` (`031f328`) et 1 est un ajout de règle, pas la réparation d’une ligne livrée (`2917f80`). Il reste 5 livraisons fautives sur 70. Le résultat brut (8 sur 70) est surestimé par la règle de recouvrement de fichiers.
- **Temps de rétablissement.** Les cinq rétablissements vont de 0,2 h à 46,0 h. La médiane de 23,2 h est peu robuste : avec un échantillon de cinq, elle bascule à 0,3 h si l’on resserre la fenêtre à 24 heures. Le maximum reste sous 48 h, ce qui indique que les régressions sont corrigées le jour même ou le lendemain, mais l’absence de supervision empêche de savoir combien de temps elles ont réellement duré en production.

## Détail par dépôt

| Mesure | Backend | Frontend |
| --- | ---: | ---: |
| Livraisons sur la ligne principale | 45 | 25 |
| Commits poussés directement | 25 | 8 |
| Fusions | 20 | 17 |
| Délai médian (h) | 14,3 | 3,0 |
| Délai médian via fusion (h) | 35,7 | 7,8 |
| Délai maximal (h) | 209,9 | 48,1 |
| Livraisons problématiques, brut | 6 (13,3 %) | 2 (8,0 %) |
| Livraisons problématiques, ajusté | 3 (6,7 %) | 2 (8,0 %) |
| Correctifs hors fenêtre identifiés | 2 | 0 |
| Rétablissement médian (h) | 23,2 | 23,1 |

## Revue manuelle des correctifs

La détection automatique repose sur les mots-clés `fix`, `correct`, `bug`, `hotfix`, `répar` et sur le recouvrement de fichiers entre une livraison et un correctif postérieur. Deux limites rendent la revue nécessaire : un mot-clé ne prouve pas qu’un défaut fonctionnel a été corrigé, et un fichier commun ne prouve pas que la livraison est fautive. Pour chaque correctif candidat, on a donc demandé à `git blame`, sur la version juste avant le correctif, quel commit avait écrit les lignes supprimées, puis on a cherché la première livraison de la ligne principale qui contient ce commit. Le fichier `revue-correctifs.csv` consigne les 11 décisions, avec la raison et le SHA de la livraison retenue.

| Correctif | Livraison imputée | Décision | Justification |
| --- | --- | --- | --- |
| `10f554d` | `b18534d` | retenue | Signature `HttpError` et imports cassés, introduits 0,3 h avant |
| `269ce8d` | `bb5e463` | retenue | Champs `studentId` invalides introduits par la PR #2, livrée 23,2 h avant ; `f651fbe` n’est qu’un renommage |
| `c37d458` | `1e9cfbb` | faux positif | Indentation et import inutilisé, aucun défaut fonctionnel |
| `099f3c7` | `403916f` | faux positif | Passe de formatage sur 20 fichiers, ne corrige aucun défaut |
| `aeb6412` | `ee8df5e` | sans livraison | Refactor du stockage, lignes corrigées introduites 123 h avant, hors fenêtre |
| `1cbf76d` | `099f3c7` | retenue | Import `htmlReportController` cassé par le renommage, route `/api/html-reports` hors service |
| `031f328` | — | sans livraison | Documentation Swagger corrigée dans la même PR #15 avant la fusion : le défaut n’a jamais atteint `main` |
| `2fa7b9b` | `cc63ded` | sans livraison | Complète une règle de `createProject` introduite par `d0412d1`, livrée 2 853 h (118,9 jours) avant, hors fenêtre |
| `2917f80` | — | sans livraison | Ajout d’une garde de réactivation et d’un code d’erreur : diff purement additif, aucune ligne livrée n’est corrigée |
| `5860bb1` | `3db8c45` | retenue | `getAll` renommé `getAllReports` sans mise à jour de `MeetingsPage` : rupture de contrat, sans fichier commun |
| `e3a4a32` | `38f9778` | retenue | Chaîne non terminée introduite par la résolution de conflit `a1b24f9`, build cassé |

Deux cas montrent la limite de l’heuristique de fichiers. `269ce8d` corrige du code que `bb5e463` avait livré, mais le fichier a été renommé et migré de JavaScript vers TypeScript entre-temps : l’heuristique remonte donc au renommage, 11,7 h plus tard seulement. `5860bb1` corrige l’appel à une méthode renommée dans un autre fichier : aucun fichier commun, mais une rupture de contrat réelle, détectable seulement par revue. À l’inverse, `2fa7b9b` et `2917f80` partagent un fichier sans lien de cause à effet.

## Sensibilité à la fenêtre de correction

La fenêtre de 48 heures est un choix. Le tableau la fait varier.

| Fenêtre | Livraisons problématiques | Taux | Rétablissement médian (h) |
| --- | ---: | ---: | ---: |
| 24 h | 3 | 4,3 % | 0,3 |
| 48 h | 5 | 7,1 % | 23,2 |
| 72 h | 5 | 7,1 % | 23,2 |

Le taux est stable au-delà de 48 h ; c’est la médiane du rétablissement qui dépend fortement de la fenêtre, parce que les deux valeurs extrêmes (0,2 h et 0,3 h) sont des correctifs de build et de signature, corrigés dans l’heure.

Quatre chiffres encadrent le taux, et il faut les distinguer :

- **5 sur 70 (7,1 %)** : résultat retenu, correctifs livrés puis corrigés dans les 48 h.
- **7 sur 70 (10,0 %)** : en ajoutant `aeb6412` (123 h) et `2fa7b9b` (2 853 h), deux corrections réelles mais hors fenêtre. C’est la borne « correctifs tardifs ».
- **9 sur 70 (12,9 %)** : en ajoutant les quatre correctifs non imputables. Cette borne n’est pas défendable : `031f328` n’a jamais été livré et `2917f80` n’est pas un correctif. Elle sert seulement d’enveloppe haute.
- **8 sur 70 (11,4 %)** : résultat brut de l’heuristique, avant revue, qui compte deux passes de formatage.

## Comparabilité v0 / v1

La comparaison v0 → v1 n’a de sens qu’à règle identique. Quatre différences sont à garder en tête.

1. **Déploiements.** En v1, la fréquence se lira dans le pipeline (tags d’image, jobs de déploiement réussis), pas dans Git. Les 0 déploiements de la v0 ne sont pas comparables à des déploiements staging : c’est le passage de « aucune chaîne » à « une chaîne » qui est mesuré.
2. **Détection des correctifs.** En v1, les commits suivront *Conventional Commits* et les PR seront relues : `fix:` désignera un correctif de façon fiable. En v0, l’heuristique par mots-clés surestime (deux passes de formatage sur onze candidats). La référence v0 à comparer est donc la valeur ajustée (7,1 %), pas la valeur brute (11,4 %).
3. **Délai.** Le délai v1 inclura le build et le déploiement, absents en v0. Pour rester comparable, on continuera à publier le délai auteur→fusion, et on ajoutera séparément le délai fusion→staging.
4. **Revues.** En v1, une PR non relue sera un écart au processus ; en v0, `gh` n’est pas disponible et les revues ne sont pas vérifiables. Le nombre de PR relues n’est donc pas une série comparable.

Les cibles v1 sont fixées dans `docs/contrat-qualite.md` (section 3 bis) : au moins 2 déploiements staging par semaine, délai médian via fusion ≤ 24 h, taux de livraisons problématiques ≤ 7 %, rétablissement médian ≤ 24 h et aucun correctif de build livré.

## Limites

- **Aucun déploiement réel.** Les quatre indicateurs mesurent la ligne principale d’un dépôt, pas un environnement de production. Le taux de livraisons problématiques et le temps de rétablissement sont des proxys : ils supposent qu’un défaut livré sur `main` a été détecté et corrigé immédiatement, sans supervision pour le prouver.
- **Zéro mise en service.** La fréquence vaut 0 par construction : elle mesure l’absence de chaîne de livraison, pas la performance de l’équipe. La variante « soutenance = 1 déploiement » est reportée, mais la date exacte de la soutenance n’est pas documentée.
- **Dénominateur du taux.** Le taux porte sur 70 livraisons, pas sur des déploiements. C’est la définition de l’énoncé, mais ce n’est pas le CFR de DORA au sens strict : avec zéro déploiement, celui-ci serait indéfini.
- **Détection par mots-clés.** Les messages de commit ne suivent aucune convention. Un correctif sans mot-clé est manqué, un mot-clé sans correctif est un faux positif. La revue manuelle corrige les seconds, pas les premiers.
- **Condition d’immédiateté.** Deux correctifs arrivent plus de 48 heures après leur livraison : `aeb6412` à 123 h et `2fa7b9b` à 2 853 h. Les compter porterait le taux à 7 livraisons sur 70, soit 10,0 %. Le chiffre de 7,1 % ne décrit donc que les régressions corrigées dans les 48 heures, conformément à la définition retenue.
- **Heuristique de fichiers.** Elle rate les ruptures de contrat et les renommages, et elle confond deux modifications d’un même fichier sans lien. La revue manuelle corrige les cas identifiés, pas les cas non examinés.
- **Petit échantillon.** Cinq livraisons problématiques ne suffisent pas à conclure sur une tendance. Les valeurs servent de référence pour comparer v0 et v1, pas de diagnostic.
- **Frontière des dépôts.** Une régression frontend causée par un changement d’API backend n’est imputée qu’au dépôt qui contient le correctif. Aucun cas de ce type n’a été trouvé ici, mais la mesure ne le détecterait pas.
- **Historique réécrit.** Des commits de branche rebasés peuvent apparaître avec une date d’auteur antérieure à leur livraison. Le script borne les délais négatifs à zéro et compte ces cas : zéro anomalie sur 130 commits.
- **Traçabilité GitHub.** `gh` n’est pas disponible sur le poste de mesure. Les revues de pull request ne sont donc pas vérifiées ; seules les fusions visibles dans Git sont comptées.
- **Fenêtre et revue.** Le taux dépend de la fenêtre de 48 h et des onze décisions de revue. Le fichier `revue-correctifs.csv` est versionné et son empreinte SHA-256 est dans le JSON, ce qui rend la règle auditable ; il n’en reste pas moins un jugement humain sur onze cas. L’empreinte est calculée sur le contenu du fichier, fins de ligne normalisées, et ne dépend donc ni du système ni du `checkout`.

## Rejouer la mesure

Depuis la racine du dépôt `QualityDevops`, cloner les deux dépôts d’origine à côté du dépôt, les épingler sur les SHA mesurés, puis lancer le script. Aucun paquet Python n’est nécessaire.

```bash
git clone https://github.com/2ING-PROJECT/backend.git ../dora-origine/backend
git clone https://github.com/2ING-PROJECT/frontend.git ../dora-origine/frontend
git -C ../dora-origine/backend checkout 104c9b1d53d59805d61db3ee5a9fb780a179dbcd
git -C ../dora-origine/frontend checkout e3a4a32f4ad04de40d8ac8a85da59fc91c3a1c63

python scripts/dora/dora_v0.py \
  --repo ../dora-origine/backend ../dora-origine/frontend \
  --branch HEAD --deployments 0 \
  --review-file docs/mesures/v0/dora/revue-correctifs.csv \
  --csv-dir docs/mesures/v0/dora \
  --out docs/mesures/v0/dora/dora-v0.json \
  --generated-at 2026-12-07T12:00:00+01:00
```

`--branch HEAD` mesure les commits réellement épinglés par les `git checkout`, et non un `origin/main` qui pourrait avancer après le clone : c’est le contrôle de reproductibilité. Sans `--end`, la période s’arrête au dernier commit des deux dépôts (2026-03-30). L’horodatage `--generated-at` est fixé pour que deux exécutions produisent des fichiers identiques ; sans lui, seul le champ `genere_le` changerait.

Sans le fichier de revue, le script donne le résultat brut. Avec lui, il applique les décisions et produit le résultat ajusté. Le champ `meta.revue_sha256` du JSON permet de vérifier que la revue utilisée est bien celle du dépôt. Les identifiants d’arbre de `v0-baseline` doivent être identiques à ceux des clones.

La mesure n’est pas branchée sur `docker compose run analyse` d’`infra/mesure/compose.yaml` : ce service analyse le code extrait du tag par `git archive`, or `v0-baseline` est un premier commit qui a importé le code sans son historique (`git rev-list --count v0-baseline` renvoie 1). Les quatre indicateurs ont besoin de l’historique complet des deux dépôts d’origine. Le script dédié, avec ses deux clones épinglés, est donc la forme reproductible retenue, ce que l’énoncé autorise explicitement (« un `docker compose run analyse` **ou** un script dédié »).

Le champ `corrections_hors_fenetre` compte les correctifs dont la livraison fautive est identifiée mais trop ancienne pour la fenêtre (2 ici : `aeb6412` et `2fa7b9b`). Les deux autres correctifs non imputables le sont pour une autre raison : `031f328` n’a jamais été livré sur `main`, `2917f80` est un ajout. C’est pourquoi `corrections_sans_livraison` vaut 4 et `corrections_hors_fenetre` vaut 2.
