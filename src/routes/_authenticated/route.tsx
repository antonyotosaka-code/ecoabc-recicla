import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { Bell, History, Home, MapPin, PlusCircle, QrCode, Truck, User } from "lucide-react";

import { Logo } from "@/components/logo";
import { supabase } from "@/integrations/supabase/client";
import { useNotificationsRealtime } from "@/hooks/use-notifications";
import { accountQuery, notificationsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth", search: { redirect: location.href } });
    let account = await context.queryClient.ensureQueryData(accountQuery());
    if (account.userId !== data.user.id)
      account = await context.queryClient.fetchQuery(accountQuery());
    const onboarding = location.pathname === "/completar-registro";
    if (!account.role && !onboarding) throw redirect({ to: "/completar-registro" });
    if (account.role && onboarding) throw redirect({ to: "/inicio" });
  },
  component: Shell,
});

const userNav = [
  { to: "/inicio", label: "Inicio", icon: Home },
  { to: "/escanear", label: "Escanear", icon: QrCode },
  { to: "/recojo", label: "Recojo", icon: Truck },
  { to: "/centros", label: "Centros", icon: MapPin },
  { to: "/historial", label: "Historial", icon: History },
  { to: "/perfil", label: "Perfil", icon: User },
] as const;

const businessNav = [
  { to: "/inicio", label: "Inicio", icon: Home },
  { to: "/nueva-compra", label: "Comprar", icon: PlusCircle },
  { to: "/historial", label: "Historial", icon: History },
  { to: "/perfil", label: "Perfil", icon: User },
] as const;

const collectorNav = [
  { to: "/inicio", label: "Inicio", icon: Home },
  { to: "/recojos", label: "Recojos", icon: Truck },
  { to: "/nueva-compra", label: "Comprar", icon: PlusCircle },
  { to: "/historial", label: "Historial", icon: History },
  { to: "/perfil", label: "Perfil", icon: User },
] as const;

function Shell() {
  const { data: account } = useSuspenseQuery(accountQuery());
  const { data: notifications } = useQuery(notificationsQuery());
  useNotificationsRealtime(account.userId);
  const unread = notifications?.filter((n) => !n.read_at).length ?? 0;
  const nav = account.collector
    ? collectorNav
    : account.role === "business"
      ? businessNav
      : account.role === "user"
        ? userNav
        : [];

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <Link to="/inicio" aria-label="EcoABC, inicio">
            <Logo />
          </Link>
          {account.role && (
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
                {account.admin
                  ? "Administrador"
                  : account.collector
                    ? "Equipo EcoABC"
                    : account.role === "business"
                      ? "Negocio"
                      : "Usuario"}
              </span>
              <Link
                to="/notificaciones"
                aria-label={
                  unread > 0 ? `Notificaciones, ${unread} sin leer` : "Notificaciones"
                }
                className="relative grid size-9 place-items-center rounded-full text-foreground hover:bg-secondary"
                activeProps={{ className: "bg-secondary text-primary" }}
              >
                <Bell className="size-5" />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid min-w-4.5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-4.5 text-destructive-foreground">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-6">
        <Outlet />
      </main>

      {nav.length > 0 && (
        <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-20 border-t bg-card">
          <ul className="mx-auto flex max-w-xl">
            {nav.map((item) => (
              <li key={item.to} className="flex-1">
                <Link
                  to={item.to}
                  className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium text-muted-foreground"
                  activeProps={{ className: "text-primary font-bold" }}
                >
                  <item.icon className="size-5" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
