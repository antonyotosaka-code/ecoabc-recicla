import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AccountFields, emptyAccountForm, validateAccountForm } from "@/components/account-fields";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { parseDecimal } from "@/lib/format";
import { accountQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/completar-registro")({
  head: () =>
    pageHead("Completa tu registro", "Elige si usarás EcoABC como usuario o como negocio."),
  component: CompleteRegistration,
});

function CompleteRegistration() {
  const { data: account } = useSuspenseQuery(accountQuery());
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    ...emptyAccountForm,
    fullName: account.profile?.full_name ?? "",
  });

  const save = useMutation({
    mutationFn: async () => {
      const business = form.accountType === "business";
      const { error } = await supabase.rpc("register_account", {
        _account_type: form.accountType,
        _full_name: form.fullName,
        _phone: form.phone,
        ...(business
          ? {
              _business_name: form.businessName,
              _address: form.address,
              _district: form.district,
              _price_kg: parseDecimal(form.priceKg),
              _price_bottle: parseDecimal(form.priceBottle),
            }
          : {}),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      void navigate({ to: "/inicio" });
    },
    onError: (e) => toast.error(e.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const invalid = validateAccountForm(form);
    if (invalid) {
      toast.error(invalid);
      return;
    }
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div>
        <h1 className="text-3xl font-extrabold">Completa tu registro</h1>
        <p className="mt-1 text-sm text-muted-foreground">Solo falta saber cómo usarás EcoABC.</p>
      </div>
      <AccountFields value={form} onChange={setForm} />
      <Button
        type="submit"
        disabled={save.isPending}
        className="h-12 w-full rounded-full text-base font-bold"
      >
        Guardar y continuar
      </Button>
    </form>
  );
}
