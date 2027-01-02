---
name: verify-skills-desktop
description: Verify user-visible Local-only changes in Skills Desktop using @e2e-dev/electron deterministic tests, e2e explore charters, and e2e mcp inside an isolated sandbox fixture.
---

# Verify Skills Desktop

Project-local verification playbook for **Skills Desktop** (`oldwinter/skills-desktop`),
built on `e2e@0.26.1`, `@e2e-dev/electron@0.1.1`, and `@e2e-dev/acp@0.1.5`.

Skills Desktop is an Electron client over the pinned `npx skills@1.5.23` CLI.
The user-facing surfaces are:

- **Workspace window**: `skills-desktop://workspace/index.html` (Inventory, Comparison, Collections, Targets, Publish, Studio, Recovery, About)
- **Trusted Review window**: `skills-desktop://review/index.html` (role-bound confirmation surface for mutations, collections, and publication)

V1 is **Local-only**. SSH Target UI is intentionally disabled (`SSH · Not available in V1`).
Do not use `prototype/` as a verification target; it is historical design evidence only.

## Safety Boundary (Non-Negotiable)

Skills Desktop delegates inventory and mutation commands to `npx skills`.
**Never point verification at the developer's real `HOME`, `~/.claude`, `~/.agents`, or real `npx`.**

- `e2e.config.ts` isolates every `e2e run`, `e2e explore`, and `e2e mcp` launch
  through `services.sandbox` (`.e2e/sandbox`, wiped and recreated per run and
  removed on teardown) plus per-test `mkdtemp` fixtures in `e2e/fixtures.ts`.
- Each Electron run gets its own `--user-data-dir`, isolated `HOME`,
  `SKILLS_DESKTOP_WORKSPACE`, `XDG_CONFIG_HOME`, `XDG_CACHE_HOME`,
  `NPM_CONFIG_CACHE`, `TMPDIR`, and a stub `npx` binary first on `PATH`.
- Anonymous e2e telemetry is disabled by default (`E2E_TELEMETRY_DISABLED=1`).
- Never commit `.e2e/results/`, `.e2e/logs/`, `.e2e/bugbash/`, `.e2e/proof/`,
  or `.e2e/sandbox/`. Keep `.e2e/cache/` committable if replay entries are added.

## Dual-Mode Execution Model

1. **Deterministic Gate (CI & Local Default — Zero Model Calls)**:
   - Every test in `e2e/**/*.e2e.ts` uses deterministic `screen` / `electron`
     locators and assertions with zero `agent.*` model calls and zero API keys.
   - Works identically with `CI=true` or without `agy` on `PATH`.
2. **Local Exploratory Verification (`e2e explore` via `@e2e-dev/acp`)**:
   - When `CI` is unset/false, `E2E_DISABLE_ACP` is unset/false, and `agy` is
     executable on `PATH`, `e2e.config.ts` automatically configures `agents.default`
     using `acp({ name: "antigravity", command: "agy", args: ["acp", "--stdio", "--disable-telemetry"] })`.
   - Use `npx e2e explore` for goal-driven bug hunts and branch-diff checks.

## Workflow

### 1. Preflight & Doctor

Build the desktop bundles and confirm test discovery and Electron readiness:

```bash
npm run build
npm run test:e2e:list
npx e2e doctor
```

On a fresh install of Electron 45+, the first `e2e run` downloads the Electron
binary automatically during `@e2e-dev/electron`'s `prepare` step.

### 2. Run Deterministic E2E Suite

Full deterministic suite with `--strict-cache` (CI parity):

```bash
npm run test:e2e:smoke
```

Targeted single-file or single-test run during development:

```bash
npx e2e run e2e/inventory.e2e.ts --strict-cache --retries 0
npx e2e run e2e/inventory.e2e.ts:24 --strict-cache --action-timeout 5000 --retries 0
```

CI parity check locally (disables ACP agent and verifies zero external dependency):

```bash
CI=true npm run test:e2e:list
CI=true npm run test:e2e:smoke
```

On headless Linux (no `DISPLAY`), wrap runs with `xvfb-run --auto-servernum`:

