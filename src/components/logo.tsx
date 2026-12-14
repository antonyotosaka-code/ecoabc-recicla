import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("size-8", className)}>
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path d="M27 10h10v6l4 7v25a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6V23l4-7z" className="fill-accent" />
      <rect x="23" y="30" width="18" height="10" className="fill-primary" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-display text-xl font-extrabold tracking-tight text-foreground">
        Eco<span className="text-primary">ABC</span>
      </span>
    </span>
  );
}
