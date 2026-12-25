# Eval export walkthrough

Interactive step-by-step view of how 30 locked synthetic compliance eval cases and 120 graded runs were exported from spreadsheet tabs into `cases.jsonl` and `scores.jsonl`.

The app is a static React + TypeScript + Vite site. Trace snapshots, the export script, and the validation report are bundled from `src/data/`. There is no backend.

```bash
npm install
npm run dev
npm run build
```
