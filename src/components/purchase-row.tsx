import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import {
  formatDate,
  money,
  quantityLabel,
  statusLabel,
  type AccountRole,
  type PurchaseStatus,
} from "@/lib/format";
import type { Purchase } from "@/lib/queries";
import { cn } from "@/lib/utils";

const tone: Record<PurchaseStatus, string> = {
  pending: "bg-muted text-muted-foreground",
  claimed: "bg-accent text-accent-foreground",
  paid: "bg-primary/10 text-primary",
  cancelled: "bg-destructive/10 text-destructive",
};

export function StatusBadge({ status, role }: { status: PurchaseStatus; role: AccountRole }) {
  return (
    <span
      className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", tone[status])}
    >
      {statusLabel(status, role)}
    </span>
  );
}

export function PurchaseRow({ purchase, role }: { purchase: Purchase; role: AccountRole }) {
  const title =
    role === "business"
      ? (purchase.seller_name ?? `Código ${purchase.code}`)
      : purchase.business_name;
  return (
    <Link
      to="/compra/$id"
      params={{ id: purchase.id }}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card p-4 transition-colors hover:bg-secondary/50"
    >
      <div className="min-w-0">
        <p className="truncate font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">
          {quantityLabel(purchase.pricing_mode, purchase.quantity)} ·{" "}
          {formatDate(purchase.created_at)}
        </p>
        <div className="mt-1.5">
          <StatusBadge status={purchase.status} role={role} />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <span className="font-display text-lg font-bold">{money(purchase.amount)}</span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </div>
    </Link>
  );
}

export function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-dashed bg-card/60 p-6 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
