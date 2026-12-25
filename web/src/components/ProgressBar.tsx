import { STAGE_GUIDES } from "../data/stages";

type ProgressBarProps = {
  stage: number;
  onSelect: (stage: number) => void;
};

export function ProgressBar({ stage, onSelect }: ProgressBarProps) {
  return (
    <nav className="progress" aria-label="Export stages">
      {STAGE_GUIDES.map((item) => {
        const state =
          item.stage === stage ? "current" : item.stage < stage ? "done" : "todo";
        return (
          <button
            key={item.stage}
            type="button"
            className={`progress-step ${state}`}
            aria-current={item.stage === stage ? "step" : undefined}
            onClick={() => onSelect(item.stage)}
          >
            <span className="progress-bar" aria-hidden="true" />
            <span className="progress-name">
              <span className="progress-num">{item.stage}</span>
              {item.shortName}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
