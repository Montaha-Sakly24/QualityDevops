"""Points chauds de dette technique (phase Analyze, section 3.3 du cahier des charges).

Croise deux informations :
  1. la dette technique par fichier, lue dans les constats SonarQube de
     docs/mesures/v0/iso5055/ ;
  2. la churn Git, c'est-a-dire le nombre de commits qui ont touche chaque fichier,
     relevee dans les depots d'origine avec la commande du cahier des charges :
         git log --format=format: --name-only | sort | uniq -c | sort -rn

Un point chaud est un fichier a la fois fragile et tres modifie. La fragilite combine
deux dimensions : la dette de remediation SonarQube (minutes ; --critere gravite utilise
la gravite 1-3-9 du Pareto) et la duplication (lignes dupliquees, lues dans
iso5055/fichiers.csv). Un fichier est fragile s'il appartient au top 20 % de l'une des
deux dimensions. Le script produit aussi les listes de lecture :
  - les fichiers fragiles mais peu modifies, qui peuvent attendre ;
  - les fichiers tres modifies mais peu fragiles, a surveiller sans refactorer ;
  - les fichiers fortement dupliques mais peu modifies, qui peuvent attendre.

Attention : le depot QualityDevops est un depot neuf. Son historique ne contient pas
la vie du produit (il commence au tag v0-baseline). La churn doit donc etre lue dans
les depots d'origine 2ING-PROJECT/backend et 2ING-PROJECT/frontend, comme pour les
indicateurs DORA. Ces depots sont prives : le script travaille sur des clones locaux,
passes par --backend-repo et --frontend-repo. Le CSV produit fige les compteurs.

Usage :
    python scripts/analyse/hotspots.py
    python scripts/analyse/hotspots.py --backend-repo ../dora-origine/backend \
        --frontend-repo ../dora-origine/frontend
    python scripts/analyse/hotspots.py --critere gravite
"""

import argparse
import csv
import json
import subprocess
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
V0_DEFAUT = RACINE / "docs/mesures/v0"
SORTIE_DEFAUT = RACINE / "docs/analyse/hotspots-v0.csv"

# Meme echelle de gravite que scripts/analyse/pareto.py : 1-3-9.
POIDS = {
    "INFO": 1, "MINOR": 1, "LOW": 1, "minor": 1, "moderate": 1,
    "MAJOR": 3, "MEDIUM": 3, "high": 3, "serious": 3,
    "CRITICAL": 9, "BLOCKER": 9, "HIGH": 9, "critical": 9,
}

# Meme rattachement aux motifs que scripts/analyse/pareto.py, pour que les deux
# analyses parlent le meme langage. A garder synchronise si le Pareto evolue.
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
    return json.loads(chemin.read_text(encoding="utf-8"))


def duree_en_minutes(valeur):
    """Convertit la dette SonarQube ('5min', '1h', '2d') en minutes."""
    if not valeur:
        return 0
    valeur = str(valeur)
    if valeur.endswith("min"):
        return int(valeur[:-3])
    if valeur.endswith("h"):
        return int(valeur[:-1]) * 60
    if valeur.endswith("d"):
        return int(valeur[:-1]) * 480
    try:
        return int(float(valeur))
    except ValueError:
        return 0


def charger_qualite(dossier_v0):
    """Agrege les constats SonarQube par fichier, hors faux positifs documentes."""
    iso = dossier_v0 / "iso5055"
    synthese = lire_json(iso / "synthese.json")
    faux_positifs = {(f["regle"], f["fichier"]) for f in synthese["faux_positifs"]["documentes"]}

    par_fichier = defaultdict(lambda: {
        "issues": 0, "gravite": 0, "dette_min": 0,
        "regles": Counter(), "motifs": Counter(), "severites": Counter(),
    })

    for probleme in lire_json(iso / "sonarqube-issues.json"):
        fichier = probleme["component"].split(":", 1)[1]
        if (probleme["rule"], fichier) in faux_positifs:
            continue
        regle = probleme["rule"].split(":")[1]
        motif = REGLE_VERS_MOTIF.get(regle)
        if motif is None:
            raise SystemExit(f"Regle SonarQube sans motif : {probleme['rule']}")
        f = par_fichier[fichier]
        f["issues"] += 1
        f["gravite"] += POIDS[probleme["severity"]]
        f["dette_min"] += duree_en_minutes(probleme.get("debt"))
        f["regles"][regle] += 1
        f["motifs"][motif] += 1
        f["severites"][probleme["severity"]] += 1

    for hotspot in lire_json(iso / "sonarqube-hotspots.json"):
        fichier = hotspot["component"].split(":", 1)[1]
        regle = hotspot["ruleKey"].split(":")[1]
        motif = REGLE_VERS_MOTIF.get(regle)
        if motif is None:
            raise SystemExit(f"Hotspot SonarQube sans motif : {hotspot['ruleKey']}")
        f = par_fichier[fichier]
        f["issues"] += 1
        f["gravite"] += POIDS[hotspot["vulnerabilityProbability"]]
        f["regles"][regle] += 1
        f["motifs"][motif] += 1
        f["severites"][hotspot["vulnerabilityProbability"]] += 1

    return par_fichier


