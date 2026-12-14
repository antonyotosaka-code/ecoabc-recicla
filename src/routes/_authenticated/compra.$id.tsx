import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Copy, Loader2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { toast } from "sonner";

import { Field } from "@/components/account-fields";
import { StatusBadge } from "@/components/purchase-row";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, money, paymentMethodLabel, quantityLabel, unitLabel } from "@/lib/format";
import { accountQuery, purchaseQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/compra/$id")({
  head: () => pageHead("Detalle de la compra", "Código QR, estado y datos del pago de la compra."),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(purchaseQuery(params.id)),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: PurchaseDetail,
});

function PurchaseDetail() {
  const { id } = Route.useParams();
  const queryClient = useQueryClient();
  const { data: account } = useSuspenseQuery(accountQuery());
  const { data: purchase } = useSuspenseQuery({
    ...purchaseQuery(id),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "pending" || status === "claimed" ? 3000 : false;
    },
  });
  const [reference, setReference] = useState("");
  const business = account.role === "business";
  const role = business ? "business" : "user";

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["purchases"] });

  const pay = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("mark_purchase_paid", {
        _id: id,
        _reference: reference,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Pago registrado");
    },
    onError: (e) => toast.error(e.message),
  });

  const cancel = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("cancel_purchase", { _id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Compra cancelada");
    },
    onError: (e) => toast.error(e.message),
  });

  const qrValue = `${window.location.origin}/escanear?codigo=${purchase.code}`;
  const method = paymentMethodLabel(purchase.payment_method);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{formatDate(purchase.created_at)}</p>
          <h1 className="truncate text-3xl font-extrabold">
            {business ? "Compra" : purchase.business_name}
          </h1>
        </div>
        <StatusBadge status={purchase.status} role={role} />
      </div>

      <section className="rounded-3xl bg-primary-deep p-5 text-primary-foreground shadow-soft">
        <p className="text-sm text-primary-foreground/70">
          {business ? "Monto a pagar" : "Monto a cobrar"}
        </p>
        <p className="font-display text-5xl font-extrabold">{money(purchase.amount)}</p>
        <p className="mt-1 text-sm text-primary-foreground/80">
          {quantityLabel(purchase.pricing_mode, purchase.quantity)} × {money(purchase.unit_price)}{" "}
          por {unitLabel(purchase.pricing_mode)}
        </p>
      </section>

      {business && purchase.status === "pending" && (
        <section className="rounded-3xl border bg-card p-6 text-center">
          <h2 className="text-xl font-bold">Muestra este código al usuario</h2>
          <div className="mx-auto mt-4 w-fit rounded-2xl bg-[#ffffff] p-4">
            <QRCodeSVG value={qrValue} size={220} level="M" />
          </div>
          <p className="mt-4 text-xs uppercase tracking-widest text-muted-foreground">Código</p>
          <p
            data-testid="purchase-code"
            className="font-display text-3xl font-extrabold tracking-[0.2em]"
          >
            {purchase.code}
          </p>
          <p className="mt-3 inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Esperando que el usuario lo escanee
          </p>
          <Button
            variant="outline"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate()}
            className="mt-5 w-full rounded-full"
          >
            Cancelar compra
          </Button>
        </section>
      )}

      {purchase.status === "claimed" && (
        <section className="space-y-4 rounded-3xl border bg-card p-5">
          <h2 className="text-xl font-bold">
            {business ? `Paga a ${purchase.seller_name ?? "el usuario"}` : "Tu pago está en camino"}
          </h2>
          {!business && (
            <p className="text-sm text-muted-foreground">
              {purchase.business_name} te pagará por {method}. Aquí verás cuando lo marque como
              pagado.
            </p>
          )}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-secondary p-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-secondary-foreground/70">
                {method}
              </p>
              <p className="truncate font-display text-2xl font-bold">{purchase.payment_account}</p>
            </div>
            {business && (
              <Button
                variant="outline"
                size="icon"
                aria-label="Copiar número"
                className="rounded-full"
                onClick={() => {
                  void navigator.clipboard.writeText(purchase.payment_account ?? "");
                  toast.success("Copiado");
                }}
              >
                <Copy />
              </Button>
            )}
          </div>
          {business && (
            <>
              <Field label="Número de operación (opcional)" id="reference">
                <Input
                  id="reference"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </Field>
              <Button
                disabled={pay.isPending}
                onClick={() => pay.mutate()}
                className="h-12 w-full rounded-full text-base font-bold"
              >
                Marcar como pagado
              </Button>
            </>
          )}
        </section>
      )}

      {purchase.status === "paid" && (
        <section className="rounded-3xl border bg-card p-5">
          <p className="flex items-center gap-2 text-lg font-bold text-primary">
            <CheckCircle2 className="size-6" /> Pago registrado
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            <Row
              label={business ? "Pagado a" : "Pagado por"}
              value={business ? (purchase.seller_name ?? "Usuario") : purchase.business_name}
            />
            <Row label="Medio de pago" value={`${method} · ${purchase.payment_account ?? ""}`} />
            {purchase.payment_reference && (
              <Row label="N.º de operación" value={purchase.payment_reference} />
            )}
            {purchase.paid_at && <Row label="Fecha de pago" value={formatDate(purchase.paid_at)} />}
          </dl>
        </section>
      )}

      {purchase.status === "cancelled" && (
        <section className="rounded-3xl border bg-card p-5 text-sm text-muted-foreground">
          Esta compra fue cancelada y su código ya no se puede usar.
        </section>
      )}

      <Button asChild variant="ghost" className="w-full rounded-full">
        <Link to="/historial">Ver historial</Link>
      </Button>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate font-semibold">{value}</dd>
    </div>
  );
}
