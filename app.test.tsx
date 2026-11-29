// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import { loadPluginApp, renderSlot } from "@get-bb/plugin-sdk/testing/app";
import type { rpcContract } from "./server";

const app = await loadPluginApp(() => import("./app"));
const unmounts: Array<() => void> = [];
const emptyStatus = { sectionId: null, threads: [] };

afterEach(() => {
  while (unmounts.length) unmounts.pop()!();
});

test("creates a fresh Chief from the project-aware New Thread screen", async () => {
  expect(app.navPanels).toHaveLength(0);
  expect(app.homepageSections).toHaveLength(1);
  expect(app.homepageSections[0]).toMatchObject({ id: "start-chief", title: "Chief" });

  const rendered = renderSlot<{ projectId: string | null }, typeof rpcContract>(
    app.homepageSections[0]!,
    { projectId: "proj_2" },
    {
      rpc: {
        status: () => emptyStatus,
        start: () => ({ threadId: "thr_existing", created: false }),
        create: ({ projectId }) => ({ threadId: `thr_${projectId}_new`, created: true }),
      },
    },
  );
  unmounts.push(() => rendered.lifecycle.unmount());

  expect(rendered.container.firstElementChild?.className).toContain("rounded-lg border border-border bg-card");
  const startButton = rendered.getByRole("button", { name: "Start Chief" });
  expect(startButton.className).toContain("h-7");
  expect(startButton.className).toContain("border-input");
  expect(startButton.className).toContain("text-xs");
  expect(rendered.queryByText("Start a Chief")).toBeNull();

  fireEvent.click(startButton);

  await vi.waitFor(() =>
    expect(rendered.navigateCalls).toContainEqual({
      method: "toThread",
      threadId: "thr_proj_2_new",
    }),
  );
  expect(rendered.rpcCalls).toEqual([
    { method: "create", input: { projectId: "proj_2" } },
  ]);
});

test("marks Chief conversations with a header thread action", async () => {
  expect(app.threadHeaderActions).toHaveLength(0);
  expect(app.threadActions).toHaveLength(1);
  const registration = app.threadActions[0]!;
  expect(registration).toMatchObject({
    id: "chief-role",
    title: "Chief role",
    icon: "Crown",
    group: "chief",
    placement: "header",
  });
  expect(registration.useData).toEqual(expect.any(Function));

  const chief = {
    threadId: "thr_chief",
    role: "chief" as const,
    projectId: "proj_1",
    chiefThreadId: null,
    workerThreadId: null,
    title: "Chief · Asha",
    state: "idle" as const,
    status: "idle",
    result: null,
    blocker: null,
    recommendation: null,
    createdAt: 1,
    updatedAt: 1,
  };
  const worker = {
    ...chief,
    threadId: "thr_worker",
    role: "worker" as const,
    chiefThreadId: chief.threadId,
    title: "Worker",
  };
  const useData = registration.useData!;

  function ChiefIds({ threadIds }: { threadIds: readonly string[] }) {
    const data = useData({ threadIds });
    const ids = data instanceof Set ? [...data].sort().join(" ") : "";
    return <span data-testid="chief-ids">{ids}</span>;
  }

  const rendered = renderSlot<{ threadIds: readonly string[] }, typeof rpcContract>(
    { component: ChiefIds },
    { threadIds: [chief.threadId, worker.threadId] },
    {
      rpc: {
        status: () => ({ sectionId: "sec_chief", threads: [chief, worker] }),
        start: () => ({ threadId: chief.threadId, created: false }),
        create: () => ({ threadId: "thr_new", created: true }),
      },
    },
  );
  unmounts.push(() => rendered.lifecycle.unmount());

  await vi.waitFor(() => expect(rendered.getByTestId("chief-ids").textContent).toBe(chief.threadId));
  expect(rendered.rpcCalls).toEqual([{ method: "status", input: null }]);

  const chiefIds = new Set([chief.threadId]);
  const target = (id: string) => ({
    id,
    projectId: chief.projectId,
    parentThreadId: null,
    parentNotifications: "auto" as const,
    archivedAt: null,
    pinnedAt: null,
    sectionId: "sec_chief",
    isUnread: false,
    status: "idle" as const,
    environment: null,
  });
  const input = (id: string) => ({
    thread: target(id),
    data: chiefIds,
    sdk: undefined as never,
    navigate: undefined as never,
    experimental_panel: undefined as never,
  });
  const mark = registration.item(input(chief.threadId));
  expect(mark).toMatchObject({ label: "Chief", icon: "Crown" });
  expect(mark?.label).toBe("Chief");
  expect(mark?.detail).toBeUndefined();
  expect(registration.item(input(worker.threadId))).toBeNull();

  await mark?.run({ requestRename: () => undefined });
  expect(rendered.rpcCalls).toEqual([{ method: "status", input: null }]);
  expect(rendered.navigateCalls).toEqual([]);
});
