import { expect, test } from "./fixtures.js";
import {
  CLI_VERSION,
  E2E_ALPHA_SKILL,
  E2E_GLOBAL_SKILL,
  E2E_PROJECT_SKILL,
} from "./support/fixture.js";

test.describe("desktop smoke", { tags: ["smoke"] }, () => {
  test.beforeEach(async ({ desktop }) => {
    await desktop.launch();
  });

  test("launches the workspace window in an isolated fixture with zero fatal errors", async ({
    desktop,
    electron,
    screen,
  }) => {
    await screen.getByRole("button", E2E_PROJECT_SKILL).waitFor();

    const runtimePaths = await electron.evaluate(({ app }) => ({
      envHome: process.env.HOME ?? "",
      envWorkspace: process.env.SKILLS_DESKTOP_WORKSPACE ?? "",
      isReady: app.isReady(),
      userData: app.getPath("userData"),
    }));
    const invocations = await desktop.readInvocations();
    const fatalErrors = await desktop.readFatalErrors();

    await expect(electron).toHaveURL("skills-desktop://workspace/index.html");
    await expect(electron).toHaveTitle("Skills Desktop");
    await expect(
      screen.getByRole("heading", "Inventory", { level: 1 }),
    ).toBeVisible();
    await expect(screen.getByText(`skills ${CLI_VERSION}`)).toBeVisible();
    await expect(screen.getByRole("button", E2E_PROJECT_SKILL)).toBeVisible();
    await expect(screen.getByRole("button", E2E_ALPHA_SKILL)).toBeVisible();
    await expect(screen.getByRole("button", E2E_GLOBAL_SKILL)).toBeVisible();
    expect(runtimePaths.isReady).toBe(true);
    expect(runtimePaths.userData).toBe(desktop.userDataDir);
    expect(runtimePaths.envHome).toBe(desktop.home);
    expect(runtimePaths.envWorkspace).toBe(desktop.workspace);
    expect(
      invocations.some(
        (argv) =>
          argv.includes(`skills@${CLI_VERSION}`) &&
          argv.includes("list") &&
          argv.includes("--json"),
      ),
    ).toBe(true);
    expect(fatalErrors).toEqual([]);
  });

  test("navigates across core Local-only workspace views", async ({
    desktop,
    screen,
  }) => {
    const primaryNav = screen.getByRole("navigation", "Primary");
    await screen.getByRole("button", E2E_PROJECT_SKILL).waitFor();

    await primaryNav.getByRole("button", "Targets").tap();
    await screen.getByRole("heading", "Targets", { level: 1 }).waitFor();
    await screen.getByText("V1 is Local-only", { exact: false }).waitFor();

    await primaryNav.getByRole("button", "Comparison").tap();
    await screen.getByRole("heading", "Comparison", { level: 1 }).waitFor();
    await screen.getByText("Needs a second Local Target").waitFor();

    await primaryNav.getByRole("button", "Collections").tap();
    await screen
      .getByRole("heading", "Official Collections", { level: 1 })
      .waitFor();
    await screen.getByText("Skills Desktop Starter").waitFor();

    await primaryNav.getByRole("button", "Recovery").tap();
    await screen.getByRole("heading", "Recovery", { level: 1 }).waitFor();
    await screen.getByRole("heading", "No recovery work", { level: 2 }).waitFor();

    await primaryNav.getByRole("button", "About").tap();
    await screen.getByRole("heading", "About", { level: 1 }).waitFor();
    await screen
      .getByRole("heading", /^(Manual upgrade|Checks unavailable)$/, {
        level: 2,
      })
      .waitFor();

    await primaryNav.getByRole("button", "Inventory").tap();
    await screen.getByRole("heading", "Inventory", { level: 1 }).waitFor();
    const fatalErrors = await desktop.readFatalErrors();

    await expect(
      screen.getByRole("heading", "Inventory", { level: 1 }),
    ).toBeVisible();
    await expect(screen.getByRole("button", E2E_PROJECT_SKILL)).toBeVisible();
    expect(fatalErrors).toEqual([]);
  });

  test("restarts cleanly while preserving the isolated user-data directory", async ({
    app,
    desktop,
    electron,
    screen,
  }) => {
    await screen.getByRole("button", E2E_PROJECT_SKILL).waitFor();

    await app.restart();
    await screen.getByRole("button", E2E_PROJECT_SKILL).waitFor();

    const userDataAfterRestart = await electron.evaluate(({ app: main }) =>
      main.getPath("userData"),
    );

    await expect(electron).toHaveURL("skills-desktop://workspace/index.html");
    await expect(
      screen.getByRole("heading", "Inventory", { level: 1 }),
    ).toBeVisible();
    await expect(screen.getByRole("button", E2E_PROJECT_SKILL)).toBeVisible();
    expect(userDataAfterRestart).toBe(desktop.userDataDir);
  });
});
