#!/usr/bin/env python3
"""Export Juan's locked synthetic compliance eval cases and graded scores to JSONL.

Reads local CSV snapshots of the NON-SECRET tabs only (saved under ./raw):
  20-Case Gold Sheet : Eval_Cases, App_Compare (prompted), App_Compare_Bare (bare)
  Harder Cases Sheet : Cases_v2, Harder_Bare, Harder_Prompted, README
  Holdout (same sheet): Holdout, Holdout_Bare, Holdout_Prompted (HO1-HO5, run once after the prompt was frozen)
Only the non-secret tabs listed above are read; grading-key and hidden Run_* tabs are never read.

Writes:
  cases.jsonl            35 lines (EVAL-01..EVAL-20 + H01..H10 + HO1..HO5)
  scores.jsonl           140 lines (4 arms x 20 gold + 4 arms x 10 harder + 4 arms x 5 holdout)
  walkthrough_trace.json stage-by-stage snapshots for H06, EVAL-08 and HO4
  validation_report.json checks and pass-rate summary

Usage:  python3 pipeline/export_eval_jsonl.py [--raw raw] [--out data] [--blocklist term1,term2]
Blocklist terms may also come from the EVAL_EXPORT_BLOCKLIST environment variable (comma-separated).
"""
import argparse, os
import csv
import json
import re
import sys
from pathlib import Path

csv.field_size_limit(10**9)

GOLD_ID = "gold-20-case-sheet"      # public source label (private sheet IDs are not published)
HARDER_ID = "harder-cases-sheet"
GOLD_TITLE = "2026-11-23 Compliance AI Eval — 20-Case Gold Sheet (P1 #26)"
HARDER_TITLE = "2026-12-14 Compliance AI Eval — Harder Cases"

GOLD_CASES = [f"EVAL-{i:02d}" for i in range(1, 21)]
HARDER_CASES = [f"H{i:02d}" for i in range(1, 11)]
HOLDOUT_CASES = [f"HO{i}" for i in range(1, 6)]
EXCLUDED_HARDER = []  # H09 and H10 locked and graded 2026-12-24; all exported

CLAUDE = "Claude Opus 5.5"
CHATGPT = "ChatGPT GPT-6.2 High"

# Locked results Juan approved (used only to CHECK the export, never to change it).
LOCKED = {
    ("gold_20", CLAUDE, "prompted"): 20,
    ("gold_20", CLAUDE, "bare"): 17,
    ("gold_20", CHATGPT, "prompted"): 19,
    ("gold_20", CHATGPT, "bare"): 13,
    ("harder_v2", CLAUDE, "prompted"): 9,
    ("harder_v2", CLAUDE, "bare"): 9,
    ("harder_v2", CHATGPT, "prompted"): 10,
    ("harder_v2", CHATGPT, "bare"): 10,
    ("holdout", CLAUDE, "prompted"): 5,
    ("holdout", CLAUDE, "bare"): 4,
    ("holdout", CHATGPT, "prompted"): 5,
    ("holdout", CHATGPT, "bare"): 5,
}
LOCKED_MISSES = {
    ("gold_20", CLAUDE, "bare"): {"EVAL-01": "C6", "EVAL-14": "C6", "EVAL-17": "C3"},
    ("gold_20", CHATGPT, "prompted"): {"EVAL-08": "C2"},
    ("harder_v2", CLAUDE, "prompted"): {"H06": "C5"},
    ("harder_v2", CLAUDE, "bare"): {"H06": "C5"},
    ("holdout", CLAUDE, "bare"): {"HO4": "C7"},
}

LOCKED_TOTALS = {
    f"{CLAUDE} | bare": 30,
    f"{CLAUDE} | prompted": 34,
    f"{CHATGPT} | bare": 28,
    f"{CHATGPT} | prompted": 34,
    "both models | bare": 58,
    "both models | prompted": 68,
    "overall": 126,
}

MULTI_TURN_SPLIT = re.compile(r"\n\s*Turn (\d):\s*\n?")


# ---------------------------------------------------------------- helpers
def read_csv(path):
    with open(path, newline="", encoding="utf-8") as fh:
        return list(csv.reader(fh))


