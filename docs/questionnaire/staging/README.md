# Qualité à l’utilisation — résultats fournis pour v1-final

Référence d’évaluation : `v1-final` (`8d2d64fc53b8e61aad0cb1b0fe0bc6a62eb102b7`), livraison 1.0.88. Les fichiers transmis contiennent huit participants (six étudiants et deux encadrants) et 24 scénarios, contre sept participants et 21 scénarios en v0.

## Sources et limites

- `PFE Tracker - Réponses post-Improve v1.xlsx` : réponses déclarées réelles par le membre de l’équipe qui a transmis le fichier. L’onglet s’appelle néanmoins « Simulation post-Improve » ; ses notes SEQ, ses six items de satisfaction et ses notes de confiance correspondent exactement, pour les huit codes, au fichier de simulation précédent. Les résultats chiffrés sont donc présentés comme résultats fournis, sans validation indépendante de la collecte.
- `Fiche-observation-V1(1).xlsx` : fiche d’observation fournie, codes P1 à P8 (24 observations renseignées). La version et l'environnement effectifs de passation ne sont pas vérifiés indépendamment.

Les deux CSV reproduisent exclusivement les codes, rôles et réponses nécessaires au calcul. Les courriels, horodatages et commentaires libres ont été retirés. Les trois scénarios de l’autre rôle restent vides. Il ne s’agit pas d’une nouvelle collecte ni d’une certification de la passation.

## Rejouer le calcul

Depuis la racine du dépôt, avec Python 3 :

```sh
python docs/questionnaire/calcul_qualite_utilisation.py docs/questionnaire/staging/questionnaire-reponses.csv docs/questionnaire/staging/observations.csv
```

Voir [la sortie du script](resultats.txt). Les comparaisons avec les seuils se font avant arrondi :

| Mesure | Résultat fourni | Cible | Lecture numérique |
|---|---:|---:|---|
| QU1 | 24/24 = 100 % | ≥ 85 % | Atteinte |
| QU2 | 24/24 = 100 % (17 rapides, 7 normaux) | ≥ 60 % | Atteinte |
| QU3 | 5,875/7 (minimum par scénario : 5,5) | ≥ 5/7, chaque scénario ≥ 4 | Atteinte |
| QU4 | 81,25/100 (SUS court, six items) | ≥ 65/100 | Atteinte |
| QU5 | 4,375/5 | ≥ 4,2/5 | Atteinte |

Les cinq seuils sont numériquement atteints sur les fichiers transmis. Le faible effectif, la différence d'effectif entre v0 et v1 et la réserve sur l’origine des données empêchent de conclure à une validation indépendante ou de généraliser à l’ensemble des utilisateurs.
