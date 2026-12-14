import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="rounded-2xl border bg-card p-6 text-center">
      <h1 className="text-xl font-bold">No pudimos cargar esta pantalla</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {error instanceof Error ? error.message : "Inténtalo otra vez en un momento."}
      </p>
      <Button
        className="mt-4 rounded-full"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Intentar de nuevo
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="rounded-2xl border bg-card p-6 text-center">
      <h1 className="text-xl font-bold">No encontramos esta compra</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Puede que no sea tuya o que ya no exista.
      </p>
      <Button asChild className="mt-4 rounded-full">
        <Link to="/inicio">Volver al inicio</Link>
      </Button>
    </div>
  );
}
