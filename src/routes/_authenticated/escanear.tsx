import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { lazy, Suspense, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field } from "@/components/account-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { extractCode, money, PAYMENT_METHODS, quantityLabel } from "@/lib/format";
import { accountQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

const QrScanner = lazy(() => import("@/components/qr-scanner"));

export const Route = createFileRoute("/_authenticated/escanear")({
  validateSearch: (s: Record<string, unknown>): { codigo?: string } => {
    const code = typeof s["codigo"] === "string" ? extractCode(s["codigo"]) : null;
    return code ? { codigo: code } : {};
  },
  head: () =>
    pageHead("Escanear QR", "Escanea el código QR del centro de acopio para cobrar tus botellas."),
  beforeLoad: async ({ context }) => {
    const account = await context.queryClient.ensureQueryData(accountQuery());
    if (account.role !== "user") throw redirect({ to: "/inicio" });
  },
  component: ScanPage,
});

function ScanPage() {
  const { codigo } = Route.useSearch();
  const navigate = Route.useNavigate();
  const setCode = (code: string | null) =>
    void navigate({ to: ".", search: code ? { codigo: code } : {} });
  return codigo ? <Claim code={codigo} onBack={() => setCode(null)} /> : <Scan onCode={setCode} />;
}

function Scan({ onCode }: { onCode: (code: string) => void }) {
  const [typed, setTyped] = useState("");
  const [cameraFailed, setCameraFailed] = useState(false);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const code = extractCode(typed);
    if (!code) {
      toast.error("El código tiene 8 letras y números");
      return;
    }
    onCode(code);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">Escanear QR</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Apunta la cámara al código que te muestra el negocio.
        </p>
      </div>

      <div className="aspect-square overflow-hidden rounded-3xl border bg-primary-deep">
        {cameraFailed ? (
          <div className="grid h-full place-items-center p-6 text-center text-sm text-primary-foreground/80">
            No pudimos usar la cámara. Permite el acceso o escribe el código abajo.
          </div>
        ) : (
          <Suspense fallback={null}>
            <QrScanner
              onText={(text) => {
                const code = extractCode(text);
                if (code) onCode(code);
              }}
              onError={() => setCameraFailed(true)}
            />
          </Suspense>
        )}
      </div>

      <form onSubmit={onSubmit} className="space-y-3 rounded-3xl border bg-card p-5" noValidate>
        <Field label="O escribe el código" id="code">
          <Input
            id="code"
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={12}
            placeholder="ABCD2345"
            value={typed}
            onChange={(e) => setTyped(e.target.value.toUpperCase())}
            className="h-12 text-center font-display text-xl font-bold tracking-[0.2em]"
          />
        </Field>
        <Button type="submit" variant="outline" className="h-11 w-full rounded-full font-bold">
          Continuar
        </Button>
      </form>
    </div>
  );
}

function Claim({ code, onBack }: { code: string; onBack: () => void }) {
  const { data: account } = useSuspenseQuery(accountQuery());
  const queryClient = useQueryClient();
  const navigate = Route.useNavigate();
  const [method, setMethod] = useState<string>(account.profile?.payout_method ?? "yape");
  const [payAccount, setPayAccount] = useState(
    account.profile?.payout_account ?? account.profile?.phone ?? "",
  );

  const preview = useQuery({
    queryKey: ["purchase-preview", code],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_purchase_preview", { _code: code });
      if (error) throw new Error(error.message);
      return data[0] ?? null;
    },
  });

  const claim = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("claim_purchase", {
        _code: code,
        _payment_method: method,
        _payment_account: payAccount,
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (purchase) => {
      await queryClient.invalidateQueries();
      toast.success("¡Listo! El negocio ya ve dónde pagarte");
      void navigate({ to: "/compra/$id", params: { id: purchase.id } });
    },
    onError: (e) => toast.error(e.message),
  });

  if (preview.isPending)
    return <p className="text-sm text-muted-foreground">Buscando el código…</p>;

  const p = preview.data;
  if (!p || p.status !== "pending") {
    return (
      <div className="rounded-3xl border bg-card p-6 text-center">
        <h1 className="text-2xl font-extrabold">
          {p ? "Este código ya fue usado" : "No encontramos ese código"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Pide al negocio que genere un código nuevo.
        </p>
        <Button onClick={onBack} className="mt-5 rounded-full">
          Escanear otro
        </Button>
      </div>
    );
  }

  const hint = PAYMENT_METHODS.find((m) => m.id === method)?.hint ?? "";

  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!payAccount.trim()) {
          toast.error("Ingresa dónde quieres recibir tu pago");
          return;
        }
        claim.mutate();
      }}
    >
      <div>
        <p className="text-sm text-muted-foreground">Código {p.code}</p>
        <h1 className="text-3xl font-extrabold">{p.business_name}</h1>
      </div>

      <section className="rounded-3xl bg-primary-deep p-5 text-primary-foreground shadow-soft">
        <p className="text-sm text-primary-foreground/70">Vas a cobrar</p>
        <p className="font-display text-5xl font-extrabold">{money(p.amount)}</p>
        <p className="mt-1 text-sm text-primary-foreground/80">
          {quantityLabel(p.pricing_mode, p.quantity)} × {money(p.unit_price)}
        </p>
      </section>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">¿Por dónde quieres que te paguen?</legend>
        <div className="grid grid-cols-4 gap-2">
          {PAYMENT_METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={method === m.id}
              onClick={() => setMethod(m.id)}
              className={cn(
                "cursor-pointer rounded-2xl border-2 bg-card py-3 text-sm font-bold",
                method === m.id ? "border-primary bg-secondary" : "border-border",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </fieldset>

      <Field label={hint} id="payAccount">
        <Input
          id="payAccount"
          value={payAccount}
          onChange={(e) => setPayAccount(e.target.value)}
          className="h-12 text-lg"
        />
      </Field>

      <Button
        type="submit"
        disabled={claim.isPending}
        className="h-12 w-full rounded-full text-base font-bold"
      >
        Cobrar {money(p.amount)}
      </Button>
      <Button type="button" variant="ghost" onClick={onBack} className="w-full rounded-full">
        Cancelar
      </Button>
    </form>
  );
}
