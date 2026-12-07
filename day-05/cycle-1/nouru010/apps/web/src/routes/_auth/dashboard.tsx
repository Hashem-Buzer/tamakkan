import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useTRPC } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/dashboard")({
  component: RouteComponent,
});

function RouteComponent() {
  const { session } = Route.useRouteContext();

  const trpc = useTRPC();
  const privateData = useQuery(trpc.privateData.queryOptions());

  return (
    <main className="mx-auto w-full max-w-page px-4 py-14">
      <h1 className="mb-2 text-3xl font-bold">Dashboard</h1>
      <p className="mb-7 text-lg text-muted-foreground">Welcome {session.data?.user.name}</p>
      <div className="rounded-xl border bg-card p-6 text-card-foreground">
        <h2 className="mb-3 font-sans text-xs font-semibold tracking-widest text-muted-foreground uppercase">
          API
        </h2>
        <p>{privateData.data?.message ?? "Loading…"}</p>
      </div>
    </main>
  );
}
