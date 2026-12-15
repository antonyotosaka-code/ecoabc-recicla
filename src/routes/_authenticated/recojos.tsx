import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { MapPin, Phone } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/purchase-row";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatDay } from "@/lib/format";
import { accountQuery, pickupsQuery, type Pickup } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/recojos")({
  head: () =>
    pageHead("Recojos a domicilio", "Direcciones donde recoger botellas PET esta semana."),
  beforeLoad: async ({ context }) => {
    const account = await context.queryClient.ensureQueryData(accountQuery());
    if (!account.collector) throw redirect({ to: "/inicio" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(pickupsQuery()),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Pickups,
});

function Pickups() {
  const { data: pickups } = useSuspenseQuery(pickupsQuery());
  const queryClient = useQueryClient();
  const open = pickups.filter((p) => p.status === "requested");
  const done = pickups
    .filter((p) => p.status === "collected")
    .sort((a, b) => (b.collected_at ?? "").localeCompare(a.collected_at ?? ""))
    .slice(0, 10);

  const days = new Map<string, Pickup[]>();
  for (const p of open) days.set(p.pickup_date, [...(days.get(p.pickup_date) ?? []), p]);

  const collect = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("mark_pickup_collected", { _id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["pickups"] });
      toast.success("Marcado como recogido");
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Recojos a domicilio</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Direcciones de quienes pidieron recojo, por sábado y distrito.
        </p>
      </div>

      {open.length === 0 && (
        <EmptyState title="No hay recojos pendientes" text="Aquí aparecerán las solicitudes." />
      )}

      {[...days.entries()].map(([date, list]) => (
        <section key={date} className="space-y-3">
          <h2 className="text-xl font-bold first-letter:uppercase">
            {formatDay(date)} · {list.length} {list.length === 1 ? "casa" : "casas"}
          </h2>
          {[...list]
            .sort((a, b) => a.district.localeCompare(b.district, "es"))
            .map((p) => (
              <article key={p.id} className="space-y-3 rounded-3xl border bg-card p-5">
                <div>
                  <p className="text-xs font-semibold uppercase text-primary">{p.district}</p>
                  <h3 className="truncate text-lg font-bold">{p.contact_name}</h3>
                  <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="mt-0.5 size-4 shrink-0" />
                    <span className="min-w-0">
                      {p.address}
                      {p.reference && ` · ${p.reference}`}
                    </span>
                  </p>
                  <a
                    href={`tel:${p.phone}`}
                    className="mt-1 flex items-center gap-1.5 text-sm font-medium text-primary"
                  >
                    <Phone className="size-4" /> {p.phone}
                  </a>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button asChild variant="outline" className="rounded-full">
                    <Link to="/nueva-compra">Generar QR</Link>
                  </Button>
                  <Button
                    className="rounded-full font-bold"
                    disabled={collect.isPending}
                    onClick={() => collect.mutate(p.id)}
                  >
                    Recogido
                  </Button>
                </div>
              </article>
            ))}
        </section>
      ))}

      {done.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">Últimos recogidos</h2>
          {done.map((p) => (
            <div key={p.id} className="rounded-2xl border bg-card p-4">
              <p className="truncate font-semibold">{p.contact_name}</p>
              <p className="truncate text-sm text-muted-foreground">
                {p.address}, {p.district} · {formatDay(p.pickup_date)}
              </p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
