import { Recycle, Store } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseDecimal, type AccountRole } from "@/lib/format";
import { cn } from "@/lib/utils";

export type AccountForm = {
  accountType: AccountRole;
  fullName: string;
  phone: string;
  businessName: string;
  address: string;
  district: string;
  priceKg: string;
  priceBottle: string;
};

export const emptyAccountForm: AccountForm = {
  accountType: "user",
  fullName: "",
  phone: "",
  businessName: "",
  address: "",
  district: "",
  priceKg: "1.00",
  priceBottle: "0.10",
};

export function validateAccountForm(f: AccountForm): string | null {
  if (!f.fullName.trim()) return "Ingresa tu nombre";
  if (f.accountType === "business") {
    if (!f.businessName.trim()) return "Ingresa el nombre del negocio";
    if (!f.address.trim()) return "Ingresa la dirección del negocio";
    const kg = parseDecimal(f.priceKg);
    const bottle = parseDecimal(f.priceBottle);
    if (!(kg > 0 && kg <= 100)) return "El precio por kilo debe estar entre S/ 0.01 y S/ 100";
    if (!(bottle > 0 && bottle <= 100))
      return "El precio por botella debe estar entre S/ 0.01 y S/ 100";
  }
  return null;
}

const types = [
  { id: "user", title: "Usuario", text: "Vendo mis botellas", icon: Recycle },
  { id: "business", title: "Negocio", text: "Soy centro de acopio", icon: Store },
] as const;

export function AccountFields({
  value,
  onChange,
}: {
  value: AccountForm;
  onChange: (next: AccountForm) => void;
}) {
  const set = (patch: Partial<AccountForm>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">¿Cómo usarás EcoABC?</legend>
        <div className="grid grid-cols-2 gap-3">
          {types.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={value.accountType === t.id}
              onClick={() => set({ accountType: t.id })}
              className={cn(
                "cursor-pointer rounded-2xl border-2 bg-card p-3 text-left transition-colors",
                value.accountType === t.id ? "border-primary bg-secondary" : "border-border",
              )}
            >
              <t.icon className="size-5 text-primary" />
              <span className="mt-2 block font-semibold">{t.title}</span>
              <span className="block text-xs text-muted-foreground">{t.text}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <Field label="Tu nombre completo" id="fullName">
        <Input
          id="fullName"
          autoComplete="name"
          value={value.fullName}
          onChange={(e) => set({ fullName: e.target.value })}
        />
      </Field>
      <Field label="Celular" id="phone">
        <Input
          id="phone"
          inputMode="tel"
          autoComplete="tel"
          placeholder="999 999 999"
          value={value.phone}
          onChange={(e) => set({ phone: e.target.value })}
        />
      </Field>

      {value.accountType === "business" && (
        <>
          <Field label="Nombre del negocio" id="businessName">
            <Input
              id="businessName"
              value={value.businessName}
              onChange={(e) => set({ businessName: e.target.value })}
            />
          </Field>
          <Field label="Dirección" id="address">
            <Input
              id="address"
              autoComplete="street-address"
              value={value.address}
              onChange={(e) => set({ address: e.target.value })}
            />
          </Field>
          <Field label="Distrito" id="district">
            <Input
              id="district"
              value={value.district}
              onChange={(e) => set({ district: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Pago por kilo (S/)" id="priceKg">
              <Input
                id="priceKg"
                inputMode="decimal"
                value={value.priceKg}
                onChange={(e) => set({ priceKg: e.target.value })}
              />
            </Field>
            <Field label="Pago por botella (S/)" id="priceBottle">
              <Input
                id="priceBottle"
                inputMode="decimal"
                value={value.priceBottle}
                onChange={(e) => set({ priceBottle: e.target.value })}
              />
            </Field>
          </div>
        </>
      )}
    </div>
  );
}

export function Field({
  label,
  id,
  children,
}: {
  label: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
