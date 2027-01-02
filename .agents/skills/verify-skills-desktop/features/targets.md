# Targets

Application-owned Local Target Definitions. V1 creates, edits, and deletes
Local Targets only. At launch, the isolated fixture creates **This device**
bound to harness `codex` and `SKILLS_DESKTOP_WORKSPACE`.

## User-Facing Controls & Handles

- Primary nav button: `getByRole("button", "Targets")` (`h1` **Targets**, subtitle includes `V1 is Local-only`)
- Target search: `getByLabel("Search Targets")`, `getByRole("button", "Clear Target search")`
- Create button: `getByRole("button", "New Target")`
- Editor landmark: `getByRole("complementary", "Target Definition editor")`
  - `getByLabel("Display label")`
  - `getByLabel("Canonical workspace")`
  - `getByRole("button", "Save Target")`
- Per-Target card actions: `Refresh <label>`, `Edit <label>`, `Delete <label>`, `Copy workspace path for <label>`
- Sidebar Target switcher under **Active Target** switches the observed Target from any view.

## Deterministic Verification (`e2e/targets-and-comparison.e2e.ts`)

```bash
npx e2e run e2e/targets-and-comparison.e2e.ts --strict-cache
```

Covers creating a second Local Target pointing to the isolated fixture's
`secondWorkspace`, verifying `Target created` status, list heading, and edit
action.

## `e2e explore` Charters

```bash
# Local Target CRUD & validation
npx e2e explore 'Navigate to Targets, create a new Local Target using an existing isolated workspace directory, edit its display label, search for it, and delete it; also try saving with a missing workspace path and verify the error state does not corrupt saved targets' --max-steps 10 --output .e2e/bugbash/targets-crud

# V1 Local-only boundary check
npx e2e explore 'Navigate to Targets and inspect the New Target editor and target cards; verify Local-only V1 framing is clear, the last remaining target cannot be deleted, and no SSH Target can be created or saved' --max-steps 6 --output .e2e/bugbash/targets-v1-boundary
```

## Gotchas

- `Canonical workspace` is canonicalized via `realpath` in the main process; a nonexistent path must fail save with a user-facing alert.
- Always point test Targets at directories inside the isolated sandbox/fixture root — never a real developer workspace.
- Deleting the last remaining Target is intentionally disabled (`Target deletion is blocked`).
- A newly created Target has no inventory until refreshed.
