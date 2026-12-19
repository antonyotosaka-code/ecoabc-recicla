import { LocateFixed } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ABANCAY_CENTER } from "@/lib/format";
import { loadGoogleMaps } from "@/lib/google-maps";

export type LatLng = { lat: number; lng: number };

/** Map of Abancay where the user taps or drags the pin to mark the exact house. */
export function LocationPicker({
  value,
  onChange,
}: {
  value: LatLng | null;
  onChange: (next: LatLng) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const fail = () => setFailed(true);
    window.addEventListener("ecoabc-map-error", fail);
    loadGoogleMaps()
      .then((maps) => {
        if (!alive || !box.current) return;
        const map = new maps.Map(box.current, {
          center: ABANCAY_CENTER,
          zoom: 14,
          clickableIcons: false,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
          gestureHandling: "cooperative",
        });
        const marker = new maps.Marker({ map, draggable: true, visible: false });
        map.addListener("click", (e: google.maps.MapMouseEvent) => {
          if (e.latLng) onChangeRef.current({ lat: e.latLng.lat(), lng: e.latLng.lng() });
        });
        marker.addListener("dragend", () => {
          const p = marker.getPosition();
          if (p) onChangeRef.current({ lat: p.lat(), lng: p.lng() });
        });
        mapRef.current = map;
        markerRef.current = marker;
        setReady(true);
      })
      .catch(fail);
    return () => {
      alive = false;
      window.removeEventListener("ecoabc-map-error", fail);
    };
  }, []);

  useEffect(() => {
    if (!ready || !value) return;
    markerRef.current?.setPosition(value);
    markerRef.current?.setVisible(true);
    mapRef.current?.panTo(value);
  }, [ready, value]);

  function locate() {
    if (!("geolocation" in navigator)) return void toast.error("Tu celular no comparte ubicación");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChangeRef.current({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        mapRef.current?.setZoom(17);
      },
      () => toast.error("No pudimos obtener tu ubicación. Márcala tocando el mapa."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="space-y-2">
      {failed ? (
        <p className="rounded-2xl border border-dashed bg-card/60 p-4 text-sm text-muted-foreground">
          El mapa no está disponible en este momento. Puedes usar tu ubicación actual o continuar
          solo con tu dirección.
        </p>
      ) : (
        <div
          ref={box}
          role="application"
          aria-label="Mapa para marcar tu ubicación"
          className="h-64 w-full overflow-hidden rounded-2xl border bg-muted"
        />
      )}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="min-w-0 text-xs text-muted-foreground">
          {value
            ? "Ubicación marcada. Arrastra el pin si necesitas ajustarla."
            : failed
              ? "Aún no marcaste tu ubicación."
              : "Toca el mapa para marcar tu casa."}
        </p>
        <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={locate}>
          <LocateFixed /> Usar mi ubicación
        </Button>
      </div>
    </div>
  );
}
