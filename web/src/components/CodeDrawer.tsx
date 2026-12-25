import { useState } from "react";
import type { CodeRange } from "../data/types";
import { highlightPython, sliceSource } from "../lib/highlight";

type CodeDrawerProps = {
  source: string;
  ranges: CodeRange[];
};

export function CodeDrawer({ source, ranges }: CodeDrawerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="code-drawer">
      <button
        type="button"
        className="code-toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? "Hide Python code for this stage" : "Show Python code for this stage"}
      </button>
      {open ? (
        <div className="code-panel">
          {ranges.map((range) => {
            const snippet = sliceSource(source, range.start, range.end);
            const lines = snippet.split("\n");
            return (
              <figure key={`${range.start}-${range.end}`} className="code-block">
                <figcaption>
                  {range.label} · lines {range.start}–{range.end}
                </figcaption>
                <pre>
                  {lines.map((line, index) => (
                    <div key={range.start + index} className="code-line">
                      <span className="code-lineno">{range.start + index}</span>
                      <span className="code-text">{highlightPython(line)}</span>
                    </div>
                  ))}
                </pre>
              </figure>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
