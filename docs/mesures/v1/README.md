# Re-mesure de v1-final : web, objet et M7

Les fichiers `web/` et `objet/` proviennent du workflow [Mesures (52021907592)](https://github.com/Montaha-Sakly24/QualityDevops/actions/runs/52021907592) lancé pour `v1-final` (`8d2d64fc53b8e61aad0cb1b0fe0bc6a62eb102b7`). Les archives ont été ajoutées ensuite ; ce commit documentaire ne modifie pas la version évaluée.

- [Synthèse web](web/synthese-web.json), [opérabilité](web/m14-operabilite.json), rapports Lighthouse et axe-core compressés, journaux de build. Rejouer M17/M18 depuis la racine : `node scripts/measure/accessibilite.mjs docs/mesures/v1/web`.
- [Métriques orientées objet](objet/metriques-objet.json) : LCOM, DIT et PF sur le périmètre indiqué par l’outil ; PF indéfini n’est pas égal à zéro.
- [M7](m7/README.md) : synthèse du rapport baseline de la livraison staging 1.0.88.
- [QU1–QU5](../../questionnaire/staging/README.md) : données anonymisées, calcul et réserves de provenance.

Le [tableau de bord](../../tableau-de-bord.md) rassemble les résultats et les cibles contractuelles.
