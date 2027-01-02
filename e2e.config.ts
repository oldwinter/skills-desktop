import { mkdir, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { acp } from "@e2e-dev/acp";
import { electron } from "@e2e-dev/electron";
import { defineConfig, defineService } from "e2e";

import {
  buildIsolatedSandboxEnv,
  ensureDesktopBuilt,
  findExecutableOnPath,
  isEnvFlagEnabled,
  seedIsolatedFixtureRoot,
} from "./e2e/support/fixture.js";

// Keep anonymous CLI telemetry disabled by default for local and CI runs.
process.env.E2E_TELEMETRY_DISABLED ??= "1";
process.env.E2E_UPDATE_CHECK_DISABLED ??= "1";

const projectRoot = dirname(fileURLToPath(import.meta.url));
const defaultSandboxRoot = resolve(projectRoot, ".e2e", "sandbox");
const defaultSandboxEnv = buildIsolatedSandboxEnv(defaultSandboxRoot);

const isCi = isEnvFlagEnabled(process.env.CI);
const acpExplicitlyDisabled = isEnvFlagEnabled(process.env.E2E_DISABLE_ACP);
const hasAgyOnPath = findExecutableOnPath("agy") !== undefined;
const enableLocalAcp = !isCi && !acpExplicitlyDisabled && hasAgyOnPath;

const SKILLS_DESKTOP_AGENT_CONTEXT = [
  "Skills Desktop is a Local-only V1 Electron client over the pinned npx skills@1.5.23 CLI.",
  "All runs use an isolated temporary fixture home, workspace, userData directory, and stub npx binary.",
  "SSH Target controls are intentionally disabled or labeled not available in V1 — do not treat disabled SSH controls as bugs.",
  "About shows Manual upgrade on unsigned developer preview builds — do not expect automatic Squirrel updates.",
  "Trusted Review opens in a separate modal window (skills-desktop://review/index.html) when clicking Open Trusted Review.",
].join(" ");

const sandbox = defineService({
  shutdownTimeout: 15_000,
  startupTimeout: 180_000,
  async *start({ signal }) {
    await ensureDesktopBuilt(projectRoot, signal);
    await rm(defaultSandboxRoot, { force: true, recursive: true });
    await mkdir(defaultSandboxRoot, { recursive: true });
    const fixture = await seedIsolatedFixtureRoot(defaultSandboxRoot);
    try {
      yield {
        home: fixture.home,
        root: fixture.root,
        secondWorkspace: fixture.secondWorkspace,
        workspace: fixture.workspace,
      };
    } finally {
      await fixture.cleanup();
    }
  },
});

export default defineConfig({
  projectId: "skills-desktop",
  services: { sandbox },
  targets: [
    {
      app: {
        appPath: "apps/desktop",
        launchArguments: [
          "--lang=en-US",
          ...(process.platform === "darwin" ? ["--use-mock-keychain"] : []),
        ],
      },
      engine: electron({
        env: defaultSandboxEnv,
      }),
      name: "electron",
    },
  ],
  tests: "e2e/**/*.e2e.ts",
  workers: 1,
  ...(enableLocalAcp
    ? {
        agents: {
          default: {
            context: SKILLS_DESKTOP_AGENT_CONTEXT,
            executor: acp({
              args: ["acp", "--stdio", "--disable-telemetry"],
              command: "agy",
              name: "antigravity",
            }),
            maxModelCalls: 40,
            maxSteps: 40,
          },
        },
      }
    : {}),
});
