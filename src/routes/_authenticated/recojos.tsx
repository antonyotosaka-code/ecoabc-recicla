import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { MapPin, Navigation, Phone, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field } from "@/components/account-fields";
import { PickupPhoto, PickupStatusBadge } from "@/components/pickup-status";
import { PickupsMap } from "@/components/pickups-map";
import { EmptyState } from "@/components/purchase-row";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  calcAmount,
  formatDay,
  isOpenPickup,
  money,
  parseDecimal,
  PICKUP_ZONES,
  quantityLabel,
  SELECT_CLASS,
  type PricingMode,
} from "@/lib/format";
import {
  accountQuery,
  pickupsQuery,
  teamQuery,
  type Business,
  type Pickup,
  type TeamMember,
} from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/recojos")({
  validateSearch: (s: Record<string, unknown>): { vista?: "mapa"; zona?: string } => ({
    ...(s["vista"] === "mapa" ? { vista: "mapa" as const } : {}),
    ...(typeof s["zona"] === "string" && s["zona"] ? { zona: s["zona"] } : {}),
  }),
  head: () =>
    pageHead("Recojos a domicilio", "Solicitudes de recojo de botellas PET en Abancay."),
  beforeLoad: async ({ context }) => {
    const account = await context.queryClient.ensureQueryData(accountQuery());
    if (!account.collector) throw redirect({ to: "/inicio" });
    return { admin: account.admin };
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pickupsQuery()),
      context.admin ? context.queryClient.ensureQueryData(teamQuery()) : null,
    ]),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Pickups,
});

const chip = (active: boolean) =>
  cn(
    "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold",
    active ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground",
  );

function Pickups() {
  const { vista, zona } = Route.useSearch();
  const { data: account } = useSuspenseQuery(accountQuery());
  const { data: pickups } = useSuspenseQuery(pickupsQuery());
  const { data: team } = useSuspenseQuery({
    ...teamQuery(),
    queryFn: account.admin ? teamQuery().queryFn : () => [] as TeamMember[],
    queryKey: account.admin ? teamQuery().queryKey : ["team", "none"],
  });

  const open = useMemo(() => pickups.filter((p) => isOpenPickup(p.status)), [pickups]);
  const zones = [...new Set(open.map((p) => p.zone))].sort((a, b) => a.localeCompare(b, "es"));
  const list = useMemo(
    () =>
      (zona ? open.filter((p) => p.zone === zona) : open).sort(
        (a, b) => a.pickup_date.localeCompare(b.pickup_date) || a.zone.localeCompare(b.zone, "es"),
      ),
    [open, zona],
  );
  const numbers = new Map(list.map((p, i) => [p.id, i + 1]));
  const points = useMemo(
    () =>
      list.flatMap((p, i) =>
        p.lat !== null && p.lng !== null
          ? [
              {
                id: p.id,
                lat: p.lat,
                lng: p.lng,
                label: String(i + 1),
                title: `${p.contact_name} · ${p.address}`,
              },
            ]
          : [],
      ),
    [list],
  );
  const done = pickups
    .filter((p) => p.status === "collected")
    .sort((a, b) => (b.collected_at ?? "").localeCompare(a.collected_at ?? ""))
    .slice(0, 10);

  const days = new Map<string, Pickup[]>();
  for (const p of list) days.set(p.pickup_date, [...(days.get(p.pickup_date) ?? []), p]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Recojos a domicilio</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {account.admin
            ? "Organiza las solicitudes por zona y asígnalas a los recolectores. Se reciben hasta el viernes."
            : "Las casas que tienes asignadas para la ruta del sábado."}
        </p>
      </div>

      <div className="grid grid-cols-2 rounded-full bg-muted p-1 text-center text-sm font-semibold">
        <Link
          to="/recojos"
          search={zona ? { zona } : {}}
          className={cn("rounded-full py-2", !vista ? "bg-card shadow-xs" : "text-muted-foreground")}
        >
          Lista
        </Link>
        <Link
          to="/recojos"
          search={{ vista: "mapa", ...(zona ? { zona } : {}) }}
          className={cn("rounded-full py-2", vista ? "bg-card shadow-xs" : "text-muted-foreground")}
        >
          Mapa
        </Link>
      </div>

      {zones.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <Link to="/recojos" search={vista ? { vista } : {}} className={chip(!zona)}>
            Todas las zonas
          </Link>
          {zones.map((z) => (
            <Link
              key={z}
              to="/recojos"
              search={{ zona: z, ...(vista ? { vista } : {}) }}
              className={chip(zona === z)}
            >
              {z} · {open.filter((p) => p.zone === z).length}
            </Link>
          ))}
        </div>
      )}

      {vista === "mapa" && (
        <div className="space-y-2">
          <PickupsMap
            points={points}
            onSelect={(id) =>
              document
                .getElementById(`recojo-${id}`)
                ?.scrollIntoView({ behavior: "smooth", block: "center" })
            }
          />
          {points.length < list.length && (
            <p className="text-xs text-muted-foreground">
              {list.length - points.length}{" "}
              {list.length - points.length === 1
                ? "solicitud no marcó su ubicación"
                : "solicitudes no marcaron su ubicación"}{" "}
              en el mapa.
            </p>
          )}
        </div>
      )}

      {list.length === 0 && (
        <EmptyState
          title="No hay recojos pendientes"
          text={
            account.admin
              ? "Aquí aparecerán las solicitudes de los usuarios."
              : "Aquí aparecerán los recojos que te asigne el administrador."
          }
        />
      )}

      {[...days.entries()].map(([date, items]) => (
        <section key={date} className="space-y-3">
          <h2 className="text-xl font-bold first-letter:uppercase">
            {formatDay(date)} · {items.length} {items.length === 1 ? "casa" : "casas"}
          </h2>
          {items.map((p) => (
            <PickupCard
              key={p.id}
              pickup={p}
              number={numbers.get(p.id) ?? 0}
              admin={account.admin}
              userId={account.userId}
              team={team}
              prices={account.business}
            />
          ))}
        </section>
      ))}

      {done.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">Últimos recogidos</h2>
          {done.map((p) => (
            <div
              key={p.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card p-4"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold">{p.contact_name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {p.address}, {p.zone} · {formatDay(p.pickup_date)}
                </p>
              </div>
              {p.purchase_id && p.collector_id === account.userId && (
                <Button asChild variant="outline" size="sm" className="rounded-full">
                  <Link to="/compra/$id" params={{ id: p.purchase_id }}>
                    Ver QR
                  </Link>
                </Button>
              )}
            </div>
          ))}
        </section>
      )}

      {account.admin && <Team team={team} />}
    </div>
  );
}

