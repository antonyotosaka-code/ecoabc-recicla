import { useEffect, useRef, useState } from "react";

import { ABANCAY_CENTER } from "@/lib/format";
import { loadGoogleMaps } from "@/lib/google-maps";

export type MapPoint = { id: string; lat: number; lng: number; label: string; title: string };

/** Map with one numbered pin per pickup request. */
export function PickupsMap({
  points,
  onSelect,
}: {
  points: MapPoint[];
  onSelect: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const fail = () => setFailed(true);
    window.addEventListener("ecoabc-map-error", fail);
    loadGoogleMaps()
      .then((maps) => {
        if (!alive || !box.current) return;
        mapRef.current = new maps.Map(box.current, {
          center: ABANCAY_CENTER,
          zoom: 14,
          clickableIcons: false,
          streetViewControl: false,
          mapTypeControl: false,
          gestureHandling: "cooperative",
        });
        setReady(true);
      })
      .catch(fail);
    return () => {
      alive = false;
      window.removeEventListener("ecoabc-map-error", fail);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const markers = points.map((p) => {
      const marker = new google.maps.Marker({
        map,
        position: { lat: p.lat, lng: p.lng },
        label: p.label,
        title: p.title,
      });
      marker.addListener("click", () => onSelectRef.current(p.id));
      return marker;
    });
    const first = points[0];
    if (points.length > 1) {
      const bounds = new google.maps.LatLngBounds();
      for (const p of points) bounds.extend({ lat: p.lat, lng: p.lng });
      map.fitBounds(bounds, 48);
    } else if (first) {
      map.setCenter({ lat: first.lat, lng: first.lng });
      map.setZoom(16);
    }
    return () => {
      for (const m of markers) {
        google.maps.event.clearInstanceListeners(m);
        m.setMap(null);
      }
    };
  }, [ready, points]);

  if (failed)
    return (
      <p className="rounded-2xl border border-dashed bg-card/60 p-4 text-sm text-muted-foreground">
        El mapa no está disponible en este momento. La lista de abajo sigue completa.
      </p>
    );

  return (
    <div
      ref={box}
      role="application"
      aria-label="Mapa de solicitudes de recojo"
      className="h-80 w-full overflow-hidden rounded-3xl border bg-muted"
    />
  );
}
