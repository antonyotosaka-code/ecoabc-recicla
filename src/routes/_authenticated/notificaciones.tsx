import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useEffect } from "react";

import { EmptyState } from "@/components/purchase-row";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";
import { notificationsQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notificaciones")({
  head: () => pageHead("Notificaciones", "Avisos sobre el estado de tus recojos a domicilio."),
  loader: ({ context }) => context.queryClient.ensureQueryData(notificationsQuery()),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Notifications,
});

function Notifications() {
  const { data: notifications } = useSuspenseQuery(notificationsQuery());
  const queryClient = useQueryClient();

  // New notices stay highlighted while the page is open and count as read once the user leaves.
  useEffect(() => {
    void supabase.rpc("mark_notifications_read");
    return () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    };
  }, [queryClient]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">Notificaciones</h1>
        <p className="mt-1 text-sm text-muted-foreground">Avisos sobre tus recojos a domicilio.</p>
      </div>
      {notifications.length === 0 ? (
        <EmptyState
          title="Sin avisos por ahora"
          text="Aquí te avisaremos cuando cambie el estado de un recojo."
        />
      ) : (
        <ul className="space-y-3">
          {notifications.map((n) => (
            <li
              key={n.id}
              className={cn(
                "grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border bg-card p-4",
                !n.read_at && "border-primary bg-secondary",
              )}
            >
              <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
                <Bell className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="font-semibold">{n.title}</p>
                <p className="text-sm text-muted-foreground">{n.body}</p>
                <p className="mt-1 text-xs text-muted-foreground">{formatDate(n.created_at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