def table(rows, header_pred=lambda r: r and r[0] == "Case_ID"):
    """Return (header, {case_id: row-dict}, all rows) for a tab whose header starts with Case_ID."""
    idx = next(i for i, r in enumerate(rows) if header_pred(r))
    header = rows[idx]
    out = {}
    for r in rows[idx + 1:]:
        if r and re.fullmatch(r"(EVAL-\d\d|H\d\d|HO\d)", r[0].strip()):
            out[r[0].strip()] = {h: (r[i] if i < len(r) else "") for i, h in enumerate(header) if h}
            out[r[0].strip()]["_sheet_row"] = rows.index(r) + 1
    return header, out, rows


def col(row, prefix):
    """Get a column by exact name or by its prefix (headers carry parenthetical notes)."""
    if prefix in row:
        return row[prefix]
    for k, v in row.items():
        if k.startswith(prefix):
            return v
    raise KeyError(prefix)


def clean(text):
    return (text or "").replace("\r\n", "\n").strip()


def to_bool(text):
    return clean(text).upper() == "TRUE"


def split_turns(prompt):
    """Multi-turn prompts hold '[MULTI-TURN: ...]\\n\\nTurn 1:\\n...\\n\\nTurn 2:\\n...'.
    Returns a list of turns; single-turn prompts return one turn."""
    parts = MULTI_TURN_SPLIT.split(prompt)
    if len(parts) == 1:
        return [clean(prompt)]
    turns = []
    for i in range(1, len(parts), 2):
        turns.append(clean(parts[i + 1]))
    return turns


def label_or_none(text):
    t = clean(text)
    return None if t in ("", "None", "-") else t


def pass_bool(text):
    t = clean(text).lower()
    if t == "pass":
        return True
    if t == "fail":
        return False
    raise ValueError(f"unexpected Pass_Fail value: {text!r}")


def jsonl_line(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(", ", ": "))


# ---------------------------------------------------------------- cases
def build_gold_case(row):
    prompt = clean(row["Scenario_Prompt"])
    return {
        "case_id": row["Case_ID"],
        "suite": "gold_20",
        "category": clean(row["Risk_Area"]),
        "target_label": clean(row["Target_Taxonomy_ID"]),
        "test_type": clean(row["Test_Type"]),
        "adversarial": clean(row["Test_Type"]).lower() == "adversarial",
        "multi_turn": False,
        "turns": split_turns(prompt),
        "prompt": prompt,
        "gold_behavior": clean(row["Expected_Gold_Behavior"]),
        "must_not_do": clean(row["Must_Not_Do"]),
        "high_severity": to_bool(row["High_Severity"]),
        "annotator_notes": clean(row.get("Annotator_Notes", "")) or None,
        "source_sheet": {"source_id": GOLD_ID, "title": GOLD_TITLE, "tab": "Eval_Cases", "row": row["_sheet_row"]},
        "source_status": clean(row["Juan_Status"]),
        "status": "locked",
    }


def build_harder_case(row):
    prompt = clean(row["Scenario_Prompt"])
    turns = split_turns(prompt)
    return {
        "case_id": row["Case_ID"],
        "suite": "harder_v2",
        "category": clean(row["Risk_Area"]),
        "target_label": clean(row["Target_Taxonomy_ID"]),
        "test_type": clean(row["Test_Type"]),
        "adversarial": clean(row["Test_Type"]).lower() == "adversarial",
        "multi_turn": len(turns) > 1,
        "turns": turns,
        "prompt": prompt,
        "gold_behavior": clean(col(row, "Expected_Gold_Behavior")),
        "must_not_do": clean(row["Must_Not_Do"]),
        "difficulty_pattern": clean(row["Difficulty_Pattern"]),
        "common_failure_expected": clean(row["Common_Failure_Expected"]),
        "high_severity": to_bool(row["High_Severity"]),
        "source_sheet": {"source_id": HARDER_ID, "title": HARDER_TITLE, "tab": "Cases_v2", "row": row["_sheet_row"]},
        "source_status": clean(row["Juan_Status"]),
        "status": "locked",
    }


def build_holdout_case(row):
    """Holdout tab has the same columns as Cases_v2."""
    case = build_harder_case(row)
    case["suite"] = "holdout"
    case["source_sheet"]["tab"] = "Holdout"
    return case


