import type { ReactNode } from "react";

const PY_KEYWORDS = new Set([
  "and",
  "as",
  "assert",
  "break",
  "class",
  "continue",
  "def",
  "elif",
  "else",
  "except",
  "False",
  "finally",
  "for",
  "from",
  "if",
  "import",
  "in",
  "is",
  "lambda",
  "None",
  "not",
  "or",
  "pass",
  "raise",
  "return",
  "True",
  "try",
  "while",
  "with",
  "yield",
]);

export function highlightPython(source: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /(#.*$)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)|(\s+)|(.)/gm;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(source)) !== null) {
    const [text, comment, string, number, ident, space, other] = match;
    if (comment) {
      nodes.push(
        <span key={key++} className="tok-comment">
          {comment}
        </span>,
      );
    } else if (string) {
      nodes.push(
        <span key={key++} className="tok-string">
          {string}
        </span>,
      );
    } else if (number) {
      nodes.push(
        <span key={key++} className="tok-number">
          {number}
        </span>,
      );
    } else if (ident) {
      const cls = PY_KEYWORDS.has(ident)
        ? "tok-keyword"
        : source[pattern.lastIndex] === "("
          ? "tok-fn"
          : "tok-ident";
      nodes.push(
        <span key={key++} className={cls}>
          {ident}
        </span>,
      );
    } else if (space) {
      nodes.push(<span key={key++}>{space}</span>);
    } else {
      nodes.push(
        <span key={key++} className="tok-punct">
          {other ?? text}
        </span>,
      );
    }
  }
  return nodes;
}

export function highlightJson(source: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /("(?:\\.|[^"\\])*")(\s*:)?|(\btrue\b|\bfalse\b|\bnull\b)|(-?\d+(?:\.\d+)?)|(\s+)|(.)/g;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(source)) !== null) {
    const [, str, colon, literal, number, space, other] = match;
    if (str && colon) {
      nodes.push(
        <span key={key++} className="tok-key">
          {str}
        </span>,
      );
      nodes.push(
        <span key={key++} className="tok-punct">
          {colon}
        </span>,
      );
    } else if (str) {
      nodes.push(
        <span key={key++} className="tok-string">
          {str}
        </span>,
      );
    } else if (literal) {
      nodes.push(
        <span key={key++} className="tok-literal">
          {literal}
        </span>,
      );
    } else if (number) {
      nodes.push(
        <span key={key++} className="tok-number">
          {number}
        </span>,
      );
    } else if (space) {
      nodes.push(<span key={key++}>{space}</span>);
    } else {
      nodes.push(
        <span key={key++} className="tok-punct">
          {other}
        </span>,
      );
    }
  }
  return nodes;
}

export function prettyJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export function sliceSource(source: string, start: number, end: number): string {
  return source.split("\n").slice(start - 1, end).join("\n");
}
