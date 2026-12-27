# Qualité à l’utilisation — résultats fournis pour v1-final

Référence d’évaluation : `v1-final` (`8d2d64fc53b8e61aad0cb1b0fe0bc6a62eb102b7`), livraison 1.0.88. Les fichiers transmis contiennent huit participants (six étudiants et deux encadrants) et 24 scénarios, contre sept participants et 21 scénarios en v0.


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