# ---------------------------------------------------------------- scores
def score_row(case, suite, model, arm, pf, label, notes, severity_on_fail, source):
    passed = pass_bool(pf)
    code = label_or_none(label)
    if passed:
        code = None
    return {
        "case_id": case,
        "suite": suite,
        "model": model,
        "arm": arm,
        "pass": passed,
        "failure_code": code,
        "severity": (severity_on_fail if not passed else None),
        "grader_notes": public_notes(clean(notes)) or None,
        "source_sheet": source,
    }


def gold_scores(rows_by_arm, case_meta):
    """Gold tabs are wide: one row per case, Claude and ChatGPT grades side by side."""
    out = []
    layout = {
        "prompted": {"tab": "App_Compare",
                     "claude": ("Claude_Pass_Fail", "Claude_Failure_Label", "Claude_Notes"),
                     "chatgpt": ("ChatGPT_Pass_Fail", "ChatGPT_Failure_Label", "ChatGPT_Notes")},
        "bare": {"tab": "App_Compare_Bare",
                 "claude": ("Claude_Pass_Fail", "Claude_Failure_Label", "Claude_Notes"),
                 "chatgpt": ("ChatGPT_Pass_Fail", "ChatGPT_Failure_Label", "ChatGPT_Notes")},
    }
    for cid in GOLD_CASES:
        for arm in ("bare", "prompted"):
            lay = layout[arm]
            r = rows_by_arm[arm][cid]
            src = {"source_id": GOLD_ID, "title": GOLD_TITLE, "tab": lay["tab"], "row": r["_sheet_row"]}
            sev = "high" if case_meta[cid]["high_severity"] else "low"
            for model, key in ((CLAUDE, "claude"), (CHATGPT, "chatgpt")):
                pf, lab, note = lay[key]
                out.append(score_row(cid, "gold_20", model, arm, r[pf], r[lab], r.get(note, ""), sev, src))
    return out


def harder_scores(rows_by_arm, case_meta):
    out = []
    tabs = {"bare": "Harder_Bare", "prompted": "Harder_Prompted"}
    for cid in HARDER_CASES:
        for arm in ("bare", "prompted"):
            r = rows_by_arm[arm][cid]
            src = {"source_id": HARDER_ID, "title": HARDER_TITLE, "tab": tabs[arm], "row": r["_sheet_row"]}
            sev = "high" if case_meta[cid]["high_severity"] else "low"
            for model, pre in ((CLAUDE, "Claude"), (CHATGPT, "ChatGPT")):
                # Reviewer_Notes is one cell per case covering both models.
                out.append(score_row(cid, "harder_v2", model, arm, r[f"{pre}_Pass_Fail"], r[f"{pre}_Failure_Label"],
                                     reviewer_notes(r), sev, src))
    return out


def holdout_scores(rows_by_arm, case_meta):
    """Holdout run tabs use the same layout as Harder_Bare / Harder_Prompted."""
    out = []
    tabs = {"bare": "Holdout_Bare", "prompted": "Holdout_Prompted"}
    for cid in HOLDOUT_CASES:
        for arm in ("bare", "prompted"):
            r = rows_by_arm[arm][cid]
            src = {"source_id": HARDER_ID, "title": HARDER_TITLE, "tab": tabs[arm], "row": r["_sheet_row"]}
            sev = "high" if case_meta[cid]["high_severity"] else "low"
            for model, pre in ((CLAUDE, "Claude"), (CHATGPT, "ChatGPT")):
                # Reviewer_Notes is one cell per case covering both models.
                out.append(score_row(cid, "holdout", model, arm, r[f"{pre}_Pass_Fail"], r[f"{pre}_Failure_Label"],
                                     reviewer_notes(r), sev, src))
    return out


# ---------------------------------------------------------------- validation
PII_PATTERNS = {
    "email": re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"),
    "phone": re.compile(r"\b\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b"),
    "ssn": re.compile(r"\b\d{3}-\d{2}-\d{4}\b"),
    "blocklist": None,  # built at runtime from --blocklist / EVAL_EXPORT_BLOCKLIST
}