function PickupCard({
  pickup: p,
  number,
  admin,
  userId,
  team,
  prices,
}: {
  pickup: Pickup;
  number: number;
  admin: boolean;
  userId: string;
  team: TeamMember[];
  prices: Business | null;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [zone, setZone] = useState(p.zone);
  const [collector, setCollector] = useState(p.collector_id ?? "");
  const [weighing, setWeighing] = useState(false);
  const [mode, setMode] = useState<PricingMode>("kg");
  const [quantity, setQuantity] = useState("");

  const mine = p.collector_id === userId;
  const canMove = admin && (p.status === "requested" || p.status === "scheduled");
  const canStart = p.status === "scheduled" && (mine || admin);
  const canCollect = (mine && p.status !== "requested") || admin;
  const zoneOptions = PICKUP_ZONES.some((z) => z === p.zone)
    ? PICKUP_ZONES
    : [p.zone, ...PICKUP_ZONES];
  const qty = parseDecimal(quantity);
  const price = mode === "kg" ? prices?.price_per_kg : prices?.price_per_bottle;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["pickups"] });

  const assign = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("assign_pickup", {
        _id: p.id,
        _zone: zone,
        // The generated type marks the argument as required; an empty choice means unassigned.
        _collector_id: (collector || null) as string,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await refresh();
      toast.success(collector ? "Recojo programado" : "Recojo sin asignar");
    },
    onError: (e) => toast.error(e.message),
  });

  const start = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("start_pickup", { _id: p.id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Avisamos al usuario que vas en camino");
    },
    onError: (e) => toast.error(e.message),
  });

  const complete = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("complete_pickup", {
        _id: p.id,
        _mode: mode,
        _quantity: qty,
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (purchase) => {
      await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: ["purchases"] })]);
      void navigate({ to: "/compra/$id", params: { id: purchase.id } });
    },
    onError: (e) => toast.error(e.message),
  });

  function onCollect(e: FormEvent) {
    e.preventDefault();
    if (!(qty > 0))
      return void toast.error(
        mode === "kg" ? "Ingresa el peso real en kilos" : "Ingresa cuántas botellas son",
      );
    if (mode === "bottle" && !Number.isInteger(qty))
      return void toast.error("La cantidad de botellas debe ser un número entero");
    complete.mutate();
  }

  return (
    <article id={`recojo-${p.id}`} className="space-y-3 rounded-3xl border bg-card p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase text-primary">
            {number}. {p.zone}
          </p>
          <h3 className="truncate text-lg font-bold">{p.contact_name}</h3>
        </div>
        <PickupStatusBadge status={p.status} />
      </div>
      <div className="space-y-1 text-sm">
        <p className="flex items-start gap-1.5 text-muted-foreground">
          <MapPin className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0">
            {p.address}
            {p.reference && ` · ${p.reference}`}
          </span>
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <a href={`tel:${p.phone}`} className="flex items-center gap-1.5 font-medium text-primary">
            <Phone className="size-4" /> {p.phone}
          </a>
          {p.lat !== null && p.lng !== null && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 font-medium text-primary"
            >
              <Navigation className="size-4" /> Cómo llegar
            </a>
          )}
        </div>
        {p.estimate_quantity !== null && (
          <p className="font-semibold">
            Aprox. {quantityLabel(p.estimate_mode, p.estimate_quantity)}
          </p>
        )}
        {!canMove && p.collector_name && (
          <p className="text-muted-foreground">Recolector: {p.collector_name}</p>
        )}
      </div>
      {p.photo_path && <PickupPhoto path={p.photo_path} className="h-40 w-full" />}

      {canMove && (
        <div className="space-y-3 rounded-2xl bg-secondary/60 p-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Zona" id={`zone-${p.id}`}>
              <select
                id={`zone-${p.id}`}
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className={SELECT_CLASS}
              >
                {zoneOptions.map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </Field>
            <Field label="Recolector" id={`collector-${p.id}`}>
              <select
                id={`collector-${p.id}`}
                value={collector}
                onChange={(e) => setCollector(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="">Sin asignar</option>
                {team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name || m.email}
                    {m.id === userId ? " (yo)" : ""}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Button
            variant="outline"
            className="w-full rounded-full"
            disabled={
              assign.isPending || (zone === p.zone && collector === (p.collector_id ?? ""))
            }
            onClick={() => assign.mutate()}
          >
            Guardar asignación
          </Button>
        </div>
      )}

      {weighing ? (
        <form onSubmit={onCollect} className="space-y-3 rounded-2xl border p-3" noValidate>
          <div className="grid grid-cols-2 rounded-full bg-muted p-1 text-sm font-semibold">
            {(["kg", "bottle"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  setQuantity("");
                }}
                className={cn(
                  "cursor-pointer rounded-full py-2",
                  mode === m ? "bg-card shadow-xs" : "text-muted-foreground",
                )}
              >
                {m === "kg" ? "Por kilo" : "Por botella"}
              </button>
            ))}
          </div>
          <Field
            label={mode === "kg" ? "Peso real (kg)" : "Cantidad real de botellas"}
            id={`qty-${p.id}`}
          >
            <Input
              id={`qty-${p.id}`}
              inputMode={mode === "kg" ? "decimal" : "numeric"}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="h-12 text-xl font-bold"
            />
          </Field>
          {price !== undefined && (
            <div className="flex items-end justify-between">
              <span className="text-sm text-muted-foreground">
                {money(price)} por {mode === "kg" ? "kilo" : "botella"}
              </span>
              <span className="font-display text-3xl font-extrabold text-primary">
                {money(qty > 0 ? calcAmount(qty, price) : 0)}
              </span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="ghost"
              className="rounded-full"
              onClick={() => setWeighing(false)}
            >
              Volver
            </Button>
            <Button type="submit" disabled={complete.isPending} className="rounded-full font-bold">
              Generar QR
            </Button>
          </div>
        </form>
      ) : (
        (canStart || canCollect) && (
          <div className={cn("grid gap-2", canStart && canCollect && "grid-cols-2")}>
            {canStart && (
              <Button
                variant="outline"
                className="rounded-full"
                disabled={start.isPending}
                onClick={() => start.mutate()}
              >
                Voy en camino
              </Button>
            )}
            {canCollect && (
              <Button className="rounded-full font-bold" onClick={() => setWeighing(true)}>
                Registrar recojo
              </Button>
            )}
          </div>
        )
      )}
    </article>
  );
}

function Team({ team }: { team: TeamMember[] }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["team"] }),
      queryClient.invalidateQueries({ queryKey: ["pickups"] }),
    ]);

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("add_collector", { _email: email });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await refresh();
      setEmail("");
      toast.success("Recolector agregado");
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("remove_collector", { _user_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Recolector quitado");
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Recolectores</h2>
      {team.map((m) => (
        <div
          key={m.id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card p-4"
        >
          <div className="min-w-0">
            <p className="truncate font-semibold">{m.full_name || "Sin nombre"}</p>
            <p className="truncate text-sm text-muted-foreground">
              {m.email} · {m.role === "admin" ? "Administrador" : "Recolector"}
            </p>
          </div>
          {m.role === "collector" && (
            <Button
              variant="outline"
              size="icon"
              aria-label={`Quitar a ${m.full_name || m.email}`}
              className="rounded-full"
              disabled={remove.isPending}
              onClick={() => remove.mutate(m.id)}
            >
              <Trash2 />
            </Button>
          )}
        </div>
      ))}
      <form
        className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!email.trim()) return void toast.error("Ingresa el correo del recolector");
          add.mutate();
        }}
      >
        <Field label="Agregar recolector por correo" id="collectorEmail">
          <Input
            id="collectorEmail"
            type="email"
            placeholder="correo@ejemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Button type="submit" disabled={add.isPending} className="rounded-full font-bold">
          Agregar
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">
        La persona debe haberse registrado antes en la app como usuario.
      </p>
    </section>
  );
}