```bash
xvfb-run --auto-servernum npm run test:e2e:smoke
```

### 3. Run Local Exploratory Charters (`e2e explore`)

Pick the matching charter from [features/README.md](features/README.md) or run
a branch-diff pass:

```bash
# Explore changes on the current branch relative to origin/main
npx e2e explore --changed-since origin/main --max-steps 8 --output .e2e/bugbash/branch

# Explore a specific feature charter
npx e2e explore '<charter from features/*.md>' --max-steps 8 --output .e2e/bugbash/<slug>
```

For interactive inspection and live locator trials, start the MCP bridge:

```bash
npx e2e mcp --target electron
```

### 4. Triage & Promote Findings

Inspect `.e2e/results/<test>/trace.md` (for test failures) or
`.e2e/bugbash/<slug>/report.json` (for exploratory findings). Classify every
finding before acting:

- **Design / V1 Scope**: SSH disabled, `Manual upgrade` / `Checks unavailable`
  on unsigned or unpackaged builds, `Update scope` disabled on **All scopes**,
  last Target deletion blocked -> expected behavior, not a bug.
- **Fixture Boundary**: Native OS file dialogs (`Import .skillpack`,
  `Export release diagnostics`) or stubbed CLI verbs -> verify boundary behavior
  rather than OS picker chrome.
- **Confirmed Bug**: Write a deterministic reproduction test under `e2e/` using
  `test` from `./fixtures.js` so CI prevents regressions permanently.

## Feature Map

Read the relevant feature doc before verifying or writing new tests:

- [features/README.md](features/README.md) — feature index and V1 boundaries
- [features/inventory.md](features/inventory.md) — browse, search, scope filter, inspector, mutation Command Plan
- [features/targets.md](features/targets.md) — Local Target CRUD, workspace canonicalization, rail switcher
- [features/comparison.md](features/comparison.md) — two-target diff, Differences only, Swap
- [features/collections.md](features/collections.md) — Official Collections (`Skills Desktop Starter`), Collection Plan
- [features/review-and-about.md](features/review-and-about.md) — Trusted Review modal window, Recovery, Preferences, About

## Proof Standards

1. Drive the real Electron workspace window and, for mutations, the real
   Trusted Review window (`electron.waitForWindow`). Never call internal
   renderer bridge APIs as a substitute for user interaction.
2. Verify both UI state and the CLI boundary (`desktop.readInvocations()` and
   `desktop.readInventory()`). Preview strings in Command Plan are never proof
   of execution.
3. Keep every test independent: each test must pass alone and twice
   consecutively with `--strict-cache`.
4. For list mutations, act on a non-first item and assert sibling items remain
   unchanged.
5. Check `desktop.readFatalErrors()` to confirm zero fatal console errors or
   renderer crashes.

## Known Runtime Notes (Electron 45 / `@e2e-dev/electron@0.1.1`)

- **On-demand Electron binary**: Electron 45+ skips binary download during `npm install`; `@e2e-dev/electron` downloads it automatically in `prepare` on the first `e2e run`.
- **macOS `realpath` & `HOME`**: Compare `app.getPath("userData")` against `realpath(electron.userDataDir)` (`/tmp` vs `/private/tmp`), and verify isolation via `process.env.HOME` and `process.env.SKILLS_DESKTOP_WORKSPACE` rather than `app.getPath("home")` (which macOS resolves via `NSHomeDirectory()`).
- **Electron 45 `console-message` event**: Use a single-argument listener `(details) => ...` (`WebContentsConsoleMessageEventParams`) to avoid deprecation warnings.
- **Strict CSP notices**: Both renderers declare `frame-ancestors 'none'` in a `<meta>` CSP tag (logged as a non-fatal Chromium notice) and enforce `style-src 'self'` (which logs a non-fatal notice when `@e2e-dev/electron` injects its password-mask style during failure screenshots).
- **Unpackaged vs packaged About view**: Unpackaged runs (`appPath: "apps/desktop"`) display **Checks unavailable** on About; packaged unsigned previews display **Manual upgrade**.
