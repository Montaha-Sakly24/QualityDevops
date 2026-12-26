# M7 — Vérifications locales du 24 décembre 2026

**Résultat provisoire.** Le rapport local respecte les deux seuils numériques. La mesure Baseline sur la version déployée et le blocage effectif de la CD restent à démontrer. En v0, M7 était non mesurée. Aucun taux d'amélioration par rapport à v0 ne peut donc être calculé.

## Deux vérifications distinctes

| Preuve | Observation | Portée |
| --- | --- | --- |
| Docker Compose 5.8.1, 00 h 57 à Tunis | Commit `0d7a5a15c9b97efd803e0af9d2e6784efc797734`. HTTP 200 sur `/health` et `/login`, MongoDB connecté, en-têtes conformes aux assertions locales. | Le script a arrêté cet environnement temporaire après vérification. |
| ZAP 2.17.1, export à 01 h 22 à Tunis | Une seule origine, `http://127.0.0.1:5188`. 0 High, 0 Medium, 0 Low et 1 alerte informative. | La capture montre « Automated Scan ». Le JSON ne prouve ni le mode Baseline ni le commit servi sur ce port. |

L'alerte informative « Modern Web Application » comporte trois occurrences sur `/login`, `/robots.txt` et `/sitemap.xml`. Ces occurrences ne constituent pas l'inventaire des pages visitées. La couverture des parcours authentifiés reste inconnue. Le rapport signale aussi un avertissement de journalisation sans en préciser la cause.

Le fichier original `2026-12-24-ZAP-Report-.json` reste hors du dépôt. Son empreinte SHA-256 est `AC54CE696409AFECED3472743BE6E066CCC7E7955C2421FC546669A3784863AB`.

## Décision selon le [contrat](../contrat-qualite.md)

Le [lecteur hors ligne](../../infra/mesure/m7.mjs) a renvoyé le code 0 pour cet export. Quatre tests unitaires ont réussi. Des essais séparés sur données fictives ont confirmé les décisions suivantes.

| Cas | Code | Interprétation |
| --- | --- | --- |
| Une High | 1 | Bloquer le déploiement. |
| Une Medium sans High | 0 | Seuil CD atteint, cible v1 manquée. |
| Rapport absent ou niveau invalide | 2 | Mesure indéterminée, aucune validation possible. |

## Transmission à l'équipe

Pour le README, reprendre la [procédure de reconstruction](../staging.md) et les variables du fichier [d'exemple](../../.env.example). Pour le tableau de bord, conserver les chiffres locaux à part jusqu'à la mesure sur la version finale.

La branche fournit l'environnement et le lecteur hors ligne. Les tests du lecteur en CI ne modifient pas le déploiement. Le contrôle bloquant en CD reste une exigence du contrat collectif.

## Éléments à joindre pour conclure

1. Conserver la référence du déploiement, le SHA Git et la version de l'image avec le rapport Baseline correspondant, sa date et son périmètre. Documenter les limites de couverture.
2. Vérifier dans l'historique du pipeline que la décision porte sur le rapport du même déploiement. Conserver la preuve du succès et du refus en cas de High. Un rapport absent ou illisible doit rester signalé comme tel.
3. Lors de la phase Control, reporter les valeurs pour `v1-final` et justifier tout écart. Garder la mention « non mesurée » pour v0.
