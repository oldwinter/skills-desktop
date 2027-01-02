import { realpath } from "node:fs/promises";

import { test as base, type Electron } from "@e2e-dev/electron";

import {
  createIsolatedDesktopFixture,
  writeEnglishPreferences,
  type IsolatedDesktopFixture,
} from "./support/fixture.js";

export interface DesktopE2EFixture extends IsolatedDesktopFixture {
  readonly userDataDir: string;
  launch(): Promise<void>;
  readFatalErrors(): Promise<readonly string[]>;
}

async function installMainProcessErrorObserver(
  electron: Electron,
): Promise<void> {
  await electron.evaluate(({ app, webContents }) => {
    const ignoredDiagnostics = [
      "Electron sandboxed_renderer.bundle.js script failed to run",
      "TypeError: Cannot destructure property 'preloadScripts' of 'binding.startupData' as it is null.",
      "The Content Security Policy directive 'frame-ancestors' is ignored when delivered via a <meta> element.",
    ];

    const store = globalThis as { __e2eFatalErrors?: string[] };
    store.__e2eFatalErrors = [];

    const isIgnoredDiagnostic = (text: string) =>
      ignoredDiagnostics.some((pattern) => text.includes(pattern));

    const attached = new WeakSet<object>();
    const attach = (
      contents: ReturnType<typeof webContents.getAllWebContents>[number],
    ) => {
      if (attached.has(contents)) return;
      attached.add(contents);

      contents.on("render-process-gone", (_event, details) => {
        if (details.reason !== "clean-exit") {
          store.__e2eFatalErrors?.push(
            `render-process-gone: ${details.reason} (exit ${String(details.exitCode)})`,
          );
        }
      });

      contents.on("preload-error", (_event, preloadPath, error) => {
        store.__e2eFatalErrors?.push(
          `preload-error (${preloadPath}): ${error.message}`,
        );
      });

      // Single-argument listener matches Electron 45's WebContentsConsoleMessageEventParams API.
      contents.on("console-message", (details) => {
        if (
          details.level === "error" &&
          details.message !== "" &&
          !isIgnoredDiagnostic(details.message)
        ) {
          store.__e2eFatalErrors?.push(`console.error: ${details.message}`);
        }
      });
    };

    for (const contents of webContents.getAllWebContents()) {
      attach(contents);
    }
    app.on("web-contents-created", (_event, contents) => {
      attach(contents);
    });
  });
}

async function readMainProcessFatalErrors(
  electron: Electron,
): Promise<readonly string[]> {
  return await electron.evaluate(({ webContents }) => {
    const store = globalThis as { __e2eFatalErrors?: string[] };
    const recorded = [...(store.__e2eFatalErrors ?? [])];
    for (const contents of webContents.getAllWebContents()) {
      if (contents.isCrashed()) {
        recorded.push(`webContents crashed: ${contents.getURL()}`);
      }
    }
    return recorded;
  });
}

export const test = base.extend<{ desktop: DesktopE2EFixture }>({
  desktop: async ({ electron }, provide) => {
    const isolated = await createIsolatedDesktopFixture();
    await writeEnglishPreferences(electron.userDataDir);
    const canonicalUserDataDir = await realpath(electron.userDataDir);

    const desktop: DesktopE2EFixture = {
      ...isolated,
      userDataDir: canonicalUserDataDir,
      async launch() {
        await electron.launch({
          cwd: isolated.workspace,
          env: isolated.env,
        });
        await installMainProcessErrorObserver(electron);
      },
      async readFatalErrors() {
        return await readMainProcessFatalErrors(electron);
      },
    };

    try {
      await provide(desktop);
    } finally {
      await isolated.cleanup();
    }
  },
});

export { expect } from "e2e";
