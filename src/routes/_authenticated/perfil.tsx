import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field } from "@/components/account-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { parseDecimal } from "@/lib/format";
import { accountQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/perfil")({
  head: () => pageHead("Perfil", "Tus datos, tus precios y cerrar sesión."),
  component: ProfilePage,
});

function ProfilePage() {
  const { data: account } = useSuspenseQuery(accountQuery());
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const b = account.business;
  const [fullName, setFullName] = useState(account.profile?.full_name ?? "");
  const [phone, setPhone] = useState(account.profile?.phone ?? "");
  const [businessName, setBusinessName] = useState(b?.name ?? "");
  const [address, setAddress] = useState(b?.address ?? "");
  const [district, setDistrict] = useState(b?.district ?? "");
  const [priceKg, setPriceKg] = useState(b ? b.price_per_kg.toFixed(2) : "");
  const [priceBottle, setPriceBottle] = useState(b ? b.price_per_bottle.toFixed(2) : "");

  const save = useMutation({
    mutationFn: async () => {
      if (!fullName.trim()) throw new Error("Ingresa tu nombre");
      const profile = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          phone: phone.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", account.userId);
      if (profile.error) throw new Error("No pudimos guardar tus datos");
      if (b) {
        const kg = parseDecimal(priceKg);
        const bottle = parseDecimal(priceBottle);
        if (!businessName.trim()) throw new Error("Ingresa el nombre del negocio");
        if (!(kg > 0 && kg <= 100))
          throw new Error("El precio por kilo debe estar entre S/ 0.01 y S/ 100");
        if (!(bottle > 0 && bottle <= 100))
          throw new Error("El precio por botella debe estar entre S/ 0.01 y S/ 100");
        const business = await supabase
          .from("businesses")
          .update({
            name: businessName.trim(),
            address: address.trim(),
            district: district.trim(),
            phone: phone.trim(),
            price_per_kg: Math.round(kg * 100) / 100,
            price_per_bottle: Math.round(bottle * 100) / 100,
            updated_at: new Date().toISOString(),
          })
          .eq("id", account.userId);
        if (business.error) throw new Error("No pudimos guardar los datos del negocio");
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      await queryClient.invalidateQueries({ queryKey: ["businesses"] });
      toast.success("Cambios guardados");
    },
    onError: (e) => toast.error(e.message),
  });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Perfil</h1>
        <p className="mt-1 truncate text-sm text-muted-foreground">{account.email}</p>
      </div>

      <form
        className="space-y-4 rounded-3xl border bg-card p-5"
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Tu nombre completo" id="p-name">
          <Input id="p-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label="Celular" id="p-phone">
          <Input
            id="p-phone"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        {b && (
          <>
            <Field label="Nombre del negocio" id="p-business">
              <Input
                id="p-business"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
              />
            </Field>
            <Field label="Dirección" id="p-address">
              <Input id="p-address" value={address} onChange={(e) => setAddress(e.target.value)} />
            </Field>
            <Field label="Distrito" id="p-district">
              <Input
                id="p-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Pago por kilo (S/)" id="p-kg">
                <Input
                  id="p-kg"
                  inputMode="decimal"
                  value={priceKg}
                  onChange={(e) => setPriceKg(e.target.value)}
                />
              </Field>
              <Field label="Pago por botella (S/)" id="p-bottle">
                <Input
                  id="p-bottle"
                  inputMode="decimal"
                  value={priceBottle}
                  onChange={(e) => setPriceBottle(e.target.value)}
                />
              </Field>
            </div>
          </>
        )}
        <Button
          type="submit"
          disabled={save.isPending}
          className="h-12 w-full rounded-full text-base font-bold"
        >
          Guardar cambios
        </Button>
      </form>

      <Button variant="outline" onClick={signOut} className="h-12 w-full rounded-full text-base">
        <LogOut /> Cerrar sesión
      </Button>
    </div>
  );
}
