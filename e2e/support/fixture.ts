import { spawn } from "node:child_process";
import { accessSync, constants, existsSync, statSync } from "node:fs";
import {
  chmod,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";

export const CLI_VERSION = "1.5.23";
export const E2E_PROJECT_SKILL = "e2e-project-skill";
export const E2E_ALPHA_SKILL = "e2e-alpha-skill";
export const E2E_GLOBAL_SKILL = "e2e-global-skill";
export const E2E_PROJECT_SOURCE = "example/skills-desktop-e2e";
export const E2E_ALPHA_SOURCE = "example/skills-desktop-alpha";

export type StubProcessMode = "empty" | "failure" | "success";

export interface StubInventoryEntry {
  readonly agents: readonly string[];
  readonly name: string;
  readonly path: string;
  readonly scope: "global" | "project";
  readonly source: string | null;
  readonly sourceType: "github" | null;
  readonly sourceUrl: string | null;
}

export interface StubInventoryState {
  readonly global: readonly StubInventoryEntry[];
  readonly project: readonly StubInventoryEntry[];
  readonly secondaryProject: readonly StubInventoryEntry[];
  readonly secondaryWorkspace: string;
}

export interface IsolatedDesktopFixture {
  readonly bin: string;
  readonly cache: string;
  readonly config: string;
  readonly env: Readonly<Record<string, string>>;
  readonly home: string;
  readonly invocationLog: string;
  readonly inventoryPath: string;
  readonly root: string;
  readonly secondWorkspace: string;
  readonly temporary: string;
  readonly workspace: string;
  cleanup(): Promise<void>;
  readInventory(): Promise<StubInventoryState>;
  readInvocations(): Promise<readonly (readonly string[])[]>;
  setProcessMode(mode: StubProcessMode): Promise<void>;
}

const REQUIRED_DESKTOP_DIST_FILES = [
  "apps/desktop/dist/main/index.js",
  "apps/desktop/dist/preload/workspace.cjs",
  "apps/desktop/dist/preload/review.cjs",
  "apps/desktop/dist/renderer/index.html",
  "apps/desktop/dist/review-renderer/index.html",
] as const;

export function isEnvFlagEnabled(
  value: string | undefined,
): boolean {
  if (value === undefined) return false;
  const normalized = value.trim().toLowerCase();
  return normalized !== "" && normalized !== "0" && normalized !== "false";
}

function isExecutableFile(
  filePath: string,
  platform: NodeJS.Platform,
): boolean {
  try {
    if (!statSync(filePath).isFile()) return false;
    if (platform === "win32") return true;
    accessSync(filePath, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function findExecutableOnPath(
  name: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
  platform: NodeJS.Platform = process.platform,
): string | undefined {
  const pathValue = env.PATH ?? env.Path ?? "";
  if (pathValue.trim() === "") return undefined;

  const extensions =
    platform === "win32"
      ? (env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD")
          .split(";")
          .filter((ext) => ext.trim() !== "")
      : [""];

  for (const rawDir of pathValue.split(delimiter)) {
    const dir = rawDir.trim().replace(/^"|"$/g, "");
    if (dir === "") continue;
    for (const ext of extensions) {
      const candidate = join(
        dir,
        ext !== "" && !name.toLowerCase().endsWith(ext.toLowerCase())
          ? `${name}${ext}`
          : name,
      );
      if (isExecutableFile(candidate, platform)) {
        return candidate;
      }
    }
  }
  return undefined;
}

export function buildIsolatedSandboxEnv(
  root: string,
  basePath: string = process.env.PATH ?? "",
  platform: NodeJS.Platform = process.platform,
): Record<string, string> {
  const home = join(root, "home");
  const workspace = join(root, "workspace");
  const config = join(root, "config");
  const cache = join(root, "cache");
  const temporary = join(root, "tmp");
  const bin = join(root, "bin");
  const pathSeparator = platform === "win32" ? ";" : ":";

  return {
    HOME: home,
    NPM_CONFIG_CACHE: cache,
    PATH: `${bin}${basePath !== "" ? `${pathSeparator}${basePath}` : ""}`,
    SKILLS_DESKTOP_WORKSPACE: workspace,
    TMPDIR: temporary,
    XDG_CACHE_HOME: cache,
    XDG_CONFIG_HOME: config,
    ...(platform === "win32"
      ? {
          APPDATA: join(config, "Roaming"),
          LOCALAPPDATA: join(config, "Local"),
          TEMP: temporary,
          TMP: temporary,
          USERPROFILE: home,
        }
      : {}),
  };
}

export function defaultInventoryState(
  workspace: string,
  secondWorkspace: string,
  home: string,
): StubInventoryState {
  return {
    global: [
      {
        agents: ["Codex"],
        name: E2E_GLOBAL_SKILL,
        path: join(home, ".agents", "skills", E2E_GLOBAL_SKILL),
        scope: "global",
        source: null,
        sourceType: null,
        sourceUrl: null,
      },
    ],
    project: [
      {
        agents: ["Codex"],
        name: E2E_PROJECT_SKILL,
        path: join(workspace, ".agents", "skills", E2E_PROJECT_SKILL),
        scope: "project",
        source: E2E_PROJECT_SOURCE,
        sourceType: "github",
        sourceUrl: "https://example.test/skills-desktop-e2e.git",
      },
      {
        agents: ["Codex"],
        name: E2E_ALPHA_SKILL,
        path: join(workspace, ".agents", "skills", E2E_ALPHA_SKILL),
        scope: "project",
        source: E2E_ALPHA_SOURCE,
        sourceType: "github",
        sourceUrl: "https://example.test/skills-desktop-alpha.git",
      },
    ],
    secondaryProject: [
      {
        agents: ["Codex"],
        name: E2E_PROJECT_SKILL,
        path: join(secondWorkspace, ".agents", "skills", E2E_PROJECT_SKILL),
        scope: "project",
        source: E2E_PROJECT_SOURCE,
        sourceType: "github",
        sourceUrl: "https://example.test/skills-desktop-e2e.git",
      },
    ],
    secondaryWorkspace: secondWorkspace,
  };
}

function createStubNpxSource(): string {
  return `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");

const args = process.argv.slice(2);
const home = process.env.HOME || process.env.USERPROFILE;
const statePath = path.join(home, "inventory.json");
const modePath = path.join(home, "process-mode");
const logPath = path.join(home, "invocations.log");
const mode = fs.readFileSync(modePath, "utf8").trim();

fs.appendFileSync(logPath, JSON.stringify(args) + "\\n");

function canonicalDir(target) {
  try {
    return fs.realpathSync(target);
  } catch {
    return path.resolve(target);
  }
}

function isSecondaryWorkspace(state) {
  if (!state.secondaryWorkspace) return false;
  return canonicalDir(process.cwd()) === canonicalDir(state.secondaryWorkspace);
}

if (args.at(-1) === "--version") {
  process.stdout.write(${JSON.stringify(CLI_VERSION)} + "\\n");
} else if (mode === "failure") {
  process.stderr.write("E2E_STUB_FAILURE");
  process.exitCode = 2;
} else if (args.includes("list") && args.includes("--global")) {
  const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
  process.stdout.write(mode === "empty" ? "[]" : JSON.stringify(state.global));
} else if (args.includes("list")) {
  const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
  const entries = isSecondaryWorkspace(state)
    ? state.secondaryProject
    : state.project;
  process.stdout.write(mode === "empty" ? "[]" : JSON.stringify(entries));
} else if (args.includes("remove")) {
  const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
  const name = args[args.indexOf("remove") + 1];
  const bucket = args.includes("--global")
    ? "global"
    : isSecondaryWorkspace(state)
      ? "secondaryProject"
      : "project";
  state[bucket] = state[bucket].filter((entry) => entry.name !== name);
  fs.writeFileSync(statePath, JSON.stringify(state));
  process.stdout.write("");
} else if (args.includes("add")) {
  const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
  const addIndex = args.indexOf("add");
  const source = args[addIndex + 1] || "example/skills-desktop-e2e";
  const skillIndex = args.indexOf("--skill");
  const name = skillIndex >= 0 ? args[skillIndex + 1] : undefined;
  const isGlobal = args.includes("--global");
  const bucket = isGlobal
    ? "global"
    : isSecondaryWorkspace(state)
      ? "secondaryProject"
      : "project";
  if (name) {
    const baseDir = isGlobal ? home : process.cwd();
    const exists = state[bucket].some((entry) => entry.name === name);
    if (!exists) {
      state[bucket].push({
        agents: ["Codex"],
        name,
        path: path.join(baseDir, ".agents", "skills", name),
        scope: isGlobal ? "global" : "project",
        source,
        sourceType: "github",
        sourceUrl: "https://example.test/" + source + ".git",
      });
      fs.writeFileSync(statePath, JSON.stringify(state));
    }
  }
  process.stdout.write("");
} else if (args.includes("update")) {
  process.stdout.write("");
} else {
  process.exitCode = 2;
}
`;
}

export async function writeEnglishPreferences(
  userDataDir: string,
): Promise<void> {
  await mkdir(userDataDir, { recursive: true });
  await writeFile(
    join(userDataDir, "preferences.json"),
    JSON.stringify({
      kind: "preferences",
      preferences: { appearance: "system", localePreference: "en" },
      schemaVersion: 1,
    }),
  );
}

export async function seedIsolatedFixtureRoot(
  root: string,
  platform: NodeJS.Platform = process.platform,
): Promise<IsolatedDesktopFixture> {
  const home = join(root, "home");
  const workspace = join(root, "workspace");
  const secondWorkspace = join(root, "workspace-second");
  const config = join(root, "config");
  const cache = join(root, "cache");
  const temporary = join(root, "tmp");
  const bin = join(root, "bin");
  const inventoryPath = join(home, "inventory.json");
  const modePath = join(home, "process-mode");
  const invocationLog = join(home, "invocations.log");

  await Promise.all(
    [
      home,
      workspace,
      secondWorkspace,
      config,
      cache,
      temporary,
      bin,
      ...(platform === "win32"
        ? [join(config, "Roaming"), join(config, "Local")]
        : []),
    ].map((directory) => mkdir(directory, { recursive: true })),
  );

  const canonicalRoot = await realpath(root);
  const canonicalHome = await realpath(home);
  const canonicalWorkspace = await realpath(workspace);
  const canonicalSecondWorkspace = await realpath(secondWorkspace);

  await writeFile(
    inventoryPath,
    JSON.stringify(
      defaultInventoryState(
        canonicalWorkspace,
        canonicalSecondWorkspace,
        canonicalHome,
      ),
    ),
  );
  await writeFile(modePath, "success");
  await writeFile(invocationLog, "");

  // Keep generated stub CJS isolated from ancestor ESM package.json files.
  await writeFile(join(bin, "package.json"), '{"type":"commonjs"}\n');
  const npxProgram = join(bin, "e2e-npx.cjs");
  const npxScript = join(bin, platform === "win32" ? "npx.cmd" : "npx");
  const stubSource = createStubNpxSource();

  await writeFile(npxProgram, stubSource, { mode: 0o700 });
  if (platform === "win32") {
    const windowsNode = join(bin, "node.exe");
    const windowsNpxCli = join(bin, "node_modules", "npm", "bin", "npx-cli.js");
    const windowsNpm = join(bin, "npm.cmd");
    await mkdir(dirname(windowsNpxCli), { recursive: true });
    await copyFile(process.execPath, windowsNode);
    await writeFile(windowsNpxCli, stubSource);
    await writeFile(
      npxScript,
      `@echo off\r\n"%~dp0node.exe" "%~dp0node_modules\\npm\\bin\\npx-cli.js" %*\r\n`,
    );
    await writeFile(
      windowsNpm,
      `@echo off\r\n"%~dp0node.exe" "%~dp0node_modules\\npm\\bin\\npx-cli.js" %*\r\n`,
    );
  } else {
    const quotedNode = JSON.stringify(process.execPath);
    const quotedProgram = JSON.stringify(npxProgram);
    await writeFile(
      npxScript,
      `#!/bin/sh\nexec ${quotedNode} ${quotedProgram} "$@"\n`,
      { mode: 0o700 },
    );
  }
  await chmod(npxProgram, 0o700).catch(() => undefined);
  await chmod(npxScript, 0o700).catch(() => undefined);

  const env = buildIsolatedSandboxEnv(
    canonicalRoot,
    process.env.PATH ?? "",
    platform,
  );
  let cleaned = false;

  return {
    bin,
    cache,
    config,
    env,
    home: canonicalHome,
    invocationLog,
    inventoryPath,
    root: canonicalRoot,
    secondWorkspace: canonicalSecondWorkspace,
    temporary,
    workspace: canonicalWorkspace,
    async readInventory() {
      return JSON.parse(
        await readFile(inventoryPath, "utf8"),
      ) as StubInventoryState;
    },
    async readInvocations() {
      const content = await readFile(invocationLog, "utf8");
      if (content.trim() === "") return [];
      return content
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as string[]);
    },
    async setProcessMode(mode: StubProcessMode) {
      await writeFile(modePath, mode);
    },
    async cleanup() {
      if (cleaned) return;
      cleaned = true;
      await rm(root, { force: true, maxRetries: 5, recursive: true, retryDelay: 100 });
    },
  };
}

export async function createIsolatedDesktopFixture(
  platform: NodeJS.Platform = process.platform,
): Promise<IsolatedDesktopFixture> {
  const root = await mkdtemp(join(tmpdir(), "skills-desktop-e2e-"));
  try {
    return await seedIsolatedFixtureRoot(root, platform);
  } catch (error) {
    await rm(root, { force: true, recursive: true }).catch(() => undefined);
    throw error;
  }
}

export function isDesktopBuilt(projectRoot: string): boolean {
  return REQUIRED_DESKTOP_DIST_FILES.every((relativePath) =>
    existsSync(resolve(projectRoot, relativePath)),
  );
}

export async function ensureDesktopBuilt(
  projectRoot: string,
  signal?: AbortSignal,
): Promise<void> {
  if (isEnvFlagEnabled(process.env.E2E_SKIP_BUILD)) return;
  if (isDesktopBuilt(projectRoot)) return;

  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  await new Promise<void>((resolveBuild, rejectBuild) => {
    const child = spawn(npmCommand, ["run", "build"], {
      cwd: projectRoot,
      env: process.env,
      signal,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let outputTail = "";
    const capture = (chunk: Buffer) => {
      outputTail = (outputTail + chunk.toString("utf8")).slice(-4000);
    };
    child.stdout?.on("data", capture);
    child.stderr?.on("data", capture);
    child.once("error", rejectBuild);
    child.once("close", (code, killSignal) => {
      if (code === 0) {
        resolveBuild();
        return;
      }
      rejectBuild(
        new Error(
          `npm run build failed (${killSignal ?? `exit code ${String(code)}`}):\n${outputTail}`,
        ),
      );
    });
  });
}