def charger_duplication(dossier_v0):
    """Lit les mesures par fichier de SonarQube (duplication et taille)."""
    chemin = dossier_v0 / "iso5055/fichiers.csv"
    if not chemin.exists():
        raise SystemExit(
            f"Fichier introuvable : {chemin}\n"
            "Il est produit par infra/mesure/sonar.mjs et versionne depuis la PR #9."
        )

    par_fichier = {}
    with chemin.open(newline="", encoding="utf-8") as f:
        for ligne in csv.DictReader(f):
            par_fichier[ligne["fichier"]] = {
                "duplicated_lines": int(ligne["duplicated_lines"] or 0),
                "duplicated_blocks": int(ligne["duplicated_blocks"] or 0),
                "ncloc": int(ligne["ncloc"] or 0),
            }
    return par_fichier


def churn_depot(depot, prefixe):
    """Compte les commits qui touchent chaque fichier de src/ (commande du cahier des charges)."""
    resultat = subprocess.run(
        ["git", "-C", str(depot), "log", "--format=format:", "--name-only"],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    if resultat.returncode != 0:
        raise SystemExit(f"git log a echoue dans {depot} : {resultat.stderr.strip()}")

    compteur = Counter()
    for ligne in resultat.stdout.splitlines():
        ligne = ligne.strip().replace("\\", "/")
        if ligne.startswith("src/"):
            compteur[f"{prefixe}/{ligne}"] += 1
    return compteur


def derniere_modification(depot, fichier):
    """Date du dernier commit qui touche le fichier (format AAAA-MM-JJ)."""
    relatif = fichier.split("/", 1)[1]
    resultat = subprocess.run(
        ["git", "-C", str(depot), "log", "-1", "--format=%cs", "--", relatif],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    return resultat.stdout.strip()


def dernier_commit(depot):
    resultat = subprocess.run(
        ["git", "-C", str(depot), "log", "-1", "--format=%cs"],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    valeur = resultat.stdout.strip()
    return date.fromisoformat(valeur) if valeur else None


def rangs_denses(lignes, cle):
    """Rang dense : les ex aequo partagent le meme rang."""
    rangs = {}
    rang = 0
    valeur_precedente = object()
    for ligne in lignes:
        valeur = cle(ligne)
        if valeur != valeur_precedente:
            rang += 1
            valeur_precedente = valeur
        rangs[ligne["fichier"]] = rang
    return rangs


def classer_qualite(lignes, champ, seuil):
    """Classe les fichiers fragiles et retient le seuil, ex aequo inclus."""
    dispo = [l for l in lignes if l[champ] > 0]
    dispo.sort(key=lambda l: (-l[champ], -l["gravite"], -l["issues"], l["fichier"]))
    n = max(1, round(len(dispo) * seuil))
    valeur = dispo[n - 1][champ]
    top = {l["fichier"] for l in dispo if l[champ] >= valeur}
    return dispo, top, rangs_denses(dispo, lambda l: l[champ]), n, valeur


def classer_churn(lignes, seuil):
    """Classe les fichiers par churn et retient le seuil, ex aequo inclus."""
    dispo = [l for l in lignes if l["modifications_git"] > 0]
    dispo.sort(key=lambda l: (-l["modifications_git"], -l["gravite"], l["fichier"]))
    n = max(1, round(len(dispo) * seuil))
    valeur = dispo[n - 1]["modifications_git"]
    top = {l["fichier"] for l in dispo if l["modifications_git"] >= valeur}
    return dispo, top, rangs_denses(dispo, lambda l: l["modifications_git"]), n, valeur


def classer_duplication(lignes, seuil):
    """Classe les fichiers par lignes dupliquees et retient le seuil, ex aequo inclus."""
    dispo = [l for l in lignes if l["duplicated_lines"] > 0]
    dispo.sort(key=lambda l: (-l["duplicated_lines"], -l["duplicated_blocks"], l["fichier"]))
    n = max(1, round(len(dispo) * seuil))
    valeur = dispo[n - 1]["duplicated_lines"]
    top = {l["fichier"] for l in dispo if l["duplicated_lines"] >= valeur}
    return dispo, top, rangs_denses(dispo, lambda l: l["duplicated_lines"]), n, valeur


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--v0", type=Path, default=V0_DEFAUT, help="dossier des mesures v0")
    parser.add_argument("--backend-repo", type=Path, default=RACINE.parent / "dora-origine/backend",
                        help="depot d'origine backend (historique Git reel)")
    parser.add_argument("--frontend-repo", type=Path, default=RACINE.parent / "dora-origine/frontend",
                        help="depot d'origine frontend (historique Git reel)")
    parser.add_argument("--sortie", type=Path, default=None,
                        help="fichier CSV de sortie (defaut : hotspots-v0.csv, "
                             "ou hotspots-v0-gravite.csv avec --critere gravite)")
    parser.add_argument("--seuil", type=float, default=0.20,
                        help="part des fichiers retenus dans chaque dimension (defaut 20 %%)")
    parser.add_argument("--critere", choices=("dette", "gravite"), default="dette",
                        help="critere de fragilite : dette (defaut) ou gravite 1-3-9")
    args = parser.parse_args()

    sortie = args.sortie
    if sortie is None:
        sortie = SORTIE_DEFAUT if args.critere == "dette" else \
            SORTIE_DEFAUT.with_name("hotspots-v0-gravite.csv")

    for nom, depot in (("backend", args.backend_repo), ("frontend", args.frontend_repo)):
        if not (depot / ".git").exists():
            raise SystemExit(
                f"Depot {nom} introuvable : {depot}\n"
                "Les depots d'origine sont prives. Clonez-les a cote de QualityDevops, "
                "ou passez --backend-repo et --frontend-repo.\n"
                "  git clone https://github.com/2ING-PROJECT/backend ../dora-origine/backend\n"
                "  git clone https://github.com/2ING-PROJECT/frontend ../dora-origine/frontend"
            )

    qualite = charger_qualite(args.v0)
    duplication = charger_duplication(args.v0)
    churn = churn_depot(args.backend_repo, "backend-main")
    churn.update(churn_depot(args.frontend_repo, "frontend-main"))

    fichiers = set(qualite) | set(duplication) | set(churn)
    lignes = []
    for fichier in fichiers:
        q = qualite.get(fichier, {})
        d = duplication.get(fichier, {})
        lignes.append({
            "fichier": fichier,
            "issues": q.get("issues", 0),
            "gravite": q.get("gravite", 0),
            "dette_min": q.get("dette_min", 0),
            "duplicated_lines": d.get("duplicated_lines", 0),
            "duplicated_blocks": d.get("duplicated_blocks", 0),
            "ncloc": d.get("ncloc", 0),
            "modifications_git": churn.get(fichier, 0),
            "regles": q.get("regles", Counter()),
            "motifs": q.get("motifs", Counter()),
            "severites": q.get("severites", Counter()),
        })

    champ = "dette_min" if args.critere == "dette" else "gravite"
    dispo_q, top_q, rangs_q, n_q, seuil_q = classer_qualite(lignes, champ, args.seuil)
    dispo_c, top_c, rangs_c, n_c, seuil_c = classer_churn(lignes, args.seuil)
    dispo_d, top_d, rangs_d, n_d, seuil_d = classer_duplication(lignes, args.seuil)

    # Sensibilite : le meme croisement avec l'autre critere de fragilite.
    autre_champ = "gravite" if champ == "dette_min" else "dette_min"
    _, top_autre, _, _, _ = classer_qualite(lignes, autre_champ, args.seuil)

    # Date de reference pour la regle des six mois : dernier commit des depots d'origine.
    dates = [d for d in (dernier_commit(args.backend_repo), dernier_commit(args.frontend_repo)) if d]
    reference = max(dates) if dates else date.today()
    seuil_six_mois = reference - timedelta(days=183)

    total_dette = sum(l["dette_min"] for l in lignes)
    total_dup = sum(l["duplicated_lines"] for l in lignes)
    for l in lignes:
        fichier = l["fichier"]
        l["rang_qualite"] = rangs_q.get(fichier)
        l["rang_duplication"] = rangs_d.get(fichier)
        l["rang_churn"] = rangs_c.get(fichier)
        l["top_dette"] = fichier in top_q
        l["top_duplication"] = fichier in top_d
        l["top_qualite"] = l["top_dette"] or l["top_duplication"]
        l["top_churn"] = fichier in top_c
        l["point_chaud"] = l["top_qualite"] and l["top_churn"]
        l["point_chaud_duplication"] = l["top_duplication"] and l["top_churn"]
        if l["top_dette"] and l["top_duplication"]:
            l["source_fragilite"] = "dette+duplication"
        elif l["top_dette"]:
            l["source_fragilite"] = "dette"
        elif l["top_duplication"]:
            l["source_fragilite"] = "duplication"
        else:
            l["source_fragilite"] = ""
        l["part_dette"] = round(100 * l["dette_min"] / total_dette, 1) if total_dette else 0
        l["part_dup"] = round(100 * l["duplicated_lines"] / total_dup, 1) if total_dup else 0
        if fichier.startswith("backend-main/"):
            l["derniere_modification"] = derniere_modification(args.backend_repo, fichier)
        elif fichier.startswith("frontend-main/"):
            l["derniere_modification"] = derniere_modification(args.frontend_repo, fichier)
        else:
            l["derniere_modification"] = ""
        l["six_mois"] = bool(l["derniere_modification"]) and \
            date.fromisoformat(l["derniere_modification"]) < seuil_six_mois

    # Tri : points chauds d'abord, puis par somme des rangs.
    lignes.sort(key=lambda l: (
        not l["point_chaud"],
        (l["rang_qualite"] or 9999) + (l["rang_churn"] or 9999),
        -l["dette_min"],
        -l["modifications_git"],
    ))

    sortie.parent.mkdir(parents=True, exist_ok=True)
    with sortie.open("w", newline="", encoding="utf-8") as f:
        champs = ["fichier", "point_chaud", "critere", "issues", "gravite", "dette_min",
                  "part_dette", "duplicated_lines", "duplicated_blocks", "ncloc", "part_dup",
                  "modifications_git", "rang_qualite", "rang_duplication", "rang_churn",
                  "top_dette", "top_duplication", "top_qualite", "top_churn",
                  "point_chaud_duplication", "source_fragilite", "six_mois",
                  "derniere_modification", "severites", "motifs", "regles"]
        ecrivain = csv.DictWriter(f, fieldnames=champs)
        ecrivain.writeheader()
        for l in lignes:
            ecrivain.writerow({
                "fichier": l["fichier"],
                "point_chaud": "oui" if l["point_chaud"] else "non",
                "critere": args.critere,
                "issues": l["issues"],
                "gravite": l["gravite"],
                "dette_min": l["dette_min"],
                "part_dette": l["part_dette"],
                "duplicated_lines": l["duplicated_lines"],
                "duplicated_blocks": l["duplicated_blocks"],
                "ncloc": l["ncloc"],
                "part_dup": l["part_dup"],
                "modifications_git": l["modifications_git"],
                "rang_qualite": l["rang_qualite"] or "",
                "rang_duplication": l["rang_duplication"] or "",
                "rang_churn": l["rang_churn"] or "",
                "top_dette": "oui" if l["top_dette"] else "non",
                "top_duplication": "oui" if l["top_duplication"] else "non",
                "top_qualite": "oui" if l["top_qualite"] else "non",
                "top_churn": "oui" if l["top_churn"] else "non",
                "point_chaud_duplication": "oui" if l["point_chaud_duplication"] else "non",
                "source_fragilite": l["source_fragilite"],
                "six_mois": "oui" if l["six_mois"] else "non",
                "derniere_modification": l["derniere_modification"],
                "severites": "; ".join(f"{k}={v}" for k, v in l["severites"].most_common()),
                "motifs": "; ".join(f"{m}({n})" for m, n in l["motifs"].most_common()),
                "regles": "; ".join(f"{k}({v})" for k, v in l["regles"].most_common()),
            })

    libelle = "dette" if args.critere == "dette" else "gravite"
    print(f"Critere de fragilite : {libelle} OU duplication.")
    print(f"Seuils : top {args.seuil:.0%} {libelle} = {n_q}/{len(dispo_q)} fichiers, "
          f"seuil {seuil_q} {'min' if args.critere == 'dette' else 'points'}, "
          f"{len(top_q)} retenus ex aequo inclus.")
    print(f"         top {args.seuil:.0%} duplication = {n_d}/{len(dispo_d)} fichiers, "
          f"seuil {seuil_d} lignes, {len(top_d)} retenus ex aequo inclus.")
    print(f"         top {args.seuil:.0%} churn = {n_c}/{len(dispo_c)} fichiers, "
          f"seuil {seuil_c} modifications, {len(top_c)} retenus ex aequo inclus.")
    print(f"Date de reference (dernier commit d'origine) : {reference} ; "
          f"seuil six mois : {seuil_six_mois} ; "
          f"{sum(1 for l in lignes if l['six_mois'])} fichier(s) au-dela.")
    print(f"Duplication : {sum(1 for l in lignes if l['duplicated_lines'] > 0)} fichiers, "
          f"{total_dup} lignes, {sum(l['duplicated_blocks'] for l in lignes)} blocs ; "
          f"le top {args.seuil:.0%} ({len(top_d)} fichiers) porte "
          f"{sum(l['duplicated_lines'] for l in lignes if l['top_duplication'])} lignes.")
    print()

    points_chauds = [l for l in lignes if l["point_chaud"]]
    print(f"=== {len(points_chauds)} POINTS CHAUDS ({libelle} OU duplication, ET churn) ===")
    for l in points_chauds:
        motifs = ", ".join(f"{m} ({n})" for m, n in l["motifs"].most_common(3))
        print(f"{l['fichier']} [{l['source_fragilite']}]")
        print(f"  {l['issues']} constats, gravite {l['gravite']}, dette {l['dette_min']} min "
              f"({l['part_dette']} %), duplication {l['duplicated_lines']} lignes, "
              f"{l['modifications_git']} modifications, "
              f"rang {libelle} #{l['rang_qualite'] or '-'}, churn #{l['rang_churn']}, "
              f"derniere {l['derniere_modification']}")
        print(f"  motifs : {motifs}")
    print()

    fragiles_froids = [l for l in lignes if l["top_qualite"] and not l["top_churn"]]
    print(f"=== FRAGILES MAIS HORS TOP CHURN ({len(fragiles_froids)}) : peuvent attendre ===")
    for l in fragiles_froids:
        print(f"{l['fichier']} [{l['source_fragilite']}] : dette {l['dette_min']} min, "
              f"duplication {l['duplicated_lines']} lignes, {l['issues']} constats, "
              f"{l['modifications_git']} modifications, derniere {l['derniere_modification']}")
    print()

    print(f"=== TOP {args.seuil:.0%} DUPLICATION ({len(top_d)} fichiers) ===")
    for l in dispo_d:
        if l["fichier"] in top_d:
            statut = "point chaud" if l["point_chaud"] else "peut attendre"
            print(f"{l['fichier']} : {l['duplicated_lines']} lignes, "
                  f"{l['duplicated_blocks']} blocs, {l['modifications_git']} modifications, "
                  f"dette {l['dette_min']} min, {statut}")
    print()

    tres_modifies = [l for l in lignes if l["top_churn"] and not l["top_qualite"]]
    print(f"=== TRES MODIFIES MAIS HORS TOP FRAGILITE ({len(tres_modifies)}) : a surveiller ===")
    for l in tres_modifies[:12]:
        print(f"{l['fichier']} : {l['modifications_git']} modifications, "
              f"dette {l['dette_min']} min, duplication {l['duplicated_lines']} lignes, "
              f"gravite {l['gravite']}, {l['issues']} constats")
    print()

    hot = {l["fichier"] for l in points_chauds}
    top_q_strict = {l["fichier"] for l in dispo_q[:n_q]}
    top_d_strict = {l["fichier"] for l in dispo_d[:n_d]}
    top_c_strict = {l["fichier"] for l in dispo_c[:n_c]}
    hot_strict = (top_q_strict | top_d_strict) & top_c_strict
    print(f"Rangs stricts ({n_q}, {n_d} et {n_c} fichiers) : {len(hot_strict)} points chauds, "
          f"{'identiques' if hot_strict == hot else 'differents'} aux ex aequo.")
    hot_autre = (top_autre | top_d) & top_c
    if hot == hot_autre:
        print(f"Sensibilite : les {len(hot)} points chauds sont identiques avec le critere "
              f"'{'gravite' if args.critere == 'dette' else 'dette'}'.")
    else:
        print(f"Sensibilite : avec le critere '{'gravite' if args.critere == 'dette' else 'dette'}', "
              f"{len(hot_autre)} points chauds ; differences : "
              f"+{sorted(hot_autre - hot)} -{sorted(hot - hot_autre)}")
    print(f"\nCSV : {sortie}")


if __name__ == "__main__":
    main()
