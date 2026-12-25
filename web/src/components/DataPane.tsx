import { useEffect, useRef } from "react";
import type {
  CaseId,
  CaseObject,
  CaseTrace,
  CheckResult,
  ExportReceipt,
  NormalizedRow,
  ScoreStageData,
  SheetRow,
} from "../data/types";
import { highlightJson, prettyJson } from "../lib/highlight";

type DataPaneProps = {
  caseId: CaseId;
  stage: number;
  trace: CaseTrace;
};

function isChanged(stage: number, key: string, previous?: string, current?: string) {
  if (stage === 2) return key === "_derived" || previous !== current;
  return false;
}

function SheetView({
  row,
  stage,
  previous,
}: {
  row: SheetRow | NormalizedRow;
  stage: number;
  previous?: SheetRow;
}) {
  const entries = Object.entries(row);
  const ordered =
    stage === 2
      ? [
          ...entries.filter(([key]) => key === "_derived"),
          ...entries.filter(([key]) => key !== "_derived"),
        ]
      : entries;

  return (
    <dl className="sheet">
      {ordered.map(([key, value]) => {
        const display =
          key === "_derived" ? prettyJson(value) : String(value ?? "");
        const changed = isChanged(
          stage,
          key,
          previous?.[key],
          typeof value === "string" ? value : prettyJson(value),
        );
        return (
          <div
            key={key}
            className={`sheet-row${changed ? " changed" : ""}${key === "_derived" ? " added" : ""}`}
          >
            <dt>
              {key}
              {key === "_derived" ? <span className="change-tag">added</span> : null}
            </dt>
            <dd>{display === "" ? <span className="empty">empty</span> : display}</dd>
          </div>
        );
      })}
    </dl>
  );
}

function CaseJson({ data }: { data: CaseObject }) {
  return (
    <pre className="json-block changed-block" data-highlight="case-object">
      {highlightJson(prettyJson(data))}
    </pre>
  );
}

function JsonlLine({ line, label }: { line: string; label: string }) {
  return (
    <div className="jsonl-card changed">
      <div className="jsonl-label">
        {label}
        <span className="jsonl-nl" title="JSONL line delimiter">
          \n
        </span>
      </div>
      <pre className="jsonl-line">
        {highlightJson(line)}
        <span className="jsonl-nl" title="JSONL line delimiter">
          \n
        </span>
      </pre>
    </div>
  );
}

function ScoreRows({ data }: { data: ScoreStageData }) {
  return (
    <div className="score-stack">
      {data.score_objects.map((score, index) => (
        <article key={`${score.model}-${score.arm}`} className="score-card changed">
          <header>
            <strong>
              {score.model} · {score.arm}
            </strong>
            <span className="score-meta">
              <span className={score.pass ? "pill pass" : "pill fail"}>
                {score.pass ? "pass" : `fail ${score.failure_code}`}
              </span>
              <span className="jsonl-nl">\n</span>
            </span>
          </header>
          <pre className="jsonl-line compact">
            {highlightJson(data.score_lines[index])}
            <span className="jsonl-nl">\n</span>
          </pre>
        </article>
      ))}
    </div>
  );
}

function CheckCards({ checks }: { checks: CheckResult[] }) {
  return (
    <div className="check-stack">
      {checks.map((check) => (
        <article key={check.check} className={`check-card changed ${check.ok ? "ok" : "bad"}`}>
          <span className="check-mark">{check.ok ? "PASS" : "FAIL"}</span>
          <div>
            <p>{check.check}</p>
            {check.detail ? <p className="check-detail">{check.detail}</p> : null}
          </div>
        </article>
      ))}
    </div>
  );
}

function ExportCard({ receipt }: { receipt: ExportReceipt }) {
  return (
    <div className="drive-card changed">
      <p className="drive-kicker">Export output receipt</p>
      <h3>{receipt.output_dir}</h3>
      <p className="drive-meta">Exported {receipt.exported_at}</p>
      <ul className="drive-files">
        {receipt.files.map((file) => (
          <li key={file.path}>
            <code className="drive-path">{file.path}</code>
            <span>
              {file.lines} lines · {file.bytes.toLocaleString()} bytes
            </span>
            <code>{file.sha256}</code>
          </li>
        ))}
      </ul>
      <p className="drive-check">{receipt.integrity_check}</p>
    </div>
  );
}

export function DataPane({ caseId, stage, trace }: DataPaneProps) {
  const snapshot = trace.stages[stage - 1];
  const previous = stage > 1 ? trace.stages[stage - 2] : undefined;
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    body.scrollTop = 0;
    const target = body.querySelector(".added, .changed, .changed-block");
    if (target instanceof HTMLElement && stage > 1) {
      target.scrollIntoView({ block: "nearest" });
    }
  }, [caseId, stage]);

  return (
    <section className="data-pane" aria-label={`Live data for ${caseId} at stage ${stage}`}>
      <header className="pane-head">
        <p className="pane-kicker">Live data · {caseId}</p>
        <h2>{snapshot.name}</h2>
        <p>{snapshot.where}</p>
      </header>
      <div className="pane-body" ref={bodyRef}>
        {stage === 1 ? (
          <SheetView row={snapshot.data as SheetRow} stage={1} />
        ) : null}
        {stage === 2 ? (
          <SheetView
            row={snapshot.data as NormalizedRow}
            stage={2}
            previous={previous?.data as SheetRow}
          />
        ) : null}
        {stage === 3 ? <CaseJson data={snapshot.data as CaseObject} /> : null}
        {stage === 4 ? (
          <JsonlLine line={snapshot.data as string} label="cases.jsonl" />
        ) : null}
        {stage === 5 ? <ScoreRows data={snapshot.data as ScoreStageData} /> : null}
        {stage === 6 ? <CheckCards checks={snapshot.data as CheckResult[]} /> : null}
        {stage === 7 ? <ExportCard receipt={snapshot.data as ExportReceipt} /> : null}
      </div>
    </section>
  );
}
