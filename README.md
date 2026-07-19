# Statecharts, Approval Testing & the AI Loop

A **self-contained, single-file** interactive field guide: how Harel's 1987 statechart
formalism and the diff-and-approve testing workflow combine into a practical harness for
AI-driven software development — with three working demos inside the page (a live
statechart simulator, BFS test-path generation from the machine graph, and a
run/diff/approve loop with simulated behavioral drift).

**Read it here: [the live page](https://casper3912.github.io/statecharts-approval-ai/)** —
or download `index.html` and open it from anywhere: `file://`, an email attachment, or an
intranet share all work. No external requests, fonts, or scripts; dark/light follows your
system; print-friendly.

## The thesis

Statecharts give software an explicit, drawable, executable model of behavior — a
deterministic skeleton. Approval testing turns "is this behavior still right?" into a
human-reviewable diff against an approved artifact. Combine them and the statechart
*generates* the test paths while approval testing supplies the *oracle* for each path.
Add AI and the loop closes: **AI proposes, the model constrains, the tests sense, the
human approves.**

## Verify

The page's own suite drives the simulator through generated paths and approval-checks the
traces — a working miniature of the loop it describes:

```bash
npm install
npx playwright install chromium
npm test                    # full suite incl. pixel-baseline visual regression (CI/Linux)
npm run test:functional     # functional tests only (skips visual baselines off-Linux)
```

17 Playwright tests: simulator semantics (guard blocking, event routing, keyboard
operability), path-generation determinism (13 reachable configurations), the
approve-the-trace workflow (pass → drift → diff → approve → idempotent green),
self-containment (zero external resources), TOC/progress chrome, print stylesheet,
accessibility basics, mobile overflow — plus three pixel-baseline visual regression shots
(the `-linux` snapshots ship in the repo and are validated by CI; local non-Linux runs use
`test:functional`).

CI (`.github/workflows/ci.yml`) runs the full suite on every push and deploys to GitHub
Pages **only when it is green**.

## License

MIT — see [LICENSE](LICENSE).
