import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { CalendarDays, MapPin } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import recojoImg from "@/assets/recojo-domicilio-abancay.jpg.asset.json";
import { Field } from "@/components/account-fields";
import { EmptyState } from "@/components/purchase-row";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { formatDay, nextPickupDate } from "@/lib/format";
import { accountQuery, pickupsQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/recojo")({
  head: () =>
    pageHead("Recojo a domicilio", "Pide que pasemos por tus botellas PET a tu casa cada sábado."),
  beforeLoad: async ({ context }) => {
    const account = await context.queryClient.ensureQueryData(accountQuery());
    if (account.role !== "user") throw redirect({ to: "/inicio" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(pickupsQuery()),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: PickupPage,
});

function PickupPage() {
  const { data: account } = useSuspenseQuery(accountQuery());
  const { data: pickups } = useSuspenseQuery(pickupsQuery());
  const queryClient = useQueryClient();
  const active = pickups.find((p) => p.status === "requested");
  const past = pickups.filter((p) => p.status !== "requested").slice(0, 10);

  const [address, setAddress] = useState("");
  const [district, setDistrict] = useState("");
  const [phone, setPhone] = useState(account.profile?.phone ?? "");
  const [reference, setReference] = useState("");

  const request = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("request_pickup", {
        _address: address,
        _district: district,
        _phone: phone,
        _reference: reference,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["pickups"] });
      toast.success("Recojo solicitado");
    },
    onError: (e) => toast.error(e.message),
  });

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cancel_pickup", { _id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["pickups"] });
      toast.success("Recojo cancelado");
    },
    onError: (e) => toast.error(e.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!address.trim()) return void toast.error("Ingresa tu dirección");
    if (!district.trim()) return void toast.error("Ingresa tu distrito");
    if (!phone.trim()) return void toast.error("Ingresa tu celular");
    request.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Recojo a domicilio</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pasamos por Abancay una vez por semana, cada sábado, por las casas de todos los que lo
          pidieron.
        </p>
      </div>

      <img
        src={recojoImg.url}
        alt="El camión de EcoABC recoge botellas en una casa de Abancay"
        width={1200}
        height={900}
        className="aspect-video w-full rounded-3xl object-cover"
      />

      {active ? (
        <section className="space-y-4 rounded-3xl bg-primary-deep p-5 text-primary-foreground shadow-soft">
          <div>
            <p className="text-sm text-primary-foreground/70">Pasaremos el</p>
            <p className="font-display text-3xl font-extrabold first-letter:uppercase">
              {formatDay(active.pickup_date)}
            </p>
          </div>
          <p className="flex items-start gap-1.5 text-sm">
            <MapPin className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0">
              {active.address}, {active.district}
              {active.reference && ` · ${active.reference}`}
            </span>
          </p>
          <p className="text-sm text-primary-foreground/80">
            Ten tus botellas listas. Al recogerlas las pesamos o contamos y te damos un código QR
            para cobrar.
          </p>
          <Button
            variant="secondary"
            className="w-full rounded-full font-bold"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate(active.id)}
          >
            Cancelar recojo
          </Button>
        </section>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <p className="flex items-center gap-2 rounded-2xl bg-secondary px-4 py-3 text-sm font-semibold text-secondary-foreground">
            <CalendarDays className="size-4 shrink-0" />
            <span>Próximo recojo: {formatDay(nextPickupDate(new Date()))}</span>
          </p>
          <Field label="Dirección" id="pickupAddress">
            <Input
              id="pickupAddress"
              autoComplete="street-address"
              placeholder="Av. Los Olivos 123, dpto. 2"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </Field>
          <Field label="Distrito" id="pickupDistrict">
            <Input
              id="pickupDistrict"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            />
          </Field>
          <Field label="Celular" id="pickupPhone">
            <Input
              id="pickupPhone"
              inputMode="tel"
              autoComplete="tel"
              placeholder="999 999 999"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </Field>
          <Field label="Referencia (opcional)" id="pickupReference">
            <Input
              id="pickupReference"
              placeholder="Frente al parque, puerta verde"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </Field>
          <Button
            type="submit"
            disabled={request.isPending}
            className="h-12 w-full rounded-full text-base font-bold"
          >
            Solicitar recojo
          </Button>
        </form>
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Recojos anteriores</h2>
        {past.length === 0 ? (
          <EmptyState
            title="Aún no tienes recojos"
            text="Aquí verás los recojos que ya hicimos en tu casa."
          />
        ) : (
          past.map((p) => (
            <div
              key={p.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card p-4"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold first-letter:uppercase">
                  {formatDay(p.pickup_date)}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {p.address}, {p.district}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                {p.status === "collected" ? "Recogido" : "Cancelado"}
              </span>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
