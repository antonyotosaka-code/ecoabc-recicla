import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { MapPin, Phone } from "lucide-react";

import acopioImg from "@/assets/centro-acopio-abancay.jpg.asset.json";
import { EmptyState } from "@/components/purchase-row";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { money } from "@/lib/format";
import { businessesQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/centros")({
  head: () =>
    pageHead("Centros de acopio", "Negocios donde puedes vender tus botellas PET y cuánto pagan."),
  loader: ({ context }) => context.queryClient.ensureQueryData(businessesQuery()),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Centers,
});

function Centers() {
  const { data: businesses } = useSuspenseQuery(businessesQuery());
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">Centros de acopio</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Negocios de Abancay que compran tus botellas PET.
        </p>
      </div>
      <img
        src={acopioImg.url}
        alt="Centro de acopio pesando botellas PET"
        width={1200}
        height={900}
        className="aspect-video w-full rounded-3xl object-cover"
      />
      {businesses.length === 0 ? (
        <EmptyState
          title="Aún no hay centros registrados"
          text="Pronto verás aquí los negocios cercanos."
        />
      ) : (
        <ul className="space-y-3">
          {businesses.map((b) => (
            <li key={b.id} className="rounded-3xl border bg-card p-5">
              <h2 className="truncate text-xl font-bold">{b.name}</h2>
              <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0">
                  {[b.address, b.district].filter(Boolean).join(", ") || "Dirección no indicada"}
                </span>
              </p>
              {b.phone && (
                <a
                  href={`tel:${b.phone}`}
                  className="mt-1 flex items-center gap-1.5 text-sm font-medium text-primary"
                >
                  <Phone className="size-4" /> {b.phone}
                </a>
              )}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Price label="Por kilo" value={money(b.price_per_kg)} />
                <Price label="Por botella" value={money(b.price_per_bottle)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Price({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-secondary px-3 py-2.5">
      <p className="text-xs text-secondary-foreground/70">{label}</p>
      <p className="font-display text-lg font-bold">{value}</p>
    </div>
  );
}
