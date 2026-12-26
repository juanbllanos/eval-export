import { useState } from "react";
import type { ExportReceipt, ValidationReport } from "../data/types";

type ValidationFooterProps = {
  report: ValidationReport;
  receipt: ExportReceipt;
};

export function ValidationFooter({ report, receipt }: ValidationFooterProps) {
  const [open, setOpen] = useState(false);
  const safety = report.checks.find((check) =>
    check.check.startsWith("no emails, phone numbers"),
  );
  const passedChecks = report.checks.filter((check) => check.ok).length;

  return (
    <footer className="footer">
      <div className="footer-bar">
        <button
          type="button"
          className="footer-toggle"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Hide validation totals" : "Show validation totals"}
        </button>
        <p className="footer-totals">
          <span>{report.counts.cases} locked cases</span>
          <span>{report.counts.scores} graded score rows</span>
          <span>
            {report.all_ok ? "100% synthetic safety checks passed" : "checks failed"}
            {safety?.detail ? ` · ${safety.detail}` : ""}
          </span>
          <span>
            {passedChecks}/{report.checks.length} checks passed
          </span>
        </p>
        <p className="footer-links">
          {receipt.files.map((file) => (
            <code key={file.path}>{file.path}</code>
          ))}
        </p>
      </div>
      {open ? (
        <div className="footer-drawer">
          <table>
            <thead>
              <tr>
                <th>Locked arm</th>
                <th>Passed</th>
                <th>Misses</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(report.pass_rates).map(([name, rate]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>
                    {rate.passed}/{rate.graded}
                    {rate.passed === rate.locked_expected ? "" : " · mismatch"}
                  </td>
                  <td>
                    {Object.keys(rate.misses).length === 0
                      ? "none"
                      : Object.entries(rate.misses)
                          .map(([id, code]) => `${id} ${code}`)
                          .join(", ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {report.totals ? (
            <table>
              <thead>
                <tr>
                  <th>Total across splits</th>
                  <th>Passed</th>
                  <th>Misses</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(report.totals).map(([name, total]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>
                      {total.passed}/{total.graded}
                    </td>
                    <td>
                      {typeof total.misses === "number"
                        ? total.misses + " misses"
                        : !total.misses || Object.keys(total.misses).length === 0
                          ? "none"
                          : Object.entries(total.misses)
                              .map(([id, code]) => id + " " + code)
                              .join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          <p className="footer-note">
            {Object.keys(report.excluded_harder_cases).length === 0
              ? "Harder cases not included in this export: none. All harder cases and all holdout cases (HO1–HO5) are included."
              : `Harder cases not included in this export: ${Object.entries(
                  report.excluded_harder_cases,
                )
                  .map(([id, info]) => `${id} (${info.Juan_Status})`)
                  .join("; ")}.`}
          </p>
        </div>
      ) : null}
    </footer>
  );
}