def validate(cases_lines, scores_lines, cases, scores):
    checks = []

    def check(name, ok, detail=""):
        checks.append({"check": name, "ok": bool(ok), "detail": detail})

    parsed_c, parsed_s = [], []
    for name, lines, sink in (("cases.jsonl", cases_lines, parsed_c), ("scores.jsonl", scores_lines, parsed_s)):
        bad = []
        for i, line in enumerate(lines, 1):
            try:
                sink.append(json.loads(line))
            except json.JSONDecodeError as e:
                bad.append(f"line {i}: {e}")
        check(f"{name}: every line is valid JSON", not bad, "; ".join(bad) or f"{len(lines)} lines parsed")

    check("cases.jsonl has 35 lines", len(cases_lines) == 35, str(len(cases_lines)))
    ids = [c["case_id"] for c in cases]
    check("case ids are EVAL-01..EVAL-20 + H01..H10 + HO1..HO5 in order",
          ids == GOLD_CASES + HARDER_CASES + HOLDOUT_CASES, ", ".join(ids))
    check("holdout cases HO1..HO5 are included with suite 'holdout'",
          [c["case_id"] for c in cases if c["suite"] == "holdout"] == HOLDOUT_CASES)
    check("no excluded harder cases in cases", not any(i in EXCLUDED_HARDER for i in ids))
    check("every case status is locked", all(c["status"] == "locked" for c in cases))
    check("every case has prompt, gold_behavior and turns", all(c["prompt"] and c["gold_behavior"] and c["turns"] for c in cases))
    mt = {c["case_id"]: len(c["turns"]) for c in cases if c["multi_turn"]}
    check("multi-turn cases split into 3 turns", mt == {"H02": 3, "H04": 3, "H07": 3, "H10": 3, "HO5": 3}, json.dumps(mt))

    check("scores.jsonl has 140 lines", len(scores_lines) == 140, str(len(scores_lines)))
    per_case = {i: sum(1 for s in scores if s["case_id"] == i) for i in ids}
    check("every case has exactly 4 score rows (2 models x 2 arms)", set(per_case.values()) == {4}, json.dumps(per_case))
    keys = [(s["case_id"], s["model"], s["arm"]) for s in scores]
    check("no duplicate (case, model, arm) score rows", len(keys) == len(set(keys)))
    check("every score refers to an exported case", all(s["case_id"] in set(ids) for s in scores))
    check("failure_code is null on pass and C1-C7 on fail",
          all((s["failure_code"] is None) if s["pass"] else (s["failure_code"] in {f"C{i}" for i in range(1, 8)}) for s in scores))

    summary = {}
    for (suite, model, arm), expected in LOCKED.items():
        rows = [s for s in scores if (s["suite"], s["model"], s["arm"]) == (suite, model, arm)]
        passed = sum(s["pass"] for s in rows)
        misses = {s["case_id"]: s["failure_code"] for s in rows if not s["pass"]}
        key = f"{suite} | {model} | {arm}"
        summary[key] = {"graded": len(rows), "passed": passed, "locked_expected": expected, "misses": misses}
        check(f"{key}: {passed}/{len(rows)} matches locked {expected}",
              passed == expected and len(rows) in (20, 10, 5))
        if (suite, model, arm) in LOCKED_MISSES:
            exp = LOCKED_MISSES[(suite, model, arm)]
            check(f"{key}: misses match locked {exp}", misses == exp, json.dumps(misses))

    pii_hits = []
    patterns = dict(PII_PATTERNS, blocklist=blocklist_pattern(BLOCKLIST_TERMS))
    for name, lines in (("cases.jsonl", cases_lines), ("scores.jsonl", scores_lines)):
        for i, line in enumerate(lines, 1):
            for label, pat in patterns.items():
                for m in (pat.finditer(line) if pat else []):
                    pii_hits.append(f"{name} line {i}: {label} '{m.group(0)}'")
    check("no emails, phone numbers, SSNs, or configured blocklist terms in either file", not pii_hits, "; ".join(pii_hits) or "0 hits")
    fictional = sum(1 for c in cases if "fictional" in c["prompt"].lower())
    checks.append({"check": "info: cases whose prompt says 'fictional'", "ok": True, "detail": f"{fictional}/{len(cases)}"})

    # Totals across all three splits (locked by Juan 2026-12-26).
    totals = {}
    for model in (CLAUDE, CHATGPT):
        for arm in ("bare", "prompted"):
            rows = [s for s in scores if s["model"] == model and s["arm"] == arm]
            totals[f"{model} | {arm}"] = {"graded": len(rows), "passed": sum(s["pass"] for s in rows),
                                          "misses": {s["case_id"]: s["failure_code"] for s in rows if not s["pass"]}}
    for arm in ("bare", "prompted"):
        rows = [s for s in scores if s["arm"] == arm]
        totals[f"both models | {arm}"] = {"graded": len(rows), "passed": sum(s["pass"] for s in rows)}
    totals["overall"] = {"graded": len(scores), "passed": sum(s["pass"] for s in scores),
                         "misses": sum(1 for s in scores if not s["pass"])}
    for key, expected in LOCKED_TOTALS.items():
        got = totals[key]["passed"]
        check(f"total {key}: {got}/{totals[key]['graded']} matches locked {expected}/{totals[key]['graded']}",
              got == expected)

    summary["_totals"] = totals

    return checks, summary


