#!/usr/bin/env python3
"""Indicateurs DORA a l'etat zero (v0-baseline), reconstitues depuis Git.

Les quatre indicateurs sont des proxys adaptes a un projet qui n'a jamais ete
deploye automatiquement :

- frequence de deploiement : mises en service reelles / duree du projet ;
- delai de mise en production : date d'auteur d'un commit -> date ou il arrive
  sur la branche livrable (fusion) ou date de commit (push direct) ;
- taux de livraisons problematiques : part des livraisons de la ligne principale
  suivies, dans une fenetre donnee, d'un correctif touchant un meme fichier ;
- temps de retablissement : delai entre la livraison fautive et le correctif.

Aucune mise en service reelle n'est comptee si --deployments vaut 0 : la
frequence vaut alors 0, et le taux reste calcule sur les livraisons de la ligne
principale, conformement a la definition de l'enonce (« part des livraisons
ayant necessite un correctif immediat »).

La detection automatique des correctifs par mots-cles produit des faux positifs.
Le fichier --review-file permet de consigner une revue manuelle, SHA par SHA,
et de distinguer le resultat brut du resultat ajuste. Le script n'utilise que la
bibliotheque standard Python : un poste avec git et python3 suffit.
"""

import argparse
import copy
import csv
import hashlib
import json
import os
import re
import statistics
import subprocess
import sys
from datetime import date, datetime

SCRIPT_VERSION = "1.3"
DEFAULT_NOISE = r"(^|/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|npm-shrinkwrap\.json)$"
SEP = "\x1f"


def git(repo, *args):
    """Execute une commande git dans `repo` et renvoie la sortie texte."""
    res = subprocess.run(
        ["git", "-C", repo, "--no-pager", *args],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    if res.returncode != 0:
        sys.exit(f"Erreur git ({' '.join(args)}) : {res.stderr.strip()}")
    return res.stdout


def parse(ts):
    return datetime.fromisoformat(ts.strip())


def hours_between(later, earlier):
    return (parse(later) - parse(earlier)).total_seconds() / 3600


def repo_url(repo):
    try:
        return git(repo, "remote", "get-url", "origin").strip()
    except SystemExit:
        return ""


def repo_head(repo, branch):
    return git(repo, "rev-parse", branch).strip()


def commit_dates(repo):
    return [parse(d).date() for d in git(repo, "log", "--all", "--format=%aI").splitlines()]


def lead_times(repo, branch):
    """Delais (heures) commit -> branche livrable, avec leur origine.

    Pour une fusion, chaque commit non-merge apporte par la deuxieme parente est
    mesure de sa date d'auteur a la date de la fusion. Pour un commit pousse
    directement, on mesure de sa date d'auteur a sa date de commit : ce delai
    est generalement nul, ce qui est le comportement reel d'un push direct.
    """
    out = git(repo, "log", "--first-parent", "--format=%H%x1f%P%x1f%aI%x1f%cI", branch)
    delays_all, delays_direct, delays_merge = [], [], []
    anomalies = 0
    for line in out.splitlines():
        sha, parents, authored, committed = line.split(SEP)
        parents = parents.split()
        if len(parents) == 2:
            p1, p2 = parents
            commits = git(repo, "log", "--no-merges", "--format=%aI", f"{p1}..{p2}").splitlines()
            for ts in commits:
                hours = hours_between(committed, ts)
                if hours < 0:  # horloge ou rebase : borne a 0 et signale
                    anomalies += 1
                    hours = 0.0
                delays_all.append(hours)
                delays_merge.append(hours)
        elif len(parents) <= 1:
            hours = hours_between(committed, authored)
            if hours < 0:
                anomalies += 1
                hours = 0.0
            delays_all.append(hours)
            delays_direct.append(hours)
    return delays_all, delays_direct, delays_merge, anomalies


def deliveries(repo, branch, fix_re, noise_re):
    """Livraisons = elements de la ligne principale, du plus ancien au plus recent."""
    out = git(repo, "log", "--first-parent", "--reverse",
              f"--format=%H{SEP}%P{SEP}%cI{SEP}%s", branch)
    rows = []
    for line in out.splitlines():
        sha, parents, when, subject = line.split(SEP)
        parents = parents.split()
        if len(parents) == 2:
            kind = "fusion"
            files = set(git(repo, "diff", "--name-only", parents[0], sha).splitlines())
            subjects = git(repo, "log", "--no-merges", "--format=%s",
                           f"{parents[0]}..{parents[1]}").splitlines()
            is_fix = bool(fix_re.search(subject)) or (
                bool(subjects) and all(fix_re.search(s) for s in subjects)
            )
        else:
            kind = "direct"
            files = set(git(repo, "show", "--name-only", "--format=", sha).splitlines())
            is_fix = bool(fix_re.search(subject))
        files.discard("")
        rows.append({
            "sha": sha[:7],
            "date": parse(when),
            "type": kind,
            "fichiers": files,
            "fichiers_utiles": {f for f in files if not noise_re.search(f)},
            "correction": is_fix,
            "sujet": subject,
            "problematique": False,
            "corrige_par": "",
            "retablissement_h": "",
            "correction_retenue": is_fix,
            "decision_revue": "",
            "recouvrement": "",
        })
    return rows


def load_review(path):
    """Fichier CSV : correction;livraison;decision;raison (decision = retenue,
    sans_livraison ou faux_positif). Les lignes vides et # sont ignorees."""
    review = {}
    if not path:
        return review
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f, delimiter=";")
        required = {"correction", "livraison", "decision", "raison"}
        if not required.issubset(set(reader.fieldnames or [])):
            sys.exit(f"Revue manuelle : colonnes attendues {sorted(required)}")
        for line in reader:
            if not line.get("correction") or line["correction"].lstrip().startswith("#"):
                continue
            sha = line["correction"].strip()[:7].lower()
            decision = line["decision"].strip().lower()
            if decision not in {"retenue", "sans_livraison", "faux_positif"}:
                sys.exit(f"Revue manuelle : decision inconnue pour {sha} : {decision}")
            review[sha] = {
                "livraison": line["livraison"].strip()[:7].lower(),
                "decision": decision,
                "raison": line["raison"].strip(),
            }
    return review


