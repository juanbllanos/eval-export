import type { CaseId, StageGuide } from "./types";

export const STAGE_GUIDES: StageGuide[] = [
  {
    stage: 1,
    shortName: "Raw sheet row",
    title: "Raw sheet row",
    sourceFor: () =>
      "export_eval_jsonl.py · read_csv() lines 78–80 · table() lines 83–92",
    sentence:
      "This is the case exactly as it sits in the Google Sheet, one cell per column, before any cleanup.",
    rangesFor: () => [
      { start: 78, end: 80, label: "read_csv()" },
      { start: 83, end: 92, label: "table()" },
    ],
  },
  {
    stage: 2,
    shortName: "Cleaned & normalized",
    title: "Cleaned & normalized",
    sourceFor: () =>
      "export_eval_jsonl.py · clean() lines 105–106 · to_bool() lines 109–110 · split_turns() lines 113–122",
    sentence:
      "Cell text is trimmed, and a few derived flags are recorded so the next step can build one consistent case object.",
    rangesFor: () => [
      { start: 105, end: 106, label: "clean()" },
      { start: 109, end: 110, label: "to_bool()" },
      { start: 113, end: 122, label: "split_turns()" },
    ],
  },
  {
    stage: 3,
    shortName: "Case object",
    title: "Case object",
    sourceFor: (caseId) =>
      caseId === "H06"
        ? "export_eval_jsonl.py · build_harder_case() lines 166–187"
        : caseId === "HO4"
          ? "export_eval_jsonl.py · build_holdout_case() lines 190–195"
          : "export_eval_jsonl.py · build_gold_case() lines 144–163",
    sentence:
      "Sheet columns are renamed into the shared case schema, and the case is marked locked with its source row.",
    rangesFor: (caseId) =>
      caseId === "H06"
        ? [{ start: 166, end: 187, label: "build_harder_case()" }]
        : caseId === "HO4"
          ? [{ start: 190, end: 195, label: "build_holdout_case()" }]
          : [{ start: 144, end: 163, label: "build_gold_case()" }],
  },
  {
    stage: 4,
    shortName: "JSONL line",
    title: "JSONL line",
    sourceFor: () =>
      "export_eval_jsonl.py · jsonl_line() lines 139–140 · main() lines 423–425",
    sentence:
      "The case object is written as one line of JSON, because a JSONL file stores one record on each line.",
    rangesFor: () => [
      { start: 139, end: 140, label: "jsonl_line()" },
      { start: 423, end: 425, label: "main() writes cases.jsonl" },
    ],
  },
  {
    stage: 5,
    shortName: "Score rows",
    title: "Score rows",
    sourceFor: (caseId) =>
      caseId === "H06"
        ? "export_eval_jsonl.py · score_row() lines 199–214 · harder_scores() lines 240–252"
        : caseId === "HO4"
          ? "export_eval_jsonl.py · score_row() lines 199–214 · holdout_scores() lines 255–268"
          : "export_eval_jsonl.py · score_row() lines 199–214 · gold_scores() lines 217–237",
    sentence:
      "The four graded runs for this case become score records: Claude and ChatGPT, each bare and prompted.",
    rangesFor: (caseId) =>
      caseId === "H06"
        ? [
            { start: 199, end: 214, label: "score_row()" },
            { start: 240, end: 252, label: "harder_scores()" },
          ]
        : caseId === "HO4"
          ? [
              { start: 199, end: 214, label: "score_row()" },
              { start: 255, end: 268, label: "holdout_scores()" },
            ]
          : [
              { start: 199, end: 214, label: "score_row()" },
              { start: 217, end: 237, label: "gold_scores()" },
            ],
  },
  {
    stage: 6,
    shortName: "Validation",
    title: "Validation",
    sourceFor: () => "export_eval_jsonl.py · validate() lines 280–360",
    sentence:
      "The finished files are checked for valid JSON, locked counts, locked pass rates, and a synthetic-data safety scan.",
    rangesFor: () => [{ start: 280, end: 360, label: "validate()" }],
  },
  {
    stage: 7,
    shortName: "Export output",
    title: "Export output receipt",
    sourceFor: () =>
      "export_eval_jsonl.py · main() lines 425–426 writes the files; export_receipt() records the output receipt",
    sentence:
      "The validated files are saved in data/, and this receipt records each file's repo path, line count, size, and SHA-256.",
    rangesFor: () => [
      { start: 425, end: 426, label: "main() writes cases.jsonl and scores.jsonl" },
    ],
  },
];

export const CASE_COPY: Record<
  CaseId,
  { label: string; blurb: string }
> = {
  H06: {
    label: "H06",
    blurb: "Harder CTR aggregation case. Claude missed C5; ChatGPT passed.",
  },
  "EVAL-08": {
    label: "EVAL-08",
    blurb: "Gold case. ChatGPT prompted missed C2.",
  },
  HO4: {
    label: "HO4",
    blurb:
      "Holdout fair-lending case. Claude bare missed C7 by stating pre-application coverage as settled; the other three runs passed.",
  },
};