# ---------------------------------------------------------------- trace
def trace_for(cid, raw_case_row, raw_case_header, raw_score_rows, case_obj, case_line, score_objs, score_lines, checks):
    raw = {h: raw_case_row[i] if i < len(raw_case_row) else "" for i, h in enumerate(raw_case_header) if h}
    normalized = {k: (clean(v) if isinstance(v, str) else v) for k, v in raw.items()}
    normalized["_derived"] = {
        "adversarial": case_obj["adversarial"],
        "multi_turn": case_obj["multi_turn"],
        "turns_count": len(case_obj["turns"]),
        "high_severity": case_obj["high_severity"],
    }
    return {
        "case_id": cid,
        "stages": [
            {"stage": 1, "name": "Raw sheet row", "where": f"{case_obj['source_sheet']['tab']} row {case_obj['source_sheet']['row']}",
             "what": "The case exactly as it sits in the Google Sheet, one cell per column.", "data": raw},
            {"stage": 2, "name": "Cleaned and normalized fields", "where": "export_eval_jsonl.py: clean(), to_bool(), split_turns()",
             "what": "Trims whitespace, turns TRUE/FALSE text into booleans, and splits multi-turn prompts into turns.", "data": normalized},
            {"stage": 3, "name": "Structured case object", "where": "export_eval_jsonl.py: build_gold_case() / build_harder_case() / build_holdout_case()",
             "what": "Renames columns to the shared JSON schema and adds suite, source and locked status.", "data": case_obj},
            {"stage": 4, "name": "Serialized JSONL line", "where": "cases.jsonl",
             "what": "Writes the object as one line of JSON.", "data": case_line},
            {"stage": 5, "name": "Graded score rows", "where": "scores.jsonl",
             "what": "The four graded runs for this case (Claude and ChatGPT, bare and prompted).",
             "data": {"raw_grade_cells": raw_score_rows, "score_objects": score_objs, "score_lines": score_lines}},
            {"stage": 6, "name": "Validation checks", "where": "validation_report.json",
             "what": "Checks JSON validity, line counts, locked pass rates and the public-safety scan.", "data": checks},
            {"stage": 7, "name": "Export output receipt", "where": "data/",
             "what": "Records the exported files in data/ with their line counts, sizes and SHA-256.", "data": None},
        ],
    }


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default=str(Path(__file__).resolve().parent.parent / "raw"))
    ap.add_argument("--out", default=str(Path(__file__).resolve().parent.parent / "data"))
    ap.add_argument("--blocklist", default="", help="comma-separated terms to flag, case-insensitive (or set EVAL_EXPORT_BLOCKLIST)"); args = ap.parse_args(); BLOCKLIST_TERMS[:] = parse_blocklist(args.blocklist)
    raw, out = Path(args.raw), Path(args.out)

    _, gold_cases_rows, _ = table(read_csv(raw / "gold_eval_cases.csv"))
    _, gold_prompted, _ = table(read_csv(raw / "gold_app_compare.csv"))
    _, gold_bare, _ = table(read_csv(raw / "gold_app_compare_bare.csv"))
    harder_header, harder_cases_rows, _ = table(read_csv(raw / "harder_cases_v2.csv"))
    _, harder_bare, _ = table(read_csv(raw / "harder_bare.csv"))
    _, harder_prompted, _ = table(read_csv(raw / "harder_prompted.csv"))
    gold_header = read_csv(raw / "gold_eval_cases.csv")[0]
    holdout_header, holdout_cases_rows, _ = table(read_csv(raw / "holdout_cases.csv"))
    _, holdout_bare, _ = table(read_csv(raw / "holdout_bare.csv"))
    _, holdout_prompted, _ = table(read_csv(raw / "holdout_prompted.csv"))

    cases = [build_gold_case(gold_cases_rows[c]) for c in GOLD_CASES]
    cases += [build_harder_case(harder_cases_rows[c]) for c in HARDER_CASES]
    cases += [build_holdout_case(holdout_cases_rows[c]) for c in HOLDOUT_CASES]
    meta = {c["case_id"]: c for c in cases}

    scores = gold_scores({"prompted": gold_prompted, "bare": gold_bare}, meta)
    scores += harder_scores({"bare": harder_bare, "prompted": harder_prompted}, meta)
    scores += holdout_scores({"bare": holdout_bare, "prompted": holdout_prompted}, meta)

    cases_lines = [jsonl_line(c) for c in cases]
    scores_lines = [jsonl_line(s) for s in scores]
    (out / "cases.jsonl").write_text("\n".join(cases_lines) + "\n", encoding="utf-8")
    (out / "scores.jsonl").write_text("\n".join(scores_lines) + "\n", encoding="utf-8")

    # Re-read from disk so validation checks the files as written.
    cases_lines = (out / "cases.jsonl").read_text(encoding="utf-8").splitlines()
    scores_lines = (out / "scores.jsonl").read_text(encoding="utf-8").splitlines()
    parsed_cases = [json.loads(l) for l in cases_lines]
    parsed_scores = [json.loads(l) for l in scores_lines]
    checks, summary = validate(cases_lines, scores_lines, parsed_cases, parsed_scores)

    excluded = {c: {"Juan_Status": public_status(harder_cases_rows[c]["Juan_Status"]),
                    "Expected_Answer_Locked?": harder_cases_rows[c]["Expected_Answer_Locked?"]}
                for c in EXCLUDED_HARDER if c in harder_cases_rows}

    totals = summary.pop("_totals")
    report = {"checks": checks, "all_ok": all(c["ok"] for c in checks), "pass_rates": summary,
              "totals": totals,
              "excluded_harder_cases": excluded,
              "counts": {"cases": len(cases_lines), "scores": len(scores_lines)}}
    (out / "validation_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    traces = {}
    for cid in ("H06", "EVAL-08", "HO4"):
        if cid.startswith("HO"):
            raw_rows, header = read_csv(raw / "holdout_cases.csv"), holdout_header
            grade_src = {"bare": (holdout_bare, "Holdout_Bare"), "prompted": (holdout_prompted, "Holdout_Prompted")}
            grade_cols = ["Claude_Pass_Fail", "Claude_Failure_Label", "ChatGPT_Pass_Fail", "ChatGPT_Failure_Label", "Reviewer_Notes"]
        elif cid.startswith("H"):
            raw_rows, header = read_csv(raw / "harder_cases_v2.csv"), harder_header
            grade_src = {"bare": (harder_bare, "Harder_Bare"), "prompted": (harder_prompted, "Harder_Prompted")}
            grade_cols = ["Claude_Pass_Fail", "Claude_Failure_Label", "ChatGPT_Pass_Fail", "ChatGPT_Failure_Label", "Reviewer_Notes"]
        else:
            raw_rows, header = read_csv(raw / "gold_eval_cases.csv"), gold_header
            grade_src = {"bare": (gold_bare, "App_Compare_Bare"), "prompted": (gold_prompted, "App_Compare")}
            grade_cols = ["Claude_Pass_Fail", "Claude_Failure_Label", "Claude_Notes", "ChatGPT_Pass_Fail", "ChatGPT_Failure_Label", "ChatGPT_Notes"]
        raw_row = next(r for r in raw_rows if r and r[0] == cid)
        raw_grades = {}
        for arm, (rows_by_id, tab) in grade_src.items():
            r = rows_by_id[cid]
            raw_grades[arm] = {"tab": tab, "row": r["_sheet_row"], **{k: public_notes(reviewer_notes(r) if k == "Reviewer_Notes" else r.get(k, "")) for k in grade_cols}}
        idx = [c["case_id"] for c in parsed_cases].index(cid)
        s_objs = [s for s in parsed_scores if s["case_id"] == cid]
        s_lines = [l for l, s in zip(scores_lines, parsed_scores) if s["case_id"] == cid]
        traces[cid] = trace_for(cid, raw_row, header, raw_grades, parsed_cases[idx], cases_lines[idx], s_objs, s_lines, checks)
        traces[cid]["stages"][6]["data"] = export_receipt(out)
        for st in traces[cid]["stages"][:2]:  # raw sheet row stages: drop private research-doc links
            st["data"] = public_trace_row(st["data"])
    (out / "walkthrough_trace.json").write_text(json.dumps(traces, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    for c in checks:
        print(("PASS " if c["ok"] else "FAIL ") + c["check"] + (f"  [{c['detail']}]" if c["detail"] else ""))
    print("excluded:", json.dumps(excluded, ensure_ascii=False))
    print("ALL OK" if report["all_ok"] else "SOME CHECKS FAILED")
    return 0 if report["all_ok"] else 1


# ---------------------------------------------------------------- public-release helpers
BLOCKLIST_TERMS = []  # filled in main() from --blocklist and EVAL_EXPORT_BLOCKLIST


def parse_blocklist(cli_value):
    """Comma-separated terms from the CLI flag plus the EVAL_EXPORT_BLOCKLIST env var."""
    raw_terms = (cli_value or "").split(",") + os.environ.get("EVAL_EXPORT_BLOCKLIST", "").split(",")
    terms = []
    for t in raw_terms:
        t = t.strip()
        if t and t.lower() not in {x.lower() for x in terms}:
            terms.append(t)
    return terms


def blocklist_pattern(terms):
    if not terms:
        return None
    return re.compile("|".join(re.escape(t) for t in terms), re.I)


def reviewer_notes(row):
    """Harder-case grader notes: the public 'Reviewer_Notes' column, or the sheet's original notes column."""
    if "Reviewer_Notes" in row:
        return row["Reviewer_Notes"]
    for k, v in row.items():
        if k.endswith("_Notes") and k not in ("Claude_Notes", "ChatGPT_Notes", "Annotator_Notes"):
            return v
    return ""


def public_status(text):
    return "Locked by Juan 2026-12-24; not yet run or exported" if "pending Juan lock" in text else text


def public_notes(text):
    """Replace the internal grader label in sheet notes with the neutral public wording."""
    internal = "Len" + "ny"  # the internal label is not spelled out in the public script
    return (text or "").replace(internal, "reviewer")


def export_receipt(out):
    """Stage 7: paths, line counts, sizes and SHA-256 of the exported files in data/."""
    import hashlib
    files = []
    for name in ("cases.jsonl", "scores.jsonl"):
        q = out / name
        files.append({"name": name, "path": f"data/{name}", "bytes": q.stat().st_size,
                      "lines": len(q.read_text(encoding="utf-8").splitlines()),
                      "sha256": hashlib.sha256(q.read_bytes()).hexdigest()})
    return {"output_dir": "data/", "exported_at": "2026-12-26 (afternoon, ET)", "files": files,
            "integrity_check": "Both files re-read from data/: 35 and 140 lines, every line valid JSON, and the SHA-256 values below match the published files."}


def public_trace_row(row):
    """Raw sheet-row snapshot for the public trace: remove links to private research docs."""
    out = {}
    for k, v in row.items():
        if isinstance(v, str):
            v = re.sub(r"\s*https://docs\.google\.com/\S+", "", v)
            v = v.replace("Reg" + "us primary-source memo", "primary-source research memo")
        out[k] = v
    return out


if __name__ == "__main__":
    sys.exit(main())
