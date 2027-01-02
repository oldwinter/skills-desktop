# Skills Desktop Verification Feature Map

This feature map covers the user-facing Local-only V1 surfaces of Skills Desktop
for both deterministic `@e2e-dev/electron` regression tests (`e2e/*.e2e.ts`) and
local exploratory verification (`npx e2e explore`).

All runs use an isolated temporary fixture home, workspace, `userData`
directory, and stub `npx` (`skills@1.5.23`) so host `~/.claude`, `~/.agents`,
and local skill installations are never read or mutated.

## Feature Index

| Feature | User Entry | Deterministic Coverage | Exploration Charters |
| --- | --- | --- | --- |
| [Inventory](inventory.md) | Primary **Inventory** (default) | `e2e/smoke.e2e.ts`, `e2e/inventory.e2e.ts` | Search, scope filters, inspector accuracy, empty/error states, Command Plan boundary |
| [Targets](targets.md) | Primary **Targets** | `e2e/targets-and-comparison.e2e.ts` | Local Target CRUD, canonical workspace validation, rail switching, V1 SSH closed door |
| [Comparison](comparison.md) | Primary **Comparison** | `e2e/targets-and-comparison.e2e.ts` | Single-target empty gate, two-target alignment, Differences only, Swap, search |
| [Collections](collections.md) | Primary **Collections** | `e2e/targets-and-comparison.e2e.ts` | `Skills Desktop Starter` assessment, selection controls, skill filter, Collection Plan |
| [Review & About](review-and-about.md) | **Open Trusted Review**, Primary **Recovery**, Primary **About** | `e2e/smoke.e2e.ts`, `e2e/inventory.e2e.ts` | Dual-window Reject/Approve flow, Recovery empty/typed states, Preferences, unsigned-preview About |

## V1 Scope Boundaries (Do Not File as Bugs)

- **SSH Targets**: SSH creation and SSH mutation/comparison are intentionally
  disabled in Local-only V1 (`SSH · Not available in V1`).
- **About Update Channel**: Unsigned developer preview builds intentionally
  render **Manual upgrade** and omit live Squirrel automatic update checks.
- **Prototype Directory**: `prototype/` is historical interaction evidence only
  and is never a verification target.
- **Command Plan Previews**: Preview text is explanatory output, not executable
  shell input. Always prove mutations through Trusted Review plus CLI stub
  invocations (`invocations.log`) and fixture state (`inventory.json`).
