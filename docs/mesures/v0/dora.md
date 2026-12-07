# Measure — Indicateurs DORA

## Référence

Les mesures portent sur le tag `v0-baseline` (commit `330fa9b408c43e723311d58c0949ffbdc361a451`). Le contenu de ses arbres `backend-main` et `frontend-main` est identique à celui des deux dépôts d’origine analysés, `backend` (`104c9b1d53d59805d61db3ee5a9fb780a179dbcd`) et `frontend` (`e3a4a32f4ad04de40d8ac8a85da59fc91c3a1c63`). L’égalité se vérifie en comparant les identifiants d’arbre : `git rev-parse v0-baseline:backend-main` renvoie `fe22252819648dbcf35735b4f0952997cb026f1a`, soit exactement l’arbre de `backend@104c9b1`.

La période mesurée va du premier commit, le 12 septembre 2025, au 3 avril 2026, date de l’unique mise en service retenue (la soutenance), soit 203 jours. La ligne principale est `origin/main` dans les deux dépôts. Elle contient 70 livraisons : 33 commits poussés directement et 37 fusions, qui ont amené 97 commits supplémentaires.

## Quatre proxys, et ce qu’ils ne mesurent pas

Le projet n’a jamais été livré automatiquement : il n’existe ni pipeline de déploiement, ni environnement de production, ni supervision. Les quatre indicateurs DORA sont donc reconstitués à partir de Git. Chaque définition est adaptée au contexte et le tableau indique précisément ce qui est mesuré.

| Indicateur | Définition retenue | Ce que le proxy ne mesure pas |
| --- | --- | --- |
| Fréquence de déploiement | Nombre de mises en service réelles divisé par la durée de vie du projet | Ni les mises en production réelles, ni leur régularité : une seule date est documentée |
| Délai de mise en production | Temps médian entre la date d’auteur d’un commit et son arrivée sur `origin/main` : date de la fusion, ou date de commit pour un push direct | Le temps de build, de validation et de déploiement, qui n’existe pas ici |
| Taux de livraisons problématiques | Part des livraisons de la ligne principale suivies, dans les 48 heures, d’un correctif qui touche un fichier ou un contrat livré | La notion d’incident en production : aucun incident n’est tracé |
| Temps de rétablissement | Délai entre la livraison fautive et le correctif qui la répare | Le délai de détection, faute de supervision : la détection est supposée immédiate |

## Résultats

Les quatre valeurs proviennent d’une seule exécution du script `scripts/dora/dora_v0.py`, avec Python 3.15.0 et Git 2.56.0, sur des clones des deux dépôts d’origine.

```bash
python scripts/dora/dora_v0.py \
  --repo ../dora-origine/backend ../dora-origine/frontend \
  --deployments 1 --end 2026-04-03 \
  --review-file docs/mesures/v0/dora/revue-correctifs.csv \
  --csv-dir docs/mesures/v0/dora \
  --out docs/mesures/v0/dora/dora-v0.json \
  --generated-at 2026-12-07T12:00:00+01:00
```

| Indicateur | Valeur à l’état zéro | Outil |
| --- | ---: | --- |
| Fréquence de déploiement | **0,03 par semaine**, soit une mise en service tous les 29 semaines (0,15 par mois) | `scripts/dora/dora_v0.py`, `git log --first-parent` |
| Délai de mise en production | **12,6 h** en médiane (0,52 jour), 27,4 h en moyenne, 41,7 h au 75ᵉ centile, 209,9 h au maximum | `scripts/dora/dora_v0.py`, dates d’auteur et de commit |
| Taux de livraisons problématiques | **7,1 %** après revue manuelle (5 livraisons sur 70) ; 11,4 % avant revue (8 sur 70) | `scripts/dora/dora_v0.py`, revue `revue-correctifs.csv` |
| Temps de rétablissement | **23,2 h** en médiane, 22,8 h en moyenne, 46,0 h au maximum | `scripts/dora/dora_v0.py`, appariement livraison-correctif |

Les détails par dépôt et par livraison sont dans `dora-v0.json`, `livraisons-backend.csv` et `livraisons-frontend.csv`.

