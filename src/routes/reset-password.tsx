import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field } from "@/components/account-fields";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/reset-password")({
  head: () =>
    pageHead("Cambiar contraseña", "Elige una nueva contraseña para tu cuenta de EcoABC."),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const recovery = window.location.hash.includes("type=recovery");
    void supabase.auth.getSession().then(({ data }) => {
      setState(data.session || recovery ? "ready" : "invalid");
    });
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("La contraseña debe tener al menos 8 caracteres");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("No pudimos cambiar tu contraseña. Pide un enlace nuevo.");
      return;
    }
    toast.success("Contraseña actualizada");
    void navigate({ to: "/inicio" });
  }

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md">
        <Link to="/" aria-label="EcoABC, ir al inicio">
          <Logo />
        </Link>
        <div className="mt-8 rounded-3xl border bg-card p-6 shadow-soft">
          <h1 className="text-3xl font-extrabold">Nueva contraseña</h1>
          {state === "invalid" ? (
            <>
              <p className="mt-3 text-sm text-muted-foreground">
                Este enlace ya no es válido. Pide uno nuevo.
              </p>
              <Button asChild className="mt-5 rounded-full">
                <Link to="/auth" search={{ modo: "recuperar" }}>
                  Pedir otro enlace
                </Link>
              </Button>
            </>
          ) : (
            <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
              <Field label="Nueva contraseña" id="new-password">
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
              <Button
                type="submit"
                disabled={busy || state === "checking"}
                className="h-12 w-full rounded-full text-base font-bold"
              >
                Guardar contraseña
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