def mark(delivery, correction, hours):
    if delivery["problematique"]:
        return False
    delivery["problematique"] = True
    delivery["corrige_par"] = correction["sha"]
    delivery["retablissement_h"] = round(hours, 1)
    return True


def attribute(rows, window_h, review, use_review, verbose=False):
    """Attribue chaque correctif a une livraison.

    Regle automatique : la livraison anterieure la plus recente qui partage au
    moins un fichier utile, dans la fenetre. La revue manuelle peut imposer la
    livraison, declarer le correctif non attribuable, ou l'ecarter.
    """
    by_sha = {r["sha"]: r for r in rows}
    for r in rows:
        r.update(problematique=False, corrige_par="", retablissement_h="",
                 decision_revue="", correction_retenue=r["correction"],
                 recouvrement="")
    ttr, attributed, out_of_window = [], 0, 0
    for j, correction in enumerate(rows):
        if not correction["correction"]:
            continue
        entry = review.get(correction["sha"]) if use_review else None
        if entry:
            correction["decision_revue"] = entry["decision"]
            if entry["decision"] == "faux_positif":
                correction["correction_retenue"] = False
                continue
            if entry["decision"] == "sans_livraison":
                # Correctif reel mais non imputable dans la fenetre. Si la
                # livraison fautive est identifiee et trop ancienne, on la
                # compte comme hors fenetre : c'est un fait de mesure, meme si
                # elle ne peut pas entrer dans le taux.
                if entry["livraison"]:
                    target = by_sha.get(entry["livraison"])
                    if target is not None and target["date"] < correction["date"]:
                        hours = (correction["date"] - target["date"]).total_seconds() / 3600
                        if hours > window_h:
                            out_of_window += 1
                            correction["recouvrement"] = "hors_fenetre"
                continue
            target = by_sha.get(entry["livraison"])
            if target is None:
                sys.exit(f"Revue manuelle : livraison inconnue {entry['livraison']} "
                         f"pour le correctif {correction['sha']}")
            if target["date"] >= correction["date"]:
                sys.exit(f"Revue manuelle : la livraison {target['sha']} n'est pas "
                         f"anterieure au correctif {correction['sha']}")
            hours = (correction["date"] - target["date"]).total_seconds() / 3600
            if hours > window_h:
                out_of_window += 1
                continue
            # La revue manuelle prime sur l'heuristique de recouvrement : une
            # rupture de contrat (methode renommee, fichier deplace) n'apparait
            # pas dans les chemins, mais reste une regression imputable.
            shared = target["fichiers_utiles"] & correction["fichiers_utiles"]
            correction["recouvrement"] = "oui" if shared else "non"
            if not shared and verbose:
                print(f"  revue : {correction['sha']} corrige {target['sha']} "
                      f"hors recouvrement de fichiers (contrat ou renommage)")
            if mark(target, correction, hours):
                ttr.append(hours)
            attributed += 1
            continue
        for i in range(j - 1, -1, -1):
            target = rows[i]
            hours = (correction["date"] - target["date"]).total_seconds() / 3600
            if hours > window_h:
                break
            if target["fichiers_utiles"] & correction["fichiers_utiles"]:
                if mark(target, correction, hours):
                    ttr.append(hours)
                attributed += 1
                break
    return ttr, attributed, out_of_window


