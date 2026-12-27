# Qualité à l’utilisation — résultats fournis pour v1-final

Référence d’évaluation : `v1-final` (`8d2d64fc53b8e61aad0cb1b0fe0bc6a62eb102b7`), livraison 1.0.88. Les fichiers transmis contiennent huit participants (six étudiants et deux encadrants) et 24 scénarios, contre sept participants et 21 scénarios en v0.

## Origine des données : à confirmer

Ces résultats sont donnés à titre indicatif. Ils ne prouvent pas encore que les cibles QU1 à QU5 sont atteintes.

- **Ce qui est déclaré** : Ismail Mohamed, responsable de cette partie, indique que les participants sont de vraies personnes et que l'IA a aidé à préparer le questionnaire.
- **Ce qui reste à expliquer** : l'IA a aussi aidé à préparer une simulation des réponses. L'onglet du classeur transmis s'appelle « Simulation post-Improve », et ses notes (SEQ, satisfaction, confiance) sont identiques à celles de cette simulation pour les huit codes.
- **Version testée** : la fiche d'observation est datée des 26 et 27 décembre 2026, alors que la livraison 1.0.88 est en service sur le staging depuis le 27 décembre à 0 h. La version utilisée pour chaque essai reste à préciser.

Pour confirmer ces résultats, il faut l'export daté de Google Forms, sans nom ni e-mail, et la version testée. À défaut, les essais sont à refaire avec au moins cinq participants.

Les deux CSV contiennent seulement les codes, les rôles et les réponses utiles au calcul. Les courriels, les horodatages et les commentaires libres ont été retirés.

## Rejouer le calcul

Depuis la racine du dépôt, avec Python 3 :

```sh
python docs/questionnaire/calcul_qualite_utilisation.py docs/questionnaire/staging/questionnaire-reponses.csv docs/questionnaire/staging/observations.csv
```

Voir [la sortie du script](resultats.txt). Les comparaisons avec les seuils se font avant arrondi :

| Mesure | Résultat fourni | Cible | Lecture numérique |
|---|---:|---:|---|
| QU1 | 24/24 = 100 % | ≥ 85 % | Seuil franchi |
| QU2 | 24/24 = 100 % (17 rapides, 7 normaux) | ≥ 60 % | Seuil franchi |
| QU3 | 5,875/7 (minimum par scénario : 5,5) | ≥ 5/7, chaque scénario ≥ 4 | Seuil franchi |
| QU4 | 81,25/100 (SUS court, six items) | ≥ 65/100 | Seuil franchi |
| QU5 | 4,375/5 | ≥ 4,2/5 | Seuil franchi |

Les cinq seuils sont franchis par le calcul sur les fichiers transmis, sous réserve de l'origine des données. Le faible effectif et la différence d'effectif entre v0 et v1 empêchent aussi de généraliser à l'ensemble des utilisateurs.
