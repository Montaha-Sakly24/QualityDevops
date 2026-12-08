"""Pareto des défauts de l'état zéro (phase Analyze).

Lit les rapports d'outils de docs/mesures/v0/ (SonarQube, npm audit, axe-core), regroupe chaque
constat dans un motif de défaut, puis classe les motifs par fréquence et par gravité.

Gravité : échelle 1-3-9. Sévérité faible (SonarQube MINOR, INFO, LOW ; axe moderate ou minor) = 1,
sévérité moyenne (SonarQube MAJOR, MEDIUM ; npm high ; axe serious) = 3,
sévérité forte (SonarQube CRITICAL, BLOCKER ou hotspot HIGH ; npm critical ; axe critical) = 9.

Usage : python scripts/analyse/pareto.py [dossier v0] [fichier CSV de sortie]
"""

import csv
import gzip
import json
import sys
from collections import defaultdict
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
V0 = Path(sys.argv[1]) if len(sys.argv) > 1 else RACINE / "docs/mesures/v0"
SORTIE = Path(sys.argv[2]) if len(sys.argv) > 2 else RACINE / "docs/analyse/pareto.csv"

POIDS = {
    "INFO": 1, "MINOR": 1, "LOW": 1, "minor": 1, "moderate": 1,
    "MAJOR": 3, "MEDIUM": 3, "high": 3, "serious": 3,
    "CRITICAL": 9, "BLOCKER": 9, "HIGH": 9, "critical": 9,
}

# Chaque règle SonarQube relevée en v0 est rattachée à un seul motif.
MOTIFS_SONAR = {
    "Typage TypeScript laxiste": ["S6759", "S4325", "S2933"],
    "Code mort et imports superflus": ["S1128", "S3863", "S1854", "S6767", "S125", "S2094", "S1135"],
    "Accessibilité": ["S1082", "S6848", "S6853", "S5256"],
    "Erreurs attrapées puis ignorées": ["S2486", "S2737"],
    "Syntaxe JavaScript datée": ["S7735", "S7728", "S6582", "S7772", "S7764", "S7785",
                                 "S7773", "S7746", "S7762", "S7763", "S4624", "S7737"],
    "Fonctions trop complexes": ["S3358", "S3776", "S107"],
    "Rendu React inefficace": ["S6479", "S6481", "S6478"],
    "Points sensibles de sécurité non revus": ["S2245", "S5689"],
}
REGLE_VERS_MOTIF = {r: m for m, regles in MOTIFS_SONAR.items() for r in regles}


def lire_json(chemin):
    if chemin.suffix == ".gz":
        with gzip.open(chemin, "rt", encoding="utf-8") as f:
            return json.load(f)
    return json.loads(chemin.read_text(encoding="utf-8"))


def main():
    iso = V0 / "iso5055"
    synthese = lire_json(iso / "synthese.json")
    faux_positifs = {(f["regle"], f["fichier"]) for f in synthese["faux_positifs"]["documentes"]}

    occurrences = defaultdict(int)
    gravite = defaultdict(int)
    sources = defaultdict(set)

    def compter(motif, severite, source, n=1):
        occurrences[motif] += n
        gravite[motif] += POIDS[severite] * n
        sources[motif].add(source)

    # SonarQube : problèmes ouverts et hotspots, hors faux positifs documentés.
    for probleme in lire_json(iso / "sonarqube-issues.json"):
        fichier = probleme["component"].split(":", 1)[1]
        if (probleme["rule"], fichier) in faux_positifs:
            continue
        regle = probleme["rule"].split(":")[1]
        if regle not in REGLE_VERS_MOTIF:
            raise SystemExit(f"Règle SonarQube sans motif : {probleme['rule']}")
        compter(REGLE_VERS_MOTIF[regle], probleme["severity"], "SonarQube")
    for hotspot in lire_json(iso / "sonarqube-hotspots.json"):
        compter(REGLE_VERS_MOTIF[hotspot["ruleKey"].split(":")[1]],
                hotspot["vulnerabilityProbability"], "SonarQube")

    # Duplication : un bloc dupliqué compte pour une violation (CWE-1041), sévérité MAJOR.
    mesures = {m["metric"]: m["value"] for m in lire_json(iso / "sonarqube-mesures.json")["measures"]}
    compter("Code dupliqué", "MAJOR", "SonarQube", int(mesures["duplicated_blocks"]))

    # npm audit : paquets high et critical, comme M2.
    for rapport in sorted(iso.glob("npm-audit-*.json")):
        vuln = lire_json(rapport)["metadata"]["vulnerabilities"]
        for niveau in ("high", "critical"):
            if vuln[niveau]:
                compter("Dépendances vulnérables", niveau, "npm audit", vuln[niveau])

    # axe-core : chaque élément en violation, sur les six écrans.
    for rapport in sorted((V0 / "web").glob("*.axe.json.gz")):
        for violation in lire_json(rapport)["violations"]:
            compter("Accessibilité", violation["impact"], "axe-core", len(violation["nodes"]))

    lignes = []
    total_occ = sum(occurrences.values())
    total_grav = sum(gravite.values())
    rang_grav = {m: i + 1 for i, m in enumerate(sorted(gravite, key=lambda m: -gravite[m]))}
    cumul = 0
    for motif in sorted(occurrences, key=lambda m: (-occurrences[m], -gravite[m])):
        cumul += occurrences[motif]
        lignes.append({
            "motif": motif,
            "occurrences": occurrences[motif],
            "part_occurrences": round(100 * occurrences[motif] / total_occ, 1),
            "cumul_occurrences": round(100 * cumul / total_occ, 1),
            "gravite": gravite[motif],
            "part_gravite": round(100 * gravite[motif] / total_grav, 1),
            "rang_gravite": rang_grav[motif],
            "sources": "+".join(sorted(sources[motif])),
        })

    SORTIE.parent.mkdir(parents=True, exist_ok=True)
    with SORTIE.open("w", newline="", encoding="utf-8") as f:
        ecrivain = csv.DictWriter(f, fieldnames=list(lignes[0]))
        ecrivain.writeheader()
        ecrivain.writerows(lignes)

    print(f"{total_occ} défauts, gravité totale {total_grav}")
    for ligne in lignes:
        print(f"{ligne['motif']:42} {ligne['occurrences']:4} {ligne['cumul_occurrences']:6} % "
              f"gravité {ligne['gravite']:4} (rang {ligne['rang_gravite']})")
    cumul = 0
    for motif in sorted(gravite, key=lambda m: -gravite[m]):
        cumul += gravite[motif]
        print(f"  gravité cumulée {motif:42} {100 * cumul / total_grav:5.1f} %")


if __name__ == "__main__":
    main()
