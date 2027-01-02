# Inventory

Normalized project-plus-global observation of the selected Local Target
through the pinned `npx skills@1.5.23 list --json` dialect. Default workspace
view (`skills-desktop://workspace/index.html`, `h1` **Inventory**).

## User-Facing Controls & Handles

- Primary nav button: `getByRole("button", "Inventory")` (`aria-current="page"`)
- Header actions: `getByRole("button", "Refresh inventory")`, `getByRole("button", "Cancel refresh")`
- Search input: `getByLabel("Search inventory")` (`/` focuses search, Escape or `getByRole("button", "Clear inventory search")` clears)
- Sort select: `getByLabel("Sort inventory")` (`Observed order`, `Name A-Z`, `Name Z-A`)
- Scope group: `getByRole("group", "Inventory scope")` with `All scopes`, `Project scope`, `Global scope`
- Skill rows: `getByRole("button", "<skill-name>")`
- Inspector: `getByRole("complementary", "Selected skill evidence")` (`h2` matches selected skill name)
- Mutation controls: `Prepare add`, `Prepare update`, `Prepare removal`, `Update scope`, then `Open Trusted Review`

## Deterministic Verification (`e2e/inventory.e2e.ts`)

Run just this file with zero model calls:

```bash
npx e2e run e2e/inventory.e2e.ts --strict-cache
```

Covers:
1. Search filtering (`Search inventory`) and match-count subtitle updates.
2. Clearing search (`Clear inventory search`) restores all fixture skills.
3. Scope filtering (`Global scope`) hides project skills.
4. Selecting a non-first project skill updates `Selected skill evidence` inspector.
5. `Prepare removal` -> **Open Trusted Review** -> **Reject** leaves fixture `inventory.json` and `invocations.log` untouched.
6. `Prepare removal` -> **Open Trusted Review** -> **Approve mutation** removes the second project skill, preserves the first skill, and records pinned `remove` argv in `invocations.log`.

## `e2e explore` Charters

```bash
# Browse, search, sort, and scope interactions
npx e2e explore 'Starting on Inventory, exercise search, clear search, sort options, and project/global scope filters; verify counts and the Selected skill evidence inspector stay consistent for every selected skill' --max-steps 8 --output .e2e/bugbash/inventory-browse

# Add Skill form validation and edge inputs
npx e2e explore 'Starting on Inventory, test the Add Skill form with empty values, malformed non-owner/repo sources, whitespace, and a valid owner/repo; verify validation copy is clear and Prepare add stays safely gated' --max-steps 8 --output .e2e/bugbash/inventory-add-validation
```

## Gotchas

- The first visible inventory row is auto-selected on load; explicitly click a non-first row when verifying inspector updates or row removal.
- `Update scope` stays disabled when **All scopes** is active.
- `Prepare add` without source inspection requires a `owner/repository` GitHub form.
- Command Plan previews are explanatory text only; prove mutations via Trusted Review plus stub `invocations.log` and `inventory.json`.
