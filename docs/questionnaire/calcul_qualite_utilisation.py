"""Calcul des mesures de qualité à l'utilisation (§ 1.3) à partir des exports Google Forms.

Utilisation :
    python calcul_qualite_utilisation.py <questionnaire.csv> <observations.csv>

Exemple pour l'état zéro (v0) :
    python calcul_qualite_utilisation.py questionnaire-reponses.csv observations.csv

On utilise le même script pour la v1 (mesure refaite sur l'environnement de staging), afin que
les deux mesures soient calculées exactement de la même façon.
"""
import csv
import statistics as st
import sys

REUSSI_SANS_AIDE = {"Vite fait, sans hésiter", "Normalement", "Lentement, avec hésitations"}
RAPIDE = {"Vite fait, sans hésiter", "Normalement"}


def lire(chemin):
    with open(chemin, encoding="utf-8") as f:
        lignes = list(csv.reader(f))
    return lignes[0], lignes[1:]


def pct(n, d):
    return f"{n}/{d} = {100 * n / d:.0f} %" if d else "n/a"


def main(q_csv, o_csv):
    hq, q = lire(q_csv)
    ho, o = lire(o_csv)

    # Efficacité (QU1) et efficience (QU2) : données de la fiche d'observation.
    cols = [i for i, h in enumerate(ho) if h.startswith("Comment le participant")]
    total = reussis = rapides = 0
    print("== Efficacité et efficience, par scénario ==")
    for c in cols:
        nom = ho[c].split("[")[1].rstrip("]")
        v = [r[c] for r in o if r[c]]
        r_ok = sum(x in REUSSI_SANS_AIDE for x in v)
        r_vite = sum(x in RAPIDE for x in v)
        total, reussis, rapides = total + len(v), reussis + r_ok, rapides + r_vite
        print(f"{nom[:55]:55}  réussi sans aide {pct(r_ok, len(v)):>12}   rapide {pct(r_vite, len(v)):>12}")
    print(f"QU1 Efficacité (réussi sans aide) : {pct(reussis, total)}")
    print(f"QU2 Efficience (vite ou normalement) : {pct(rapides, total)}")

    # Facilité perçue (QU3) : échelle SEQ de 1 à 7.
    print("\n== QU3 Facilité perçue (SEQ, 1 à 7) ==")
    seq_all = []
    for c, h in enumerate(hq):
        if "scénario était" in h:
            v = [int(r[c]) for r in q if r[c]]
            seq_all += v
            print(f"{h.split('[')[1].rstrip(']')[:55]:55}  moyenne {st.mean(v):.1f}  (n={len(v)})")
    print(f"Moyenne sur tous les scénarios : {st.mean(seq_all):.1f}")

    # Satisfaction (QU4) : 6 items repris du SUS, score ramené sur 100.
    sat = [c for c, h in enumerate(hq) if h.startswith("5.1")]
    scores = []
    for r in q:
        v = [int(r[c]) for c in sat]
        scores.append(sum(v[k] - 1 if k % 2 == 0 else 5 - v[k] for k in range(6)) / 24 * 100)
    print(f"\nQU4 Satisfaction (SUS court, sur 100) : moyenne {st.mean(scores):.1f}, "
          f"médiane {st.median(scores):.1f}, n={len(scores)}")

    # Confiance (QU5) : affirmation 4.1 sur la protection des données, de 1 à 5.
    c = next(i for i, h in enumerate(hq) if "confiance dans la protection" in h)
    v = [int(r[c]) for r in q]
    print(f"QU5 Confiance dans la protection des données (1 à 5) : moyenne {st.mean(v):.2f}, n={len(v)}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
