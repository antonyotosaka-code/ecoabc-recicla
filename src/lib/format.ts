export type PricingMode = "kg" | "bottle";
export type PurchaseStatus = "pending" | "claimed" | "paid" | "cancelled";
export type AccountRole = "user" | "business";

/** Amount paid for a purchase: quantity (kg or bottles) times the price for that unit, in soles. */
export function calcAmount(quantity: number, unitPrice: number): number {
  if (!Number.isFinite(quantity) || !Number.isFinite(unitPrice)) return 0;
  return Math.round((quantity * unitPrice + Number.EPSILON) * 100) / 100;
}

export function parseDecimal(value: string): number {
  return Number.parseFloat(value.replace(",", ".").trim());
}

export function money(value: number): string {
  return `S/ ${value.toFixed(2)}`;
}

export function quantityLabel(mode: string, quantity: number): string {
  if (mode === "bottle") return `${quantity} ${quantity === 1 ? "botella" : "botellas"}`;
  return `${quantity} kg`;
}

export function unitLabel(mode: string): string {
  return mode === "bottle" ? "botella" : "kg";
}

export function statusLabel(status: PurchaseStatus, role: AccountRole): string {
  switch (status) {
    case "pending":
      return "Esperando escaneo";
    case "claimed":
      return role === "business" ? "Por pagar" : "Por cobrar";
    case "paid":
      return "Pagado";
    case "cancelled":
      return "Cancelada";
  }
}

export const PAYMENT_METHODS = [
  { id: "yape", label: "Yape", hint: "Número de celular con Yape" },
  { id: "plin", label: "Plin", hint: "Número de celular con Plin" },
  { id: "bcp", label: "BCP", hint: "Número de cuenta BCP" },
  { id: "otro", label: "Otro", hint: "Banco y número de cuenta" },
] as const;

export function paymentMethodLabel(id: string | null): string {
  return PAYMENT_METHODS.find((m) => m.id === id)?.label ?? "Otro";
}

const CODE_PATTERN = /^[A-HJKMNP-Z2-9]{8}$/;

/** Reads the purchase code from a scanned QR (a link with ?codigo=) or from typed text. */
export function extractCode(raw: string): string | null {
  let text = raw.trim();
  const match = /[?&]codigo=([^&#]+)/i.exec(text);
  if (match?.[1]) text = decodeURIComponent(match[1]);
  const code = text.replace(/[\s-]/g, "").toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

const LIMA_OFFSET_MS = 5 * 60 * 60 * 1000;
const PICKUP_WEEKDAY = 6; // Saturday

/** Day the truck passes for a request made at `now`: the next Saturday in Lima, never the same day. */
export function nextPickupDate(now: Date): string {
  const lima = new Date(now.getTime() - LIMA_OFFSET_MS);
  const ahead = ((PICKUP_WEEKDAY - lima.getUTCDay() + 6) % 7) + 1;
  lima.setUTCDate(lima.getUTCDate() + ahead);
  return lima.toISOString().slice(0, 10);
}

/** "sábado 19 de diciembre" from a YYYY-MM-DD date. */
export function formatDay(date: string): string {
  return new Intl.DateTimeFormat("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

export type PickupStatus = "requested" | "scheduled" | "on_the_way" | "collected" | "cancelled";

export function pickupStatusLabel(status: PickupStatus): string {
  switch (status) {
    case "requested":
      return "Pendiente";
    case "scheduled":
      return "Programado";
    case "on_the_way":
      return "Recolector en camino";
    case "collected":
      return "Recogido";
    case "cancelled":
      return "Cancelado";
  }
}

/** A pickup still waiting for the truck. */
export function isOpenPickup(status: PickupStatus): boolean {
  return status === "requested" || status === "scheduled" || status === "on_the_way";
}

/** The user may cancel until the collector is on the way. */
export function canCancelPickup(status: PickupStatus): boolean {
  return status === "requested" || status === "scheduled";
}

export const PICKUP_ZONES = [
  "Centro",
  "Patibamba",
  "Villa Ampay",
  "Las Américas",
  "Bella Vista",
  "Pueblo Libre",
  "Condebamba",
  "Tamburco",
  "Otra zona",
] as const;

/** Plaza de Armas de Abancay. */
export const ABANCAY_CENTER = { lat: -13.6339, lng: -72.8814 };

export const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-sm focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm";
