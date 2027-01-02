# Comparison

Dimensioned diff between two Local Target inventories aligned by skill name
(Comparison Key). Presence, Declared Source, Harness coverage, Revision,
Content Fingerprint, and Freshness remain distinct dimensions.

## User-Facing Controls & Handles

- Primary nav button: `getByRole("button", "Comparison")` (`h1` **Comparison**)
- Empty gate (single Target): `Needs a second Local Target`, disabled `Compare`
- Target selectors: `getByLabel("Left Target")`, `getByLabel("Right Target")`, `getByRole("button", "Swap comparison Targets")`
- Action button: `getByRole("button", "Compare")`
- Filter controls: `getByLabel("Search comparison skills")`, `getByRole("button", "Clear search")`, `getByLabel("Differences only")`
- Aligned table: `getByRole("table")` with summary statuses (`Matched`, `Missing`, `Source mismatch`, `Unknown evidence`, `Revision or content drift`)
- Inspector: `getByRole("complementary", "Selected comparison evidence")` with `Prepare for Left` / `Prepare for Right`

## Deterministic Verification (`e2e/targets-and-comparison.e2e.ts`)

```bash
npx e2e run e2e/targets-and-comparison.e2e.ts --strict-cache
```

Covers:
1. Empty single-target gate (`Needs a second Local Target`, verified in `e2e/smoke.e2e.ts`).
2. Creating and refreshing a second Local Target with a distinct fixture inventory, clicking **Compare**, enabling **Differences only**, and verifying the missing skill (`e2e-alpha-skill`) remains visible while matched skills (`e2e-project-skill`) are filtered out.

## `e2e explore` Charters

```bash
# Two-target comparison workflow
npx e2e explore 'In Targets, create a second Local Target and refresh it, then open Comparison, run Compare, inspect aligned skill rows, swap Left and Right Targets, test Search comparison skills and Differences only, and verify row counts and inspector details remain accurate' --max-steps 12 --output .e2e/bugbash/comparison-diff
```

## Gotchas

- Left and Right Targets must differ; selecting the same Target disables **Compare** with `Left and Right must be different Targets`.
- `Prepare for Left` / `Prepare for Right` requires Fresh evidence on both Targets and a row classified as `Missing` or `Revision or content drift` for that side.
- SSH Targets are disabled in V1 and cannot be selected as a plannable comparison side.
