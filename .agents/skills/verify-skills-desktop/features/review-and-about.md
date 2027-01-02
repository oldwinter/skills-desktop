# Trusted Review, Recovery, Preferences & About

Covers the role-bound **Trusted Review** window (`skills-desktop://review/index.html`)
plus **Recovery**, **Language & appearance** preferences, and **About**
unsigned-preview release policy.

## User-Facing Controls & Handles

### Trusted Review (`skills-desktop://review/index.html`)
- Opened as a separate modal `BrowserWindow` via `Open Trusted Review` from Inventory or Collections.
- Capture in `@e2e-dev/electron` using `const reviewWindow = await electron.waitForWindow(() => openReviewButton.tap())`.
- Document title: `Skills Desktop Trusted Review`
- Headings: `Review removal`, `Review add`, `Review update`, `Review Official Collection`, `Review cancellation`
- Actions:
  - `getByRole("button", "Reject")` — rejects the review and closes the Review window automatically (`window.close()`).
  - `getByRole("button", "Approve mutation")` (or `Approve Official Collection plan`) — authorizes the single-use Confirmed Mutation, displays settled status (`Mutation started`), and presents `getByRole("button", "Close review")`.

### Recovery (`Primary -> Recovery`)
- Heading: `h1` **Recovery**
- Clean state: `h2` **No recovery work** (lists reconciliation-required or blocked legacy-harness Targets when present, each with one typed repair action).

### About (`Primary -> About`)
- Heading: `h1` **About**, product `h2` **Skills Desktop**, `Version 0.1.0`
- Update policy: packaged unsigned developer previews show `h2` **Manual upgrade**; unpackaged Electron builds (default `e2e.config.ts`) show `h2` **Checks unavailable**. Both expose `Export release diagnostics` and omit automatic Squirrel updates.
- Preferences panel (`data-testid="preferences-panel"`): **Language** (`English` / `简体中文`) and **Appearance** (`Follow system` / `Light` / `Dark` / `High contrast`).

## Deterministic Verification

```bash
npx e2e run e2e/smoke.e2e.ts e2e/inventory.e2e.ts --strict-cache
```

Covers:
- Dual-window Trusted Review **Reject** path (window closes cleanly, zero CLI mutation).
- Dual-window Trusted Review **Approve mutation** path (executes pinned `remove`, removes target skill from table and fixture `inventory.json`, preserves sibling skill).
- Recovery empty state and About `Manual upgrade` policy.

## `e2e explore` Charters

```bash
# Trusted Review reject vs approve lifecycle
npx e2e explore 'On Inventory, prepare a removal for a non-first skill, open Trusted Review, inspect the Command Plan and harness effect disclosure, Reject first and confirm the skill remains, then prepare removal again, Approve mutation, close review, and verify the skill disappears while other skills remain intact' --max-steps 10 --output .e2e/bugbash/trusted-review

# About unsigned preview & preferences
npx e2e explore 'Navigate to About, verify Skills Desktop version and Manual upgrade unsigned-preview messaging (no automatic update feed), then switch Appearance between Light, Dark, and High contrast and verify readability without layout breaks' --max-steps 8 --output .e2e/bugbash/about-preferences
```

## Gotchas

- **Reject auto-closes the Review window**: do not wait for `Close review` after clicking `Reject`; active window focus automatically returns to the workspace window.
- **Approve stays on settled state**: wait for `Close review` (or `Mutation started`), then tap `Close review` or call `reviewWindow.close()` before asserting workspace post-mutation state.
- **Export release diagnostics** opens a native OS save dialog and cannot be completed through DOM input alone.
- Wait for **Manual upgrade** or **Checks unavailable** on About rather than only `h1` **About** because application details load asynchronously (`Loading application details`).
