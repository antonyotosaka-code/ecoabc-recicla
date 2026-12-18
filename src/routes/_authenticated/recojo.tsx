import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { CalendarDays, Camera, MapPin, Truck, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import recojoImg from "@/assets/recojo-domicilio-abancay.jpg.asset.json";
import { Field } from "@/components/account-fields";
import { LocationPicker, type LatLng } from "@/components/location-picker";
import { PickupPhoto, PickupStatusBadge, PickupSteps } from "@/components/pickup-status";
import { EmptyState } from "@/components/purchase-row";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  canCancelPickup,
  formatDay,
  isOpenPickup,
  nextPickupDate,
  parseDecimal,
  PICKUP_ZONES,
  quantityLabel,
  SELECT_CLASS,
  type PricingMode,
} from "@/lib/format";
import { uploadPickupPhoto } from "@/lib/photo";
import { accountQuery, pickupsQuery, purchasesQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/recojo")({
  head: () =>
    pageHead("Recojo a domicilio", "Pide que pasemos por tus botellas PET a tu casa cada sábado."),
  beforeLoad: async ({ context }) => {
    const account = await context.queryClient.ensureQueryData(accountQuery());
    if (account.role !== "user") throw redirect({ to: "/inicio" });
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pickupsQuery()),
      context.queryClient.ensureQueryData(purchasesQuery()),
    ]),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: PickupPage,
});

const modes: { id: PricingMode; label: string }[] = [
  { id: "kg", label: "Kilos" },
  { id: "bottle", label: "Botellas" },
];