def percent(part, total):
    return round(100 * part / total, 1) if total else 0.0


def lead_stats(delays):
    if not delays:
        return {"commits_livres": 0, "delai_median_heures": None,
                "delai_median_jours": None, "delai_moyen_heures": None,
                "delai_max_heures": None, "delai_p25_heures": None,
                "delai_p75_heures": None, "delai_p90_heures": None}
    q = statistics.quantiles(delays, n=100, method="inclusive")
    return {
        "commits_livres": len(delays),
        "delai_median_heures": round(statistics.median(delays), 1),
        "delai_median_jours": round(statistics.median(delays) / 24, 2),
        "delai_moyen_heures": round(statistics.mean(delays), 1),
        "delai_max_heures": round(max(delays), 1),
        "delai_p25_heures": round(q[24], 1),
        "delai_p75_heures": round(q[74], 1),
        "delai_p90_heures": round(q[89], 1),
    }


def review_summary(rows, review, review_file):
    corrections = [r for r in rows if r["correction"]]
    reviewed = [r for r in corrections if r["sha"] in review]
    false_pos = [r for r in reviewed if review[r["sha"]]["decision"] == "faux_positif"]
    sans = [r for r in reviewed if review[r["sha"]]["decision"] == "sans_livraison"]
    return {
        "fichier": review_file or None,
        "corrections_brutes": len(corrections),
        "corrections_revues": len(reviewed),
        "corrections_non_revues": sorted(r["sha"] for r in corrections if r["sha"] not in review),
        "faux_positifs_ecartes": len(false_pos),
        "corrections_retenues": len(corrections) - len(false_pos),
        "corrections_sans_livraison": len(sans),
        "faux_positifs": [r["sha"] for r in false_pos],
        "sans_livraison": [r["sha"] for r in sans],
    }


def show(title, d):
    print(f"\n=== {title} ===")
    for k, v in d.items():
        print(f"{k:38} {v}")


