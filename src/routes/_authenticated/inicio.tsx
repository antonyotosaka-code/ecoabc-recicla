import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, PlusCircle, QrCode, Truck } from "lucide-react";

import { EmptyState, PurchaseRow } from "@/components/purchase-row";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { money } from "@/lib/format";
import { accountQuery, purchasesQuery, type Purchase } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/inicio")({
  head: () => pageHead("Inicio", "Resumen de tus ventas y compras de botellas PET."),
  loader: ({ context }) => context.queryClient.ensureQueryData(purchasesQuery()),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Home,
});

function sum(list: Purchase[], pick: (p: Purchase) => number) {
  return list.reduce((total, p) => total + pick(p), 0);
}

function Home() {
  const { data: account } = useSuspenseQuery(accountQuery());
  const { data: purchases } = useSuspenseQuery(purchasesQuery());
  const business = account.role === "business";
  const role = business ? "business" : "user";

  const paid = purchases.filter((p) => p.status === "paid");
  const claimed = purchases.filter((p) => p.status === "claimed");
  const pending = purchases.filter((p) => p.status === "pending");
  const done = [...paid, ...claimed];
  const kilos = sum(
    done.filter((p) => p.pricing_mode === "kg"),
    (p) => p.quantity,
  );
  const bottles = sum(
    done.filter((p) => p.pricing_mode === "bottle"),
    (p) => p.quantity,
  );
  const name = business ? account.business?.name : account.profile?.full_name.split(" ")[0];

  const highlighted = business ? [...claimed, ...pending] : claimed;
  const recent = purchases.filter((p) => !highlighted.includes(p)).slice(0, 4);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Hola{name ? `, ${name}` : ""}</p>
        <h1 className="text-3xl font-extrabold">
          {business ? "Tu centro de acopio" : "Tus botellas, tu dinero"}
        </h1>
      </div>

      <section className="rounded-3xl bg-primary-deep p-5 text-primary-foreground shadow-soft">
        <p className="text-sm text-primary-foreground/70">
          {business ? "Total pagado" : "Total cobrado"}
        </p>
        <p className="font-display text-5xl font-extrabold">{money(sum(paid, (p) => p.amount))}</p>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Stat
            label={business ? "Por pagar" : "Por cobrar"}
            value={money(sum(claimed, (p) => p.amount))}
          />
          <Stat label="Kilos" value={`${Number(kilos.toFixed(2))} kg`} />
          <Stat label="Botellas" value={String(bottles)} />
        </dl>
      </section>

      {account.collector && (
        <Cta
          to="/recojos"
          icon={Truck}
          title="Recojos a domicilio"
          text={account.admin ? "Organiza la ruta del sábado" : "Tus recojos asignados para este sábado"}
        />
      )}

      {business ? (
        <Cta
          to="/nueva-compra"
          icon={PlusCircle}
          title="Nueva compra"
          text="Genera un código QR para pagar al usuario"
        />
      ) : (
        <Cta
          to="/escanear"
          icon={QrCode}
          title="Escanear QR"
          text="Cobra las botellas que acabas de entregar"
        />
      )}

      {!business && (
        <Cta
          to="/recojo"
          icon={Truck}
          title="Recojo a domicilio"
          text="Pasamos por tus botellas cada sábado"
        />
      )}

      {highlighted.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">{business ? "Pendientes" : "Por cobrar"}</h2>
          {highlighted.map((p) => (
            <PurchaseRow key={p.id} purchase={p} role={role} />
          ))}
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Últimos movimientos</h2>
          <Link to="/historial" className="text-sm font-semibold text-primary">
            Ver todo
          </Link>
        </div>
        {recent.length === 0 && highlighted.length === 0 ? (
          <EmptyState
            title="Aún no hay movimientos"
            text={
              business
                ? "Crea tu primera compra para empezar."
                : "Lleva tus botellas a un centro de acopio y escanea su QR."
            }
          />
        ) : (
          recent.map((p) => <PurchaseRow key={p.id} purchase={p} role={role} />)
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-primary-foreground/10 px-2 py-2.5">
      <dt className="text-[11px] text-primary-foreground/70">{label}</dt>
      <dd className="truncate text-sm font-bold">{value}</dd>
    </div>
  );
}

function Cta({
  to,
  icon: Icon,
  title,
  text,
}: {
  to: "/nueva-compra" | "/escanear" | "/recojo" | "/recojos";
  icon: typeof QrCode;
  title: string;
  text: string;
}) {
  return (
    <Link
      to={to}
      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl bg-accent p-5 text-accent-foreground"
    >
      <span className="grid size-12 place-items-center rounded-2xl bg-accent-foreground/10">
        <Icon className="size-6" />
      </span>
      <span className="min-w-0">
        <span className="block font-display text-xl font-extrabold">{title}</span>
        <span className="block text-sm">{text}</span>
      </span>
      <ArrowRight className="size-5" />
    </Link>
  );
}
