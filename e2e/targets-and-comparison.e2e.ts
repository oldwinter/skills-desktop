import { expect, test } from "./fixtures.js";
import { E2E_ALPHA_SKILL, E2E_PROJECT_SKILL } from "./support/fixture.js";

test.describe(
  "targets, comparison, and collections",
  { tags: ["core", "targets", "comparison", "collections"] },
  () => {
    const secondaryTargetLabel = "E2E Secondary";

    test.beforeEach(async ({ desktop, screen }) => {
      await desktop.launch();
      await screen.getByRole("button", E2E_PROJECT_SKILL).waitFor();
    });

    test("creates a second Local Target inside the isolated fixture workspace", async ({
      desktop,
      screen,
    }) => {
      const primaryNav = screen.getByRole("navigation", "Primary");
      const editor = screen.getByRole(
        "complementary",
        "Target Definition editor",
      );

      await primaryNav.getByRole("button", "Targets").tap();
      await screen.getByRole("heading", "Targets", { level: 1 }).waitFor();
      await screen.getByRole("button", "New Target").tap();
      await editor.getByLabel("Display label").fill(secondaryTargetLabel);
      await editor
        .getByLabel("Canonical workspace")
        .fill(desktop.secondWorkspace);
      await editor.getByRole("button", "Save Target").tap();

      await expect(screen.getByText("Target created")).toBeVisible();
      await expect(
        editor.getByRole("heading", secondaryTargetLabel, { level: 2 }),
      ).toBeVisible();
      await expect(
        screen.getByRole("button", `Edit ${secondaryTargetLabel}`),
      ).toBeVisible();
    });

    test("compares two Local Targets and filters aligned skills", async ({
      desktop,
      screen,
    }) => {
      const primaryNav = screen.getByRole("navigation", "Primary");
      const editor = screen.getByRole(
        "complementary",
        "Target Definition editor",
      );

      await primaryNav.getByRole("button", "Targets").tap();
      await screen.getByRole("heading", "Targets", { level: 1 }).waitFor();
      await screen.getByRole("button", "New Target").tap();
      await editor.getByLabel("Display label").fill(secondaryTargetLabel);
      await editor
        .getByLabel("Canonical workspace")
        .fill(desktop.secondWorkspace);
      await editor.getByRole("button", "Save Target").tap();
      await screen.getByText("Target created").waitFor();

      await screen
        .getByRole("button", `Refresh ${secondaryTargetLabel}`)
        .tap();
      await screen.getByRole("banner").getByText("Fresh evidence").waitFor();
      await primaryNav.getByRole("button", "Comparison").tap();
      await screen.getByRole("heading", "Comparison", { level: 1 }).waitFor();

      await screen.getByRole("button", "Compare").tap();
      await screen.getByRole("table").waitFor();
      await screen.getByLabel("Differences only").check();
      await screen.getByLabel("Search comparison skills").fill("e2e-alpha");

      await expect(
        screen
          .getByRole("row")
          .filter({ hasText: E2E_ALPHA_SKILL })
          .getByText("Missing"),
      ).toBeVisible();
      await expect(
        screen.getByRole("row").filter({ hasText: E2E_PROJECT_SKILL }),
      ).toHaveCount(0);
    });

    test("prepares an Official Collection plan for Skills Desktop Starter", async ({
      screen,
    }) => {
      const primaryNav = screen.getByRole("navigation", "Primary");

      await primaryNav.getByRole("button", "Collections").tap();
      await screen
        .getByRole("heading", "Official Collections", { level: 1 })
        .waitFor();
      await screen.getByRole("checkbox", "Select find-skills").check();
      await screen.getByRole("button", "Prepare plan").tap();

      await expect(
        screen.getByRole("heading", "Collection Plan"),
      ).toBeVisible();
      await expect(
        screen.getByRole("button", "Open Trusted Review"),
      ).toBeEnabled();
    });
  },
);