def main():
    ap = argparse.ArgumentParser(description="Indicateurs DORA (etat zero) depuis Git")
    ap.add_argument("--repo", nargs="+", required=True, help="un ou plusieurs depots clones")
    ap.add_argument("--branch", default="origin/main", help="branche livrable")
    ap.add_argument("--deployments", type=int, required=True,
                    help="nombre de mises en service reelles pendant la vie du projet")
    ap.add_argument("--end", help="fin de periode AAAA-MM-JJ (defaut : dernier commit)")
    ap.add_argument("--window-hours", type=float, default=48,
                    help="fenetre (heures) pour qualifier un correctif d'immediat")
    ap.add_argument("--fix-regex", default="fix|correct|bug|hotfix|répar|repar",
                    help="motifs (insensibles a la casse) qui designent une correction")
    ap.add_argument("--review-file", help="CSV de revue manuelle des correctifs")
    ap.add_argument("--noise-regex", default=DEFAULT_NOISE,
                    help="fichiers exclus du recouvrement (lockfiles par defaut)")
    ap.add_argument("--csv-dir", help="dossier ou ecrire le detail des livraisons (CSV)")
    ap.add_argument("--out", help="fichier JSON de sortie")
    ap.add_argument("--generated-at", help="horodatage ISO fixe (reproductibilite)")
    a = ap.parse_args()

    fix_re = re.compile(a.fix_regex, re.I)
    noise_re = re.compile(a.noise_regex)
    review = load_review(a.review_file)

    all_delays, all_direct, all_merge = [], [], []
    all_ttr, all_ttr_raw = [], []
    repo_data, repo_rows = [], []
    starts, lasts = [], []
    all_anomalies = 0

    for path in a.repo:
        delays, direct, merge, anomalies = lead_times(path, a.branch)
        dates = commit_dates(path)
        starts.append(min(dates))
        lasts.append(max(dates))
        all_anomalies += anomalies

        rows = deliveries(path, a.branch, fix_re, noise_re)
        raw = copy.deepcopy(rows)
        raw_ttr, raw_attributed, _ = attribute(raw, a.window_hours, review, use_review=False)
        ttr, attributed, out_of_window = attribute(rows, a.window_hours, review,
                                                   use_review=True, verbose=True)

        n_prob = sum(r["problematique"] for r in rows)
        n_prob_raw = sum(r["problematique"] for r in raw)
        summary = review_summary(rows, review, a.review_file)

        d = {
            "depot": os.path.basename(os.path.normpath(path)),
            "url": repo_url(path),
            "branche": a.branch,
            "head": repo_head(path, a.branch),
            "debut": min(dates).isoformat(),
            "dernier_commit": max(dates).isoformat(),
            "anomalies_dates_negatives": anomalies,
            "commits_directs_sur_main": len(direct),
            "commits_via_fusion": len(merge),
        }
        d.update(lead_stats(delays))
        d["delai_median_via_fusion_heures"] = (
            round(statistics.median(merge), 1) if merge else None)
        d["delai_median_direct_heures"] = (
            round(statistics.median(direct), 1) if direct else None)
        d.update({
            "livraisons": len(rows),
            "livraisons_correctives_brutes": summary["corrections_brutes"],
            "faux_positifs_ecartes": summary["faux_positifs_ecartes"],
            "corrections_sans_livraison": summary["corrections_sans_livraison"],
            "livraisons_correctives": summary["corrections_retenues"],
            "corrections_attribuees": attributed,
            "corrections_hors_fenetre": out_of_window,
            "livraisons_problematiques": n_prob,
            "taux_problematiques_pct": percent(n_prob, len(rows)),
            "livraisons_problematiques_brut": n_prob_raw,
            "taux_problematiques_brut_pct": percent(n_prob_raw, len(rows)),
            "retablissement_median_heures": (
                round(statistics.median(ttr), 1) if ttr else None),
            "retablissement_moyen_heures": (
                round(statistics.mean(ttr), 1) if ttr else None),
            "retablissement_max_heures": round(max(ttr), 1) if ttr else None,
            "revue_manuelle": summary,
        })
        repo_data.append(d)
        repo_rows.append(rows)
        if a.csv_dir:
            os.makedirs(a.csv_dir, exist_ok=True)
            filename = os.path.join(a.csv_dir, f"livraisons-{d['depot']}.csv")
            with open(filename, "w", newline="", encoding="utf-8-sig") as f:
                w = csv.writer(f, delimiter=";")
                raw_by_sha = {x["sha"]: x for x in raw}
                w.writerow(["sha", "date", "type", "correction", "correction_retenue",
                            "problematique_brut", "problematique", "corrige_par",
                            "retablissement_h", "revue_correction",
                            "recouvrement_fichier", "sujet"])
                for r in rows:
                    w.writerow([r["sha"], r["date"].isoformat(), r["type"],
                                int(r["correction"]), int(r["correction_retenue"]),
                                int(raw_by_sha[r["sha"]]["problematique"]),
                                int(r["problematique"]), r["corrige_par"],
                                r["retablissement_h"], r["decision_revue"],
                                r["recouvrement"], r["sujet"]])

        all_delays += delays
        all_direct += direct
        all_merge += merge
        all_ttr += ttr
        all_ttr_raw += raw_ttr

    start, last = min(starts), max(lasts)
    end = date.fromisoformat(a.end) if a.end else last
    if end < start:
        sys.exit("Fin de periode anterieure au premier commit")
    days = (end - start).days or 1

    app = {
        "debut": start.isoformat(),
        "dernier_commit": last.isoformat(),
        "fin_periode": end.isoformat(),
        "duree_jours": days,
        "deploiements": a.deployments,
        "frequence_par_semaine": round(a.deployments / (days / 7), 3),
        "frequence_par_mois": round(a.deployments / (days / 30.44), 3),
        "commits_directs_sur_main": len(all_direct),
        "commits_via_fusion": len(all_merge),
        "anomalies_dates_negatives": all_anomalies,
    }
    app.update(lead_stats(all_delays))
    app["delai_median_via_fusion_heures"] = (
        round(statistics.median(all_merge), 1) if all_merge else None)
    app["delai_median_direct_heures"] = (
        round(statistics.median(all_direct), 1) if all_direct else None)

    total_deliveries = sum(len(rows) for rows in repo_rows)
    total_prob = sum(d["livraisons_problematiques"] for d in repo_data)
    total_prob_raw = sum(d["livraisons_problematiques_brut"] for d in repo_data)
    total_corr = sum(d["livraisons_correctives"] for d in repo_data)
    total_corr_raw = sum(d["livraisons_correctives_brutes"] for d in repo_data)
    total_faux = sum(d["faux_positifs_ecartes"] for d in repo_data)
    total_sans = sum(d["corrections_sans_livraison"] for d in repo_data)
    total_out = sum(d["corrections_hors_fenetre"] for d in repo_data)

    app.update({
        "fenetre_correctif_immediat_heures": a.window_hours,
        "livraisons": total_deliveries,
        "livraisons_correctives_brutes": total_corr_raw,
        "faux_positifs_ecartes": total_faux,
        "corrections_sans_livraison": total_sans,
        "corrections_hors_fenetre": total_out,
        "livraisons_correctives": total_corr,
        "livraisons_problematiques": total_prob,
        "taux_problematiques_pct": percent(total_prob, total_deliveries),
        "livraisons_problematiques_brut": total_prob_raw,
        "taux_problematiques_brut_pct": percent(total_prob_raw, total_deliveries),
        "retablissement_median_heures": (
            round(statistics.median(all_ttr), 1) if all_ttr else None),
        "retablissement_moyen_heures": (
            round(statistics.mean(all_ttr), 1) if all_ttr else None),
        "retablissement_max_heures": round(max(all_ttr), 1) if all_ttr else None,
    })

    for w_h in (24, 48, 72):  # sensibilite : le resultat depend-il de la fenetre ?
        t_all, n_p = [], 0
        for rows in repo_rows:
            candidate = copy.deepcopy(rows)
            candidate_ttr, _, _ = attribute(candidate, w_h, review, use_review=True)
            t_all += candidate_ttr
            n_p += sum(r["problematique"] for r in candidate)
        app[f"sensibilite_{w_h}h_livraisons_problematiques"] = n_p
        app[f"sensibilite_{w_h}h_taux_pct"] = percent(n_p, total_deliveries)
        app[f"sensibilite_{w_h}h_retablissement_median_h"] = (
            round(statistics.median(t_all), 1) if t_all else None)

    app["revue_manuelle"] = review_summary(
        [r for rows in repo_rows for r in rows], review, a.review_file)
    app["revue_manuelle"]["corrections_attribuees"] = sum(
        d["corrections_attribuees"] for d in repo_data)

    generated_at = a.generated_at or datetime.now().astimezone().isoformat(timespec="seconds")
    review_sha = None
    if a.review_file:
        with open(a.review_file, "rb") as f:
            raw = f.read()
        # Empreinte du contenu, fins de ligne normalisees (CRLF/CR -> LF),
        # pour que le meme fichier donne le meme hash quel que soit le checkout.
        review_sha = hashlib.sha256(
            raw.replace(b"\r\n", b"\n").replace(b"\r", b"\n")).hexdigest()
    meta = {
        "script": "scripts/dora/dora_v0.py",
        "version": SCRIPT_VERSION,
        "genere_le": generated_at,
        "commande": " ".join(sys.argv),
        "branche": a.branch,
        "depots": [{"depot": d["depot"], "url": d["url"], "head": d["head"]}
                   for d in repo_data],
        "revue_fichier": a.review_file,
        "revue_sha256": review_sha,
        "parametres": {
            "deploiements": a.deployments,
            "fin_periode": end.isoformat(),
            "fenetre_h": a.window_hours,
            "motif_correction": a.fix_regex,
            "fichiers_exclus": a.noise_regex,
            "revue_manuelle": a.review_file,
        },
    }

    show("APPLICATION (tous depots)", app)
    for d in repo_data:
        show(f"Detail : {d['depot']}", d)
    if app["revue_manuelle"]["corrections_non_revues"]:
        print("\nATTENTION : correctifs non revus : "
              + ", ".join(app["revue_manuelle"]["corrections_non_revues"]))
    if a.out:
        with open(a.out, "w", encoding="utf-8") as f:
            json.dump({"meta": meta, "application": app, "depots": repo_data},
                      f, ensure_ascii=False, indent=2)
        print(f"\nResultat ecrit dans {a.out}")


if __name__ == "__main__":
    main()
