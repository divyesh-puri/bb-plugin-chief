import { useCallback, useEffect, useState } from "react";
import {
  definePluginApp,
  useBbNavigate,
  useRpc,
} from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "./server";

function StartChief({ projectId }: { projectId: string | null }) {
  const navigate = useBbNavigate();
  const rpc = useRpc<typeof rpcContract>();
  const [isLaunching, setIsLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const launch = useCallback(async () => {
    if (!projectId || isLaunching) return;
    setError(null);
    setIsLaunching(true);
    try {
      const result = await rpc.call("create", { projectId });
      navigate.toThread(result.threadId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setIsLaunching(false);
    }
  }, [isLaunching, navigate, projectId, rpc]);

  return (
    <div className="rounded-lg border border-border bg-card text-card-foreground">
      <div className="flex items-center gap-3 px-6 py-3 text-sm text-muted-foreground">
        <div className="min-w-0 flex-1 space-y-1">
          {error ? (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          ) : (
            <p>Create an independent supervisor for this project. You can start more than one.</p>
          )}
        </div>
        <button
          type="button"
          disabled={!projectId || isLaunching}
          onClick={() => void launch()}
          className="inline-flex h-7 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-input bg-transparent px-3 text-xs font-medium text-foreground transition-colors hover:bg-state-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
        >
          {isLaunching ? "Starting…" : "Start Chief"}
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3">
            <path
              d="m9 18 6-6-6-6"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

function useChiefThreadIds({ threadIds }: { threadIds: readonly string[] }) {
  const rpc = useRpc<typeof rpcContract>();
  const [chiefIds, setChiefIds] = useState<ReadonlySet<string>>(() => new Set());
  const visibleIds = threadIds.join("\n");

  useEffect(() => {
    let current = true;
    void rpc.call("status", null).then((result) => {
      if (current) {
        setChiefIds(
          new Set(
            result.threads
              .filter((thread) => thread.role === "chief")
              .map((thread) => thread.threadId),
          ),
        );
      }
    }).catch(() => undefined);
    return () => {
      current = false;
    };
  }, [rpc, visibleIds]);

  return chiefIds;
}

export default definePluginApp((app) => {
  app.slots.homepageSection({
    id: "start-chief",
    title: "Chief",
    component: StartChief,
  });
  app.slots.experimental_threadAction({
    id: "chief-role",
    title: "Chief role",
    icon: "Crown",
    group: "chief",
    placement: "header",
    useData: useChiefThreadIds,
    item: ({ thread, data }) =>
      data.has(thread.id)
        ? { label: "Chief", icon: "Crown", run: () => undefined }
        : null,
  });
});