- **Fréquence de déploiement.** Une seule mise en service est documentée, celle de la soutenance, sur une vie de projet de 203 jours. La valeur traduit surtout l’absence de chaîne de livraison : le projet n’a jamais eu de déploiement automatisé à mesurer. Le chiffre ne dit rien de la qualité du logiciel, seulement la rareté des mises en service.
- **Délai de mise en production.** La médiane de 12,6 h est tirée vers le bas par les 33 poussées directes, dont 31 ont un délai nul : l’auteur et le committer sont la même personne, au même instant. Les commits arrivés par une fusion attendent 21,9 h en médiane, et le frontend est plus rapide (3,0 h) que le backend (14,3 h). Le maximum de 209,9 h vient de la pull request #10, dont la branche est restée ouverte neuf jours ; quatre des cinq plus longs délais appartiennent à cette même branche.
- **Taux de livraisons problématiques.** La détection automatique par mots-clés trouve 11 correctifs, dont seulement 9 sont de vrais correctifs : deux passes de formatage sont écartées. Sur ces 9 correctifs, 4 ne peuvent être imputés à aucune livraison récente, ce qui laisse 5 livraisons fautives sur 70. Le résultat brut (8 sur 70) est donc surestimé par la règle de recouvrement de fichiers.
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
| `031f328` | — | sans livraison | Documentation Swagger corrigée 59 h après son ajout |
| `2fa7b9b` | — | sans livraison | Complète une règle ancienne, aucune régression récente |
| `2917f80` | — | sans livraison | Diff purement additif, ne corrige rien de `2fa7b9b` |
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

## Limites

- **Aucun déploiement réel.** Les quatre indicateurs mesurent la ligne principale d’un dépôt, pas un environnement de production. Le taux de livraisons problématiques et le temps de rétablissement sont des proxys : ils supposent qu’un défaut livré sur `main` a été détecté et corrigé immédiatement, sans supervision pour le prouver.
- **Une seule mise en service.** La fréquence de déploiement vaut 0,03 par semaine par construction : elle mesure l’absence de chaîne de livraison, pas la performance de l’équipe.
- **Détection par mots-clés.** Les messages de commit ne suivent aucune convention. Un correctif sans mot-clé est manqué, un mot-clé sans correctif est un faux positif. La revue manuelle corrige les seconds, pas les premiers.
- **Condition d’immédiateté.** Deux correctifs arrivent plus de 48 heures après leur livraison : `aeb6412` à 123 h et `031f328` à 59 h. Les compter porterait le taux à 9 livraisons sur 70, soit 12,9 %. Le chiffre de 7,1 % ne décrit donc que les régressions corrigées dans les 48 heures, conformément à la définition retenue.
- **Heuristique de fichiers.** Elle rate les ruptures de contrat et les renommages, et elle confond deux modifications d’un même fichier sans lien. La revue manuelle corrige les cas identifiés, pas les cas non examinés.
- **Petit échantillon.** Cinq livraisons problématiques ne suffisent pas à conclure sur une tendance. Les valeurs servent de référence pour comparer v0 et v1, pas de diagnostic.
- **Frontière des dépôts.** Une régression frontend causée par un changement d’API backend n’est imputée qu’au dépôt qui contient le correctif. Aucun cas de ce type n’a été trouvé ici, mais la mesure ne le détecterait pas.
- **Historique réécrit.** Des commits de branche rebasés peuvent apparaître avec une date d’auteur antérieure à leur livraison. Le script borne les délais négatifs à zéro et compte ces cas : zéro anomalie sur 130 commits.
- **Traçabilité GitHub.** `gh` n’est pas disponible sur le poste de mesure. Les revues de pull request ne sont donc pas vérifiées ; seules les fusions visibles dans Git sont comptées.

## Rejouer la mesure

Depuis la racine du dépôt `QualityDevops`, cloner les deux dépôts d’origine à côté du dépôt, puis lancer le script. Aucun paquet Python n’est nécessaire.

```bash
git clone https://github.com/2ING-PROJECT/backend.git ../dora-origine/backend
git clone https://github.com/2ING-PROJECT/frontend.git ../dora-origine/frontend
git -C ../dora-origine/backend checkout 104c9b1d53d59805d61db3ee5a9fb780a179dbcd
git -C ../dora-origine/frontend checkout e3a4a32f4ad04de40d8ac8a85da59fc91c3a1c63

python scripts/dora/dora_v0.py \
  --repo ../dora-origine/backend ../dora-origine/frontend \
  --deployments 1 --end 2026-04-03 \
  --review-file docs/mesures/v0/dora/revue-correctifs.csv \
  --csv-dir docs/mesures/v0/dora \
  --out docs/mesures/v0/dora/dora-v0.json \
  --generated-at 2026-12-07T12:00:00+01:00
```

Sans le fichier de revue, le script donne le résultat brut. Avec lui, il applique les décisions et produit le résultat ajusté. Le champ `meta.revue_sha256` du JSON permet de vérifier que la revue utilisée est bien celle du dépôt. Les identifiants d’arbre de `v0-baseline` doivent être identiques à ceux des clones : c’est le contrôle de reproductibilité de la mesure.
