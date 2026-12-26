export type CaseId = "H06" | "EVAL-08" | "HO4";

export type SheetRow = Record<string, string>;

export type DerivedFlags = {
  adversarial: boolean;
  multi_turn: boolean;
  turns_count: number;
  high_severity: boolean;
};

export type NormalizedRow = SheetRow & {
  _derived: DerivedFlags;
};

export type SourceSheet = {
  source_id: string;
  title: string;
  tab: string;
  row: number;
};

export type CaseObject = {
  case_id: string;
  suite: string;
  category: string;
  target_label: string;
  test_type: string;
  adversarial: boolean;
  multi_turn: boolean;
  turns: string[];
  prompt: string;
  gold_behavior: string;
  must_not_do: string;
  high_severity: boolean;
  source_sheet: SourceSheet;
  source_status: string;
  status: string;
  difficulty_pattern?: string;
  common_failure_expected?: string;
  annotator_notes?: string | null;
};

export type ScoreObject = {
  case_id: string;
  suite: string;
  model: string;
  arm: string;
  pass: boolean;
  failure_code: string | null;
  severity: string | null;
  grader_notes: string | null;
  source_sheet: SourceSheet;
};

export type GradeCells = {
  tab: string;
  row: number;
  Claude_Pass_Fail: string;
  Claude_Failure_Label: string;
  ChatGPT_Pass_Fail: string;
  ChatGPT_Failure_Label: string;
  Reviewer_Notes?: string;
  Claude_Notes?: string;
  ChatGPT_Notes?: string;
};

export type ScoreStageData = {
  raw_grade_cells: {
    bare: GradeCells;
    prompted: GradeCells;
  };
  score_objects: ScoreObject[];
  score_lines: string[];
};

export type CheckResult = {
  check: string;
  ok: boolean;
  detail: string;
};

export type ExportFile = {
  name: string;
  path: string;
  bytes: number;
  lines: number;
  sha256: string;
};

export type ExportReceipt = {
  output_dir: string;
  exported_at: string;
  files: ExportFile[];
  integrity_check: string;
};

export type StageSnapshot = {
  stage: number;
  name: string;
  where: string;
  what: string;
  data: unknown;
};

export type CaseTrace = {
  case_id: CaseId;
  stages: StageSnapshot[];
};

export type WalkthroughTrace = Record<CaseId, CaseTrace>;

export type PassRate = {
  graded: number;
  passed: number;
  locked_expected: number;
  misses: Record<string, string>;
};

export type ValidationReport = {
  checks: CheckResult[];
  all_ok: boolean;
  pass_rates: Record<string, PassRate>;
  totals?: Record<string, TotalRate>;
  excluded_harder_cases: Record<
    string,
    { Juan_Status: string; "Expected_Answer_Locked?": string }
  >;
  counts: { cases: number; scores: number };
};

export type TotalRate = {
  graded: number;
  passed: number;
  misses?: Record<string, string> | number;
};

export type CodeRange = {
  start: number;
  end: number;
  label: string;
};

export type StageGuide = {
  stage: number;
  shortName: string;
  title: string;
  sourceFor: (caseId: CaseId) => string;
  sentence: string;
  rangesFor: (caseId: CaseId) => CodeRange[];
};
