import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { EmptyState, PurchaseRow } from "@/components/purchase-row";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { money, statusLabel, type PurchaseStatus } from "@/lib/format";
import { accountQuery, purchasesQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

const statuses: PurchaseStatus[] = ["claimed", "paid", "pending", "cancelled"];

export const Route = createFileRoute("/_authenticated/historial")({
  validateSearch: (s: Record<string, unknown>): { estado?: PurchaseStatus } => {
    const found = statuses.find((x) => x === s["estado"]);
    return found ? { estado: found } : {};
  },
  head: () => pageHead("Historial", "Todas tus compras, ventas y pagos de botellas PET."),
  loader: ({ context }) => context.queryClient.ensureQueryData(purchasesQuery()),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: HistoryPage,
});

function HistoryPage() {
  const { estado } = Route.useSearch();
  const { data: account } = useSuspenseQuery(accountQuery());
  const { data: purchases } = useSuspenseQuery(purchasesQuery());
  const role = account.role === "business" ? "business" : "user";
  const filters =
    role === "business" ? statuses : statuses.filter((s) => s !== "pending" && s !== "cancelled");
  const list = estado ? purchases.filter((p) => p.status === estado) : purchases;
  const total = list
    .filter((p) => p.status === "paid" || p.status === "claimed")
    .reduce((t, p) => t + p.amount, 0);

  const chip = (active: boolean) =>
    cn(
      "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "bg-card text-muted-foreground",
    );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">Historial</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {list.length} {list.length === 1 ? "movimiento" : "movimientos"} · {money(total)}
        </p>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Link to="/historial" className={chip(!estado)}>
          Todos
        </Link>
        {filters.map((s) => (
          <Link key={s} to="/historial" search={{ estado: s }} className={chip(estado === s)}>
            {statusLabel(s, role)}
          </Link>
        ))}
      </div>

      <div className="space-y-3">
        {list.length === 0 ? (
          <EmptyState title="Nada por aquí" text="Tus movimientos aparecerán en esta lista." />
        ) : (
          list.map((p) => <PurchaseRow key={p.id} purchase={p} role={role} />)
        )}
      </div>
    </div>
  );
}
