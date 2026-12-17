import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";

import { pickupStatusLabel, type PickupStatus } from "@/lib/format";
import { pickupPhotoQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

const tone: Record<PickupStatus, string> = {
  requested: "bg-muted text-muted-foreground",
  scheduled: "bg-secondary text-secondary-foreground",
  on_the_way: "bg-accent text-accent-foreground",
  collected: "bg-primary/10 text-primary",
  cancelled: "bg-destructive/10 text-destructive",
};

export function PickupStatusBadge({ status }: { status: PickupStatus }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tone[status],
      )}
    >
      {pickupStatusLabel(status)}
    </span>
  );
}

const steps: { status: PickupStatus; label: string }[] = [
  { status: "requested", label: "Pendiente" },
  { status: "scheduled", label: "Programado" },
  { status: "on_the_way", label: "En camino" },
  { status: "collected", label: "Recogido" },
];

/** Where the pickup is on its way from requested to collected. */
export function PickupSteps({ status }: { status: PickupStatus }) {
  const current = steps.findIndex((s) => s.status === status);
  return (
    <ol className="grid grid-cols-4 gap-1" aria-label="Estado del recojo">
      {steps.map((step, i) => {
        const done = i <= current;
        return (
          <li
            key={step.status}
            aria-current={i === current ? "step" : undefined}
            className="min-w-0 text-center"
          >
            <span
              className={cn(
                "mx-auto grid size-7 place-items-center rounded-full text-xs font-bold",
                done
                  ? "bg-accent text-accent-foreground"
                  : "bg-primary-foreground/15 text-primary-foreground/70",
              )}
            >
              {i < current ? <Check className="size-4" /> : i + 1}
            </span>
            <span
              className={cn(
                "mt-1 block truncate text-[11px]",
                done ? "font-bold" : "text-primary-foreground/70",
              )}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Private photo of the bottles, shown through a temporary link. */
export function PickupPhoto({ path, className }: { path: string; className?: string }) {
  const { data: url } = useQuery(pickupPhotoQuery(path));
  if (!url) return <div className={cn("animate-pulse rounded-2xl bg-muted", className)} />;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="block">
      <img
        src={url}
        alt="Foto de las botellas a recoger"
        loading="lazy"
        className={cn("rounded-2xl object-cover", className)}
      />
    </a>
  );
}
