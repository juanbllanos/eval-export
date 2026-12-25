import type { CaseId, StageGuide } from "./types";

export const STAGE_GUIDES: StageGuide[] = [
  {
    stage: 1,
    shortName: "Raw sheet row",
    title: "Raw sheet row",
    sourceFor: (caseId) =>
      caseId === "H06"
        ? "export_eval_jsonl.py · read_csv() lines 61–63 · table() lines 66–75"
        : "export_eval_jsonl.py · read_csv() lines 61–63 · table() lines 66–75",
    sentence:
      "This is the case exactly as it sits in the Google Sheet, one cell per column, before any cleanup.",
    rangesFor: () => [
      { start: 61, end: 63, label: "read_csv()" },
      { start: 66, end: 75, label: "table()" },
    ],
  },
  {
    stage: 2,
    shortName: "Cleaned & normalized",
    title: "Cleaned & normalized",
    sourceFor: () =>
      "export_eval_jsonl.py · clean() lines 88–89 · to_bool() lines 92–93 · split_turns() lines 96–105",
    sentence:
      "Cell text is trimmed, and a few derived flags are recorded so the next step can build one consistent case object.",
    rangesFor: () => [
      { start: 88, end: 89, label: "clean()" },
      { start: 92, end: 93, label: "to_bool()" },
      { start: 96, end: 105, label: "split_turns()" },
    ],
  },
  {
    stage: 3,
    shortName: "Case object",
    title: "Case object",
    sourceFor: (caseId) =>
      caseId === "H06"
        ? "export_eval_jsonl.py · build_harder_case() lines 149–170"
        : "export_eval_jsonl.py · build_gold_case() lines 127–146",
    sentence:
      "Sheet columns are renamed into the shared case schema, and the case is marked locked with its source row.",
    rangesFor: (caseId) =>
      caseId === "H06"
        ? [{ start: 149, end: 170, label: "build_harder_case()" }]
        : [{ start: 127, end: 146, label: "build_gold_case()" }],
  },
  {
    stage: 4,
    shortName: "JSONL line",
    title: "JSONL line",
    sourceFor: () =>
      "export_eval_jsonl.py · jsonl_line() lines 122–123 · main() lines 351–353",
    sentence:
      "The case object is written as one line of JSON, because a JSONL file stores one record on each line.",
    rangesFor: () => [
      { start: 122, end: 123, label: "jsonl_line()" },
      { start: 351, end: 353, label: "main() writes cases.jsonl" },
    ],
  },
  {
    stage: 5,
    shortName: "Score rows",
    title: "Score rows",
    sourceFor: (caseId) =>
      caseId === "H06"
        ? "export_eval_jsonl.py · score_row() lines 174–189 · harder_scores() lines 216–227"
        : "export_eval_jsonl.py · score_row() lines 174–189 · gold_scores() lines 192–213",
    sentence:
      "The four graded runs for this case become score records: Claude and ChatGPT, each bare and prompted.",
    rangesFor: (caseId) =>
      caseId === "H06"
        ? [
            { start: 174, end: 189, label: "score_row()" },
            { start: 216, end: 227, label: "harder_scores()" },
          ]
        : [
            { start: 174, end: 189, label: "score_row()" },
            { start: 192, end: 213, label: "gold_scores()" },
          ],
  },
  {
    stage: 6,
    shortName: "Validation",
    title: "Validation",
    sourceFor: () => "export_eval_jsonl.py · validate() lines 239–293",
    sentence:
      "The finished files are checked for valid JSON, locked counts, locked pass rates, and a synthetic-data safety scan.",
    rangesFor: () => [{ start: 239, end: 293, label: "validate()" }],
  },
  {
    stage: 7,
    shortName: "Export output",
    title: "Export output receipt",
    sourceFor: () =>
      "export_eval_jsonl.py · main() lines 351–354 writes the files; export_receipt() records the output receipt",
    sentence:
      "The validated files are saved in data/, and this receipt records each file's repo path, line count, size, and SHA-256.",
    rangesFor: () => [
      { start: 351, end: 354, label: "main() writes cases.jsonl and scores.jsonl" },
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
};
