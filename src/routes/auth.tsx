import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  AccountFields,
  emptyAccountForm,
  Field,
  validateAccountForm,
} from "@/components/account-fields";
import authImg from "@/assets/vecina-botellas-abancay.jpg.asset.json";
import { GoogleButton } from "@/components/google-button";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { parseDecimal } from "@/lib/format";
import { pageHead } from "@/lib/seo";

type Mode = "registro" | "recuperar";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string; modo?: Mode } => {
    const r = s["redirect"];
    const m = s["modo"];
    return {
      ...(typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? { redirect: r } : {}),
      ...(m === "registro" || m === "recuperar" ? { modo: m } : {}),
    };
  },
  head: () =>
    pageHead(
      "Iniciar sesión o registrarse",
      "Entra a EcoABC o crea tu cuenta de usuario o negocio.",
    ),
  component: AuthPage,
});

function loginError(message: string): string {
  if (message.includes("Invalid login credentials")) return "Correo o contraseña incorrectos";
  if (message.includes("Email not confirmed"))
    return "Confirma tu correo antes de entrar. Revisa tu bandeja.";
  return "No pudimos iniciar sesión. Inténtalo otra vez.";
}

function AuthPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const mode = search.modo ?? "login";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [form, setForm] = useState(emptyAccountForm);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<{ email: string; kind: "confirm" | "reset" } | null>(null);

  const enter = () => {
    if (search.redirect) router.history.push(search.redirect);
    else void router.navigate({ to: "/inicio" });
  };

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) enter();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const mail = email.trim().toLowerCase();
    if (!mail) {
      toast.error("Ingresa tu correo");
      return;
    }
    setBusy(true);
    try {
      if (mode === "recuperar") {
        const { error } = await supabase.auth.resetPasswordForEmail(mail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) {
          toast.error("No pudimos enviar el correo. Inténtalo otra vez.");
          return;
        }
        setSentTo({ email: mail, kind: "reset" });
        return;
      }
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
        if (error) {
          toast.error(loginError(error.message));
          return;
        }
        enter();
        return;
      }
      const invalid = validateAccountForm(form);
      if (invalid) {
        toast.error(invalid);
        return;
      }
      if (password.length < 8) {
        toast.error("La contraseña debe tener al menos 8 caracteres");
        return;
      }
      const business = form.accountType === "business";
      const { data, error } = await supabase.auth.signUp({
        email: mail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth`,
          data: {
            account_type: form.accountType,
            full_name: form.fullName.trim(),
            phone: form.phone.trim(),
            ...(business
              ? {
                  business_name: form.businessName.trim(),
                  address: form.address.trim(),
                  district: form.district.trim(),
                  price_per_kg: String(parseDecimal(form.priceKg)),
                  price_per_bottle: String(parseDecimal(form.priceBottle)),
                }
              : {}),
          },
        },
      });
      if (error) {
        toast.error(
          error.message.includes("Password")
            ? "Elige una contraseña más segura"
            : "No pudimos crear tu cuenta. Inténtalo otra vez.",
        );
        return;
      }
      if (data.user && data.user.identities?.length === 0) {
        {
          toast.error("Ese correo ya tiene una cuenta. Inicia sesión.");
          return;
        }
      }
      if (data.session) enter();
      else setSentTo({ email: mail, kind: "confirm" });
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === "login"
      ? "Hola de nuevo"
      : mode === "registro"
        ? "Crea tu cuenta"
        : "Recupera tu contraseña";

  return (
    <div className="min-h-screen bg-background px-4 py-8 lg:pr-[50vw]">
      <img
        src={authImg.url}
        alt="Vecina de Abancay con una bolsa de botellas PET"
        width={1200}
        height={900}
        className="fixed inset-y-0 right-0 hidden h-full w-1/2 object-cover object-[35%_center] lg:block"
      />
      <div className="mx-auto max-w-md">
        <Link to="/" aria-label="EcoABC, ir al inicio">
          <Logo />
        </Link>

        {sentTo ? (
          <div className="mt-8 rounded-3xl border bg-card p-6 text-center">
            <MailCheck className="mx-auto size-10 text-primary" />
            <h1 className="mt-3 text-2xl font-extrabold">Revisa tu correo</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {sentTo.kind === "confirm"
                ? `Enviamos un enlace a ${sentTo.email}. Ábrelo para confirmar tu cuenta y entrar.`
                : `Si ${sentTo.email} tiene una cuenta, recibirá un enlace para cambiar la contraseña.`}
            </p>
            <Button asChild variant="outline" className="mt-5 rounded-full">
              <Link to="/auth" onClick={() => setSentTo(null)}>
                Volver a iniciar sesión
              </Link>
            </Button>
          </div>
        ) : (
          <div className="mt-8 rounded-3xl border bg-card p-6 shadow-soft">
            <h1 className="text-3xl font-extrabold">{title}</h1>

            {mode !== "recuperar" && (
              <div className="mt-5 grid grid-cols-2 rounded-full bg-muted p-1 text-sm font-semibold">
                <Link
                  to="/auth"
                  search={search.redirect ? { redirect: search.redirect } : {}}
                  className={`rounded-full py-2 text-center ${mode === "login" ? "bg-card shadow-xs" : "text-muted-foreground"}`}
                >
                  Iniciar sesión
                </Link>
                <Link
                  to="/auth"
                  search={{
                    modo: "registro",
                    ...(search.redirect ? { redirect: search.redirect } : {}),
                  }}
                  className={`rounded-full py-2 text-center ${mode === "registro" ? "bg-card shadow-xs" : "text-muted-foreground"}`}
                >
                  Registrarme
                </Link>
              </div>
            )}

            <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
              {mode === "registro" && <AccountFields value={form} onChange={setForm} />}
              <Field label="Correo" id="email">
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              {mode !== "recuperar" && (
                <Field label="Contraseña" id="password">
                  <Input
                    id="password"
                    type="password"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
              )}
              <Button
                type="submit"
                disabled={busy}
                className="h-12 w-full rounded-full text-base font-bold"
              >
                {mode === "login"
                  ? "Entrar"
                  : mode === "registro"
                    ? "Crear cuenta"
                    : "Enviar enlace"}
              </Button>
            </form>

            {mode === "login" && (
              <Link
                to="/auth"
                search={{ modo: "recuperar" }}
                className="mt-3 block text-center text-sm text-primary underline-offset-4 hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            )}
            {mode === "recuperar" && (
              <Link
                to="/auth"
                className="mt-3 block text-center text-sm text-primary underline-offset-4 hover:underline"
              >
                Volver a iniciar sesión
              </Link>
            )}

            {mode !== "recuperar" && (
              <>
                <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="h-px flex-1 bg-border" />o
                  <span className="h-px flex-1 bg-border" />
                </div>
                <GoogleButton onSignedIn={enter} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
