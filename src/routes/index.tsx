import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Banknote, CalendarDays, MapPin, QrCode, Scale, Truck } from "lucide-react";
import { useEffect, useState } from "react";

import acopioImg from "@/assets/centro-acopio-abancay.jpg.asset.json";
import recojoImg from "@/assets/recojo-domicilio-abancay.jpg.asset.json";
import heroImg from "@/assets/vecina-botellas-abancay.jpg.asset.json";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EcoABC — Vende tus botellas PET en Abancay" },
      {
        name: "description",
        content:
          "Recicla botellas PET en Abancay: véndelas en un centro de acopio o pide recojo a domicilio cada sábado, escanea el QR y cobra por Yape, Plin o BCP.",
      },
      { property: "og:title", content: "EcoABC — Vende tus botellas PET en Abancay" },
      {
        property: "og:description",
        content:
          "Recicla botellas PET en Abancay, escanea el QR del centro de acopio y recibe tu pago.",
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
    title: "Junta tus botellas",
    text: "Llévalas a un centro de acopio o pide que pasemos por tu casa. Se pesan o se cuentan.",
  },
  {
    icon: QrCode,
    title: "Escanea el QR",
    text: "Te muestran un código con el monto exacto de tu venta.",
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
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <Button asChild variant="outline" className="rounded-full">
          {signedIn ? <Link to="/inicio">Mi cuenta</Link> : <Link to="/auth">Iniciar sesión</Link>}
        </Button>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16">
        <section className="relative mt-2 grid overflow-hidden rounded-[2rem] bg-primary-deep text-primary-foreground shadow-soft lg:grid-cols-2">
          <div className="relative px-6 py-10 sm:px-12 sm:py-16">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent-foreground">
              <MapPin className="size-3.5" /> Abancay, Apurímac
            </p>
            <h1 className="mt-5 text-5xl font-extrabold leading-[0.95] sm:text-7xl">
              Tus botellas valen <span className="text-accent">dinero.</span>
            </h1>
            <p className="mt-5 max-w-md text-base text-primary-foreground/80 sm:text-lg">
              Vende tus botellas PET en los centros de acopio de Abancay o pide recojo en tu casa.
              Escanea el QR y cobra por Yape, Plin o BCP.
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
          <div className="relative min-h-72 lg:min-h-[32rem]">
            <img
              src={heroImg.url}
              alt="Vecina de Abancay con una bolsa llena de botellas PET para reciclar"
              fetchPriority="high"
              width={1200}
              height={900}
              className="absolute inset-0 size-full object-cover"
            />
            <div className="absolute bottom-4 left-4 rounded-2xl bg-card px-4 py-3 text-card-foreground shadow-soft">
              <p className="text-xs text-muted-foreground">Pago recibido</p>
              <p className="font-display text-2xl font-extrabold text-primary">S/ 3.00</p>
              <p className="text-xs text-muted-foreground">2.5 kg de botellas</p>
            </div>
          </div>
        </section>

        <section className="mt-16">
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

        <section className="mt-16 grid items-center gap-8 lg:grid-cols-2">
          <img
            src={recojoImg.url}
            alt="El camión de EcoABC recoge bolsas de botellas en una casa de Abancay"
            loading="lazy"
            width={1200}
            height={900}
            className="aspect-4/3 w-full rounded-[2rem] object-cover shadow-soft"
          />
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-bold uppercase tracking-wider text-secondary-foreground">
              <Truck className="size-3.5" /> Recojo a domicilio
            </p>
            <h2 className="mt-4 text-3xl font-extrabold sm:text-5xl">
              Pasamos por tu casa cada sábado.
            </h2>
            <p className="mt-3 max-w-lg text-muted-foreground">
              Deja tu dirección en la app y nuestro camión recorre Abancay una vez por semana.
              Pesamos o contamos tus botellas en la puerta y te pagamos con un código QR.
            </p>
            <p className="mt-5 flex items-center gap-2 text-sm font-semibold">
              <CalendarDays className="size-4 text-primary" /> Pide tu recojo hasta el viernes
            </p>
            <Button asChild className="mt-6 h-12 rounded-full px-6 text-base font-bold">
              <Link to="/auth" search={{ modo: "registro" }}>
                Quiero que pasen por mi casa
              </Link>
            </Button>
          </div>
        </section>

        <section className="mt-16 grid overflow-hidden rounded-[2rem] bg-accent text-accent-foreground lg:grid-cols-2">
          <div className="p-6 sm:p-12">
            <h2 className="text-3xl font-extrabold sm:text-5xl">¿Tienes un centro de acopio?</h2>
            <p className="mt-3 max-w-lg text-sm sm:text-base">
              Regístrate como negocio, fija tu precio por kilo o por botella y genera un código QR
              por cada compra. Todo queda en tu historial.
            </p>
            <Button asChild className="mt-6 h-12 rounded-full px-6 text-base font-bold">
              <Link to="/auth" search={{ modo: "registro" }}>
                Registrar mi negocio
              </Link>
            </Button>
          </div>
          <img
            src={acopioImg.url}
            alt="Un centro de acopio pesa una bolsa de botellas mientras la vecina escanea el código QR"
            loading="lazy"
            width={1200}
            height={900}
            className="aspect-4/3 size-full object-cover lg:aspect-auto"
          />
        </section>
      </main>

      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        EcoABC · Reciclaje de botellas PET en Abancay, Perú
      </footer>
    </div>
  );
}
