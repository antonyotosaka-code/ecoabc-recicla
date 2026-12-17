declare global {
  interface Window {
    __ecoabcMapsReady?: () => void;
    gm_authFailure?: () => void;
  }
}

let loading: Promise<typeof google.maps> | null = null;

/** Loads Google Maps once, in the browser only. Call it from an effect. */
export function loadGoogleMaps(): Promise<typeof google.maps> {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const key = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"] as
      | string
      | undefined;
    const channel = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID"] as
      | string
      | undefined;
    if (!key) {
      loading = null;
      reject(new Error("El mapa no está configurado"));
      return;
    }
    window.__ecoabcMapsReady = () => resolve(google.maps);
    window.gm_authFailure = () => window.dispatchEvent(new Event("ecoabc-map-error"));
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${key}&loading=async&callback=__ecoabcMapsReady&channel=${channel ?? ""}&language=es&region=PE`;
    script.async = true;
    script.onerror = () => {
      loading = null;
      reject(new Error("No pudimos cargar el mapa"));
    };
    document.head.append(script);
  });
  return loading;
}
