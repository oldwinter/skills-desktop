# Collections

Bundled **Official Collections** (`Skills Desktop Starter`, release 1, skill
`find-skills`, source `vercel-labs/skills`) and offline `.skillpack`
Imported Packages. Collections produce ordinary Mutation Intents and never
invent a second installer or desired-state sync engine.

## User-Facing Controls & Handles

- Primary nav button: `getByRole("button", "Collections")` (`h1` **Official Collections**)
- Release selector: `Skills Desktop Starter / release 1`
- Skill filter: `getByLabel("Filter skills")`, `getByRole("button", "Clear skill filter")`
- Target inclusion: `getByRole("checkbox", "Include <label>")`
- Skill selection: `getByRole("checkbox", "Select find-skills")` (or `Select find-skills on <label>` when multiple Targets exist), plus `Select missing skills` / `Clear selection`
- Plan generation: `getByRole("button", "Prepare plan")` -> `h2` **Collection Plan** -> `getByRole("button", "Open Trusted Review")`
- Details inspector: `getByRole("complementary", "Official Collection details")`

## Deterministic Verification (`e2e/targets-and-comparison.e2e.ts`)

```bash
npx e2e run e2e/targets-and-comparison.e2e.ts --strict-cache
```

Covers navigating to **Official Collections**, confirming **Skills Desktop Starter** is bundled, selecting `find-skills`, clicking **Prepare plan**, and asserting **Collection Plan** and enabled **Open Trusted Review**.

## `e2e explore` Charters

```bash
# Official Collection assessment and planning
npx e2e explore 'Navigate to Collections, inspect the bundled Skills Desktop Starter release details, test Filter skills with matching and non-matching queries, select missing skills, click Prepare plan, and verify Collection Plan shows sequential non-transactional semantics and enables Open Trusted Review' --max-steps 8 --output .e2e/bugbash/collections-plan
```

## Gotchas

- `Prepare plan` remains disabled until at least one eligible skill is selected on an included Local Target with Fresh inventory.
- Checkbox labels change from `Select find-skills` to `Select find-skills on <label>` when more than one Target exists.
- `Import .skillpack` opens a native OS file picker dialog; do not treat cancelling the dialog as a failure.
- SSH Target rows keep **Include** disabled in Local-only V1.
