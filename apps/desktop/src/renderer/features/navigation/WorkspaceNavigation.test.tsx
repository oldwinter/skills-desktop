// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  PublicInventoryState,
  WorkspaceSnapshot,
} from "../../../contracts/workspace.js";
import { LocaleProvider } from "../../i18n/LocaleProvider.js";
import { WorkspaceNavigation } from "./WorkspaceNavigation.js";

const target: WorkspaceSnapshot["target"] = {
  connectionReference: null,
  dialectId: "skills-1.5.23",
  executionBindingDigest: null,
  generation: 1,
  harnessIds: ["codex"],
  id: "00000000-0000-4000-8000-000000000001",
  kind: "local",
  label: "This device",
  registryDigest:
    "sha256:36d0c792e0480a13818d890e1dccc93e3b29a4ea44af78091e80db8a3e9181de",
  registryVersion: 1,
  workspace: "/work/skills-desktop",
  workspaceLabel: "skills-desktop",
};

const inventory: PublicInventoryState = {
  activeOperationId: null,
  cliVersion: "1.5.23",
  entries: [],
  freshness: "fresh",
  lastError: null,
  observedAt: "2026-08-21T10:00:00.000Z",
  persistenceWarning: null,
  phase: "ready",
};

function targetState(
  targetDefinition: WorkspaceSnapshot["target"],
  state: PublicInventoryState = inventory,
) {
  return {
    deletionBlocked: false,
    inventory: state,
    mutation: {
      activeOperationId: null,
      commandPlan: null,
      lastError: null,
      outcome: null,
      phase: "idle" as const,
      reconciliationDeadline: null,
    },
    target: targetDefinition,
  };
}

function renderNavigation(state: PublicInventoryState) {
  const onSelectTarget = vi.fn();
  const secondTarget = {
    ...target,
    id: "00000000-0000-4000-8000-000000000002",
    label: "Second device",
    workspaceLabel: "second",
  };
  return render(
    <LocaleProvider locale="en">
      <WorkspaceNavigation
        inventory={state}
        onSelectTarget={onSelectTarget}
        onViewChange={vi.fn()}
        target={target}
        targetStates={[
          targetState(target, state),
          targetState(secondTarget, state),
        ]}
        view="inventory"
      />
    </LocaleProvider>,
  );
}

afterEach(cleanup);

describe("WorkspaceNavigation rail (#179)", () => {
  it("keeps Target Definitions and the Target Session switcher under distinct labels", () => {
    renderNavigation(inventory);

    const primary = screen.getByRole("navigation", { name: "Primary" });
    expect(
      within(primary).getByRole("button", { name: "Targets" }),
    ).toBeInTheDocument();

    const session = screen.getByRole("region", { name: "Active Target" });
    expect(
      within(session).getByRole("heading", { level: 2 }),
    ).toHaveTextContent("Active Target");
    expect(
      within(session).getByRole("button", { name: /This device/ }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(session).getByRole("button", { name: /Second device/ }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(within(session).queryByText("Targets")).toBeNull();
  });

  it("moves between Target buttons with arrow and boundary keys", () => {
    const onSelectTarget = vi.fn();
    render(
      <LocaleProvider locale="en">
        <WorkspaceNavigation
          inventory={inventory}
          onSelectTarget={onSelectTarget}
          onViewChange={vi.fn()}
          target={target}
          targetStates={[
            targetState(target),
            targetState({
              ...target,
              id: "00000000-0000-4000-8000-000000000002",
              label: "Second device",
              workspaceLabel: "second",
            }),
          ]}
          view="inventory"
        />
      </LocaleProvider>,
    );

    const session = screen.getByRole("region", { name: "Active Target" });
    const buttons = within(session).getAllByRole("button");
    buttons[0]?.focus();
    fireEvent.keyDown(buttons[0]!, { key: "ArrowDown" });
    expect(buttons[1]).toHaveFocus();
    expect(onSelectTarget).toHaveBeenLastCalledWith(
      "00000000-0000-4000-8000-000000000002",
    );

    fireEvent.keyDown(buttons[1]!, { key: "Home" });
    expect(buttons[0]).toHaveFocus();
    expect(onSelectTarget).toHaveBeenLastCalledWith(target.id);

    fireEvent.keyDown(buttons[0]!, { key: "End" });
    expect(buttons[1]).toHaveFocus();
  });

  it("shows the observed CLI version and never a renderer-side pin", () => {
    const { unmount } = renderNavigation(inventory);
    expect(screen.getByText("skills 1.5.23")).toBeInTheDocument();
    unmount();

    renderNavigation({ ...inventory, cliVersion: null, freshness: "none" });
    expect(screen.getByText("skills version unobserved")).toBeInTheDocument();
    expect(screen.queryByText(/1\.5\.23/)).toBeNull();
  });
});
