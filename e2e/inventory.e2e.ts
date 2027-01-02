import { expect, test } from "./fixtures.js";
import {
  E2E_ALPHA_SKILL,
  E2E_ALPHA_SOURCE,
  E2E_GLOBAL_SKILL,
  E2E_PROJECT_SKILL,
} from "./support/fixture.js";

test.describe("inventory interactions", { tags: ["smoke", "inventory"] }, () => {
  test.beforeEach(async ({ desktop, screen }) => {
    await desktop.launch();
    await screen.getByRole("button", E2E_PROJECT_SKILL).waitFor();
  });

  test("filters fixture skills by search query", async ({ screen }) => {
    await screen.getByLabel("Search inventory").fill("e2e-alpha");

    await expect(screen.getByRole("button", E2E_ALPHA_SKILL)).toBeVisible();
    await expect(screen.getByRole("button", E2E_PROJECT_SKILL)).toHaveCount(0);
    await expect(screen.getByRole("button", E2E_GLOBAL_SKILL)).toHaveCount(0);
    await expect(screen.getByText("1 matching skill")).toBeVisible();
  });

  test("clears an active search query back to all fixture skills", async ({
    screen,
  }) => {
    await screen.getByLabel("Search inventory").fill("e2e-alpha");
    await screen.getByText("1 matching skill").waitFor();

    await screen.getByRole("button", "Clear inventory search").tap();

    await expect(screen.getByRole("button", E2E_PROJECT_SKILL)).toBeVisible();
    await expect(screen.getByRole("button", E2E_ALPHA_SKILL)).toBeVisible();
    await expect(screen.getByRole("button", E2E_GLOBAL_SKILL)).toBeVisible();
    await expect(
      screen.getByText("3 skills across project and global scopes"),
    ).toBeVisible();
  });

  test("filters fixture skills by global scope", async ({ screen }) => {
    const scopeGroup = screen.getByRole("group", "Inventory scope");

    await scopeGroup.getByRole("button", "Global scope").tap();

    await expect(screen.getByRole("button", E2E_GLOBAL_SKILL)).toBeVisible();
    await expect(screen.getByRole("button", E2E_PROJECT_SKILL)).toHaveCount(0);
    await expect(screen.getByRole("button", E2E_ALPHA_SKILL)).toHaveCount(0);
  });

  test("inspects evidence for a selected non-first project skill", async ({
    screen,
  }) => {
    const inspector = screen.getByRole(
      "complementary",
      "Selected skill evidence",
    );

    await screen.getByRole("button", E2E_ALPHA_SKILL).tap();

    await expect(
      inspector.getByRole("heading", E2E_ALPHA_SKILL, { level: 2 }),
    ).toBeVisible();
    await expect(inspector.getByText(E2E_ALPHA_SOURCE)).toBeVisible();
  });

  test("rejects a prepared removal in Trusted Review without mutating the fixture", async ({
    desktop,
    electron,
    screen,
  }) => {
    await screen.getByRole("button", E2E_ALPHA_SKILL).tap();
    await screen.getByRole("button", "Prepare removal").tap();
    const openReviewButton = screen.getByRole("button", "Open Trusted Review");
    await openReviewButton.waitFor();

    const reviewWindow = await electron.waitForWindow(() =>
      openReviewButton.tap(),
    );
    await screen.getByRole("heading", "Review removal", { level: 1 }).waitFor();
    await screen.getByRole("button", "Reject").tap();
    await screen.getByRole("heading", "Inventory", { level: 1 }).waitFor();

    const inventory = await desktop.readInventory();
    const invocations = await desktop.readInvocations();

    await expect.poll(() => reviewWindow.isClosed()).toBe(true);
    await expect(screen.getByRole("button", E2E_ALPHA_SKILL)).toBeVisible();
    await expect(screen.getByRole("button", E2E_PROJECT_SKILL)).toBeVisible();
    expect(
      inventory.project.some((entry) => entry.name === E2E_ALPHA_SKILL),
    ).toBe(true);
    expect(invocations.some((argv) => argv.includes("remove"))).toBe(false);
  });

  test("approves removal of the second project skill in Trusted Review and updates the CLI boundary", async ({
    desktop,
    electron,
    screen,
  }) => {
    await screen.getByRole("button", E2E_ALPHA_SKILL).tap();
    await screen.getByRole("button", "Prepare removal").tap();
    const openReviewButton = screen.getByRole("button", "Open Trusted Review");
    await openReviewButton.waitFor();

    const reviewWindow = await electron.waitForWindow(() =>
      openReviewButton.tap(),
    );
    await screen.getByRole("heading", "Review removal", { level: 1 }).waitFor();
    await screen.getByRole("button", "Approve mutation").tap();
    await screen.getByRole("button", "Close review").waitFor();
    await reviewWindow.close();
    await screen.getByRole("button", E2E_ALPHA_SKILL).waitFor({
      state: "hidden",
    });

    const inventory = await desktop.readInventory();
    const invocations = await desktop.readInvocations();
    const fatalErrors = await desktop.readFatalErrors();

    await expect(screen.getByRole("button", E2E_ALPHA_SKILL)).toHaveCount(0);
    await expect(screen.getByRole("button", E2E_PROJECT_SKILL)).toBeVisible();
    await expect(screen.getByRole("button", E2E_GLOBAL_SKILL)).toBeVisible();
    expect(
      inventory.project.some((entry) => entry.name === E2E_ALPHA_SKILL),
    ).toBe(false);
    expect(
      inventory.project.some((entry) => entry.name === E2E_PROJECT_SKILL),
    ).toBe(true);
    expect(
      invocations.some(
        (argv) => argv.includes("remove") && argv.includes(E2E_ALPHA_SKILL),
      ),
    ).toBe(true);
    expect(fatalErrors).toEqual([]);
  });
});
