import type { CaseId, StageGuide } from "../data/types";
import { CodeDrawer } from "./CodeDrawer";

type StageCardProps = {
  caseId: CaseId;
  guide: StageGuide;
  where: string;
  source: string;
};

export function StageCard({ caseId, guide, where, source }: StageCardProps) {
  return (
    <aside className="stage-card">
      <p className="stage-kicker">Stage {guide.stage} of 7</p>
      <h2>{guide.title}</h2>
      <p className="stage-source">{guide.sourceFor(caseId)}</p>
      <p className="stage-where">{where}</p>
      <p className="stage-sentence">{guide.sentence}</p>
      <CodeDrawer source={source} ranges={guide.rangesFor(caseId)} />
    </aside>
  );
}
