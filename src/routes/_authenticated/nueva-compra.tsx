import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field } from "@/components/account-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { calcAmount, money, parseDecimal, type PricingMode } from "@/lib/format";
import { accountQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/nueva-compra")({
  head: () => pageHead("Nueva compra", "Genera un código QR para comprar botellas PET."),
  beforeLoad: async ({ context }) => {
    const account = await context.queryClient.ensureQueryData(accountQuery());
    if (account.role !== "business") throw redirect({ to: "/inicio" });
  },
  component: NewPurchase,
});

const modes: { id: PricingMode; label: string }[] = [
  { id: "kg", label: "Por kilo" },
  { id: "bottle", label: "Por botella" },
];

function NewPurchase() {
  const { data: account } = useSuspenseQuery(accountQuery());
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [mode, setMode] = useState<PricingMode>("kg");
  const [quantity, setQuantity] = useState("");

  const price =
    mode === "kg"
      ? (account.business?.price_per_kg ?? 0)
      : (account.business?.price_per_bottle ?? 0);
  const qty = parseDecimal(quantity);
  const total = qty > 0 ? calcAmount(qty, price) : 0;

  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("create_purchase", {
        _mode: mode,
        _quantity: qty,
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (purchase) => {
      await queryClient.invalidateQueries({ queryKey: ["purchases"] });
      void navigate({ to: "/compra/$id", params: { id: purchase.id } });
    },
    onError: (e) => toast.error(e.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!(qty > 0)) {
      toast.error(mode === "kg" ? "Ingresa el peso en kilos" : "Ingresa cuántas botellas son");
      return;
    }
    if (mode === "bottle" && !Number.isInteger(qty)) {
      toast.error("La cantidad de botellas debe ser un número entero");
      return;
    }
    create.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div>
        <h1 className="text-3xl font-extrabold">Nueva compra</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pesa o cuenta las botellas y genera el código QR.
        </p>
      </div>

      <div className="grid grid-cols-2 rounded-full bg-muted p-1 text-sm font-semibold">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            onClick={() => {
              setMode(m.id);
              setQuantity("");
            }}
            className={cn(
              "cursor-pointer rounded-full py-2.5",
              mode === m.id ? "bg-card shadow-xs" : "text-muted-foreground",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <Field label={mode === "kg" ? "Peso (kg)" : "Cantidad de botellas"} id="quantity">
        <Input
          id="quantity"
          inputMode={mode === "kg" ? "decimal" : "numeric"}
          placeholder={mode === "kg" ? "Ej. 2.5" : "Ej. 24"}
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="h-14 text-2xl font-bold"
        />
      </Field>

      <div className="rounded-3xl border bg-card p-5">
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>Tu precio</span>
          <span>
            {money(price)} por {mode === "kg" ? "kilo" : "botella"}
          </span>
        </div>
        <div className="mt-2 flex items-end justify-between">
          <span className="font-semibold">Total a pagar</span>
          <span className="font-display text-4xl font-extrabold text-primary">{money(total)}</span>
        </div>
      </div>

      <Button
        type="submit"
        disabled={create.isPending}
        className="h-12 w-full rounded-full text-base font-bold"
      >
        Generar código QR
      </Button>
    </form>
  );
}
