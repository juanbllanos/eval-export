import { useEffect, useMemo, useState } from "react";
import { DataPane } from "./components/DataPane";
import { ProgressBar } from "./components/ProgressBar";
import { StageCard } from "./components/StageCard";
import { ValidationFooter } from "./components/ValidationFooter";
import { CASE_COPY, STAGE_GUIDES } from "./data/stages";
import type {
  CaseId,
  ExportReceipt,
  ValidationReport,
  WalkthroughTrace,
} from "./data/types";
import pythonSource from "./data/export_eval_jsonl.py?raw";
import traceJson from "./data/walkthrough_trace.json";
import reportJson from "./data/validation_report.json";
import "./App.css";

const TRACE = traceJson as WalkthroughTrace;
const REPORT = reportJson as ValidationReport;
const RECEIPT = TRACE.H06.stages[6].data as ExportReceipt;
const PLAY_MS = 4200;

export default function App() {
  const [caseId, setCaseId] = useState<CaseId>("H06");
  const [stage, setStage] = useState(1);
  const [playing, setPlaying] = useState(false);

  const trace = TRACE[caseId];
  const guide = STAGE_GUIDES[stage - 1];
  const snapshot = trace.stages[stage - 1];

  const caseBlurb = useMemo(() => CASE_COPY[caseId].blurb, [caseId]);

  useEffect(() => {
    if (!playing || stage >= 7) return;
    const timer = window.setTimeout(() => {
      setStage((current) => {
        const next = Math.min(7, current + 1);
        if (next >= 7) setPlaying(false);
        return next;
      });
    }, PLAY_MS);
    return () => window.clearTimeout(timer);
  }, [playing, stage]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (typing) return;

      if (event.key === "ArrowRight") {
        event.preventDefault();
        setPlaying(false);
        setStage((current) => Math.min(7, current + 1));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setPlaying(false);
        setStage((current) => Math.max(1, current - 1));
      } else if (event.key === " " || event.code === "Space") {
        event.preventDefault();
        setPlaying((value) => {
          if (!value && stage >= 7) {
            setStage(1);
          }
          return !value;
        });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage]);

  function goTo(next: number) {
    setPlaying(false);
    setStage(next);
  }

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <p className="eyebrow">Locked synthetic eval export</p>
          <h1>From sheet row to JSONL</h1>
          <p className="lede">
            Follow one real case through the seven stages that produced{" "}
            <code>cases.jsonl</code> and <code>scores.jsonl</code>.
          </p>
        </div>
        <div className="case-switch" role="group" aria-label="Example case">
          {(Object.keys(CASE_COPY) as CaseId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={id === caseId ? "pill-toggle active" : "pill-toggle"}
              aria-pressed={id === caseId}
              onClick={() => setCaseId(id)}
            >
              {CASE_COPY[id].label}
            </button>
          ))}
        </div>
      </header>

      <p className="case-blurb">{caseBlurb}</p>

      <ProgressBar stage={stage} onSelect={goTo} />

      <div className="controls">
        <button
          type="button"
          onClick={() => goTo(Math.max(1, stage - 1))}
          disabled={stage === 1}
        >
          Previous
        </button>
        <button
          type="button"
          className="play"
          aria-pressed={playing}
          onClick={() => {
            setPlaying((value) => {
              if (!value && stage >= 7) setStage(1);
              return !value;
            });
          }}
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          onClick={() => goTo(Math.min(7, stage + 1))}
          disabled={stage === 7}
        >
          Next
        </button>
        <p className="hint">Left / Right arrows step. Space plays or pauses.</p>
      </div>

      <main className="workspace">
        <DataPane caseId={caseId} stage={stage} trace={trace} />
        <StageCard
          caseId={caseId}
          guide={guide}
          where={snapshot.where}
          source={pythonSource}
        />
      </main>

      <ValidationFooter report={REPORT} receipt={RECEIPT} />
    </div>
  );
}
