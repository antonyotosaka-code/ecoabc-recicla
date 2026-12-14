import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Banknote, QrCode, Scale, Store } from "lucide-react";
import { useEffect, useState } from "react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EcoABC — Vende tus botellas PET y cobra por Yape, Plin o BCP" },
      {
        name: "description",
        content:
          "Lleva tus botellas PET a un centro de acopio, escanea el código QR y recibe tu pago. Regístrate como usuario o como negocio.",
      },
      { property: "og:title", content: "EcoABC — Vende tus botellas PET" },
      {
        property: "og:description",
        content: "Recicla botellas PET, escanea el QR del centro de acopio y recibe tu pago.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const steps = [
  {
    icon: Scale,
    title: "Lleva tus botellas",
    text: "Entrégalas en un centro de acopio. Las pesan o las cuentan.",
  },
  {
    icon: QrCode,
    title: "Escanea el QR",
    text: "El negocio genera un código con el monto de tu venta.",
  },
  {
    icon: Banknote,
    title: "Recibe tu pago",
    text: "Te pagan por Yape, Plin, BCP u otro medio que elijas.",
  },
];

function Index() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <Logo />
        {signedIn ? (
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/inicio">Mi cuenta</Link>
          </Button>
        ) : (
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/auth">Iniciar sesión</Link>
          </Button>
        )}
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-16">
        <section className="relative mt-2 overflow-hidden rounded-[2rem] bg-primary-deep px-6 py-12 text-primary-foreground shadow-soft sm:px-12 sm:py-20">
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-16 size-56 rounded-full bg-accent/90"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-24 right-10 size-48 rounded-full border-[18px] border-primary"
          />
          <div className="relative max-w-xl">
            <p className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent-foreground">
              Reciclaje de botellas PET
            </p>
            <h1 className="mt-5 text-5xl font-extrabold leading-[0.95] sm:text-7xl">
              Tus botellas valen <span className="text-accent">dinero.</span>
            </h1>
            <p className="mt-5 max-w-md text-base text-primary-foreground/80 sm:text-lg">
              Véndelas en un centro de acopio, escanea su código QR y cobra por Yape, Plin o BCP.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                asChild
                className="h-12 rounded-full bg-accent px-6 text-base font-bold text-accent-foreground hover:bg-accent/90"
              >
                <Link to="/auth" search={{ modo: "registro" }}>
                  Crear mi cuenta <ArrowRight />
                </Link>
              </Button>
              <Button
                asChild
                variant="ghost"
                className="h-12 rounded-full border border-primary-foreground/30 px-6 text-base text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              >
                <Link to="/auth">Ya tengo cuenta</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-3xl font-extrabold sm:text-4xl">Así funciona</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-3xl border bg-card p-6">
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary">
                    <s.icon className="size-5" />
                  </span>
                  <span className="font-display text-4xl font-extrabold text-border">{i + 1}</span>
                </div>
                <h3 className="mt-4 text-xl font-bold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-14 grid gap-6 rounded-[2rem] bg-accent p-6 text-accent-foreground sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-10">
          <div className="min-w-0">
            <Store className="size-8" />
            <h2 className="mt-3 text-3xl font-extrabold">¿Tienes un centro de acopio?</h2>
            <p className="mt-2 max-w-lg text-sm sm:text-base">
              Regístrate como negocio, fija tu precio por kilo o por botella y genera un código QR
              por cada compra. Todo queda en tu historial.
            </p>
          </div>
          <Button asChild className="h-12 rounded-full px-6 text-base font-bold">
            <Link to="/auth" search={{ modo: "registro" }}>
              Registrar mi negocio
            </Link>
          </Button>
        </section>
      </main>

      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        EcoABC · Reciclaje de botellas PET
      </footer>
    </div>
  );
}