function PickupPage() {
  const { data: account } = useSuspenseQuery(accountQuery());
  const { data: pickups } = useSuspenseQuery(pickupsQuery());
  const { data: purchases } = useSuspenseQuery(purchasesQuery());
  const queryClient = useQueryClient();
  const active = pickups.find((p) => isOpenPickup(p.status));
  const past = pickups
    .filter((p) => !isOpenPickup(p.status))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 10);

  const [address, setAddress] = useState("");
  const [zone, setZone] = useState("");
  const [phone, setPhone] = useState(account.profile?.phone ?? "");
  const [reference, setReference] = useState("");
  const [mode, setMode] = useState<PricingMode>("kg");
  const [quantity, setQuantity] = useState("");
  const [location, setLocation] = useState<LatLng | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!photo) return setPreview(null);
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const request = useMutation({
    mutationFn: async () => {
      const photoPath = photo ? await uploadPickupPhoto(account.userId, photo) : null;
      const { error } = await supabase.rpc("request_pickup", {
        _address: address,
        _zone: zone,
        _phone: phone,
        _reference: reference,
        _estimate_mode: mode,
        _estimate_quantity: parseDecimal(quantity),
        ...(location ? { _lat: location.lat, _lng: location.lng } : {}),
        ...(photoPath ? { _photo_path: photoPath } : {}),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["pickups"] });
      setPhoto(null);
      setQuantity("");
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
    const qty = parseDecimal(quantity);
    if (!address.trim()) return void toast.error("Ingresa tu dirección");
    if (!zone) return void toast.error("Elige tu zona");
    if (!phone.trim()) return void toast.error("Ingresa tu celular");
    if (!(qty > 0))
      return void toast.error("Indica cuántos kilos o botellas entregarás, aproximadamente");
    request.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Recojo a domicilio</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pasamos por Abancay cada sábado. Pide tu recojo hasta el viernes para entrar en la ruta
          de esa semana.
        </p>
      </div>

      {active ? (
        <section className="space-y-4 rounded-3xl bg-primary-deep p-5 text-primary-foreground shadow-soft">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <p className="text-sm text-primary-foreground/70">Pasaremos el</p>
              <p className="font-display text-3xl font-extrabold first-letter:uppercase">
                {formatDay(active.pickup_date)}
              </p>
            </div>
            <PickupStatusBadge status={active.status} />
          </div>
          <PickupSteps status={active.status} />
          <p className="flex items-start gap-1.5 text-sm">
            <MapPin className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0">
              {active.address}, {active.zone}
              {active.reference && ` · ${active.reference}`}
            </span>
          </p>
          {active.estimate_quantity !== null && (
            <p className="text-sm">
              Entregarás aprox. {quantityLabel(active.estimate_mode, active.estimate_quantity)}
            </p>
          )}
          {active.collector_name && (
            <p className="flex items-center gap-1.5 text-sm">
              <Truck className="size-4 shrink-0" /> Recolector: {active.collector_name}
            </p>
          )}
          {active.photo_path && (
            <PickupPhoto path={active.photo_path} className="aspect-video w-full" />
          )}
          <p className="text-sm text-primary-foreground/80">
            {active.status === "on_the_way"
              ? "El recolector va hacia tu casa. Pesará tus botellas y te mostrará un código QR para cobrar."
              : "Ten tus botellas listas. Al recogerlas las pesamos y te damos un código QR para cobrar."}
          </p>
          {canCancelPickup(active.status) && (
            <Button
              variant="secondary"
              className="w-full rounded-full font-bold"
              disabled={cancel.isPending}
              onClick={() => cancel.mutate(active.id)}
            >
              Cancelar recojo
            </Button>
          )}
        </section>
      ) : (
        <>
          <img
            src={recojoImg.url}
            alt="El camión de EcoABC recoge botellas en una casa de Abancay"
            width={1200}
            height={900}
            className="aspect-video w-full rounded-3xl object-cover"
          />
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <p className="flex items-center gap-2 rounded-2xl bg-secondary px-4 py-3 text-sm font-semibold text-secondary-foreground">
              <CalendarDays className="size-4 shrink-0" />
              <span>Próximo recojo: {formatDay(nextPickupDate(new Date()))}</span>
            </p>
            <Field label="Dirección" id="pickupAddress">
              <Input
                id="pickupAddress"
                autoComplete="street-address"
                placeholder="Av. Núñez 123, dpto. 2"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </Field>
            <Field label="Zona de Abancay" id="pickupZone">
              <select
                id="pickupZone"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="">Elige tu zona</option>
                {PICKUP_ZONES.map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </Field>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Ubicación exacta</p>
              <LocationPicker value={location} onChange={setLocation} />
            </div>
            <Field label="Referencia (opcional)" id="pickupReference">
              <Input
                id="pickupReference"
                placeholder="Frente al parque, puerta verde"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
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

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">¿Cuánto entregarás, aproximadamente?</legend>
              <div className="grid grid-cols-2 rounded-full bg-muted p-1 text-sm font-semibold">
                {modes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={mode === m.id}
                    onClick={() => setMode(m.id)}
                    className={cn(
                      "cursor-pointer rounded-full py-2",
                      mode === m.id ? "bg-card shadow-xs" : "text-muted-foreground",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <Input
                aria-label={
                  mode === "kg" ? "Kilos aproximados" : "Cantidad aproximada de botellas"
                }
                inputMode={mode === "kg" ? "decimal" : "numeric"}
                placeholder={mode === "kg" ? "Ej. 3" : "Ej. 40"}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </fieldset>

            <div className="space-y-2">
              <p className="text-sm font-medium">Foto de tus botellas (opcional)</p>
              {preview ? (
                <div className="relative">
                  <img
                    src={preview}
                    alt="Foto elegida de tus botellas"
                    className="aspect-video w-full rounded-2xl object-cover"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    aria-label="Quitar foto"
                    className="absolute right-2 top-2 rounded-full"
                    onClick={() => setPhoto(null)}
                  >
                    <X />
                  </Button>
                </div>
              ) : (
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed bg-card/60 p-5 text-sm font-semibold text-primary">
                  <Camera className="size-5" /> Adjuntar foto
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
                  />
                </label>
              )}
            </div>

            <Button
              type="submit"
              disabled={request.isPending}
              className="h-12 w-full rounded-full text-base font-bold"
            >
              {request.isPending ? "Enviando…" : "Solicitar recojo"}
            </Button>
          </form>
        </>
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Recojos anteriores</h2>
        {past.length === 0 ? (
          <EmptyState
            title="Aún no tienes recojos"
            text="Aquí verás los recojos que ya hicimos en tu casa."
          />
        ) : (
          past.map((p) => {
            const claimed = purchases.some((x) => x.id === p.purchase_id);
            return (
              <div key={p.id} className="space-y-3 rounded-2xl border bg-card p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold first-letter:uppercase">
                      {formatDay(p.pickup_date)}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {p.address}, {p.zone}
                    </p>
                  </div>
                  <PickupStatusBadge status={p.status} />
                </div>
                {p.status === "collected" && p.purchase_id && (
                  <Button asChild variant="outline" className="w-full rounded-full">
                    {claimed ? (
                      <Link to="/compra/$id" params={{ id: p.purchase_id }}>
                        Ver transacción
                      </Link>
                    ) : (
                      <Link to="/escanear">Escanear QR para cobrar</Link>
                    )}
                  </Button>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
