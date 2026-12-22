import { useEffect, useRef, useState } from "react";

let leafletPromise;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletPromise) {
    leafletPromise = new Promise((resolve, reject) => {
      if (!document.querySelector("link[data-locahome-leaflet]")) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        link.dataset.locahomeLeaflet = "true";
        document.head.appendChild(link);
      }
      let script = document.querySelector("script[data-locahome-leaflet]");
      if (!script) {
        script = document.createElement("script");
        script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        script.async = true;
        script.dataset.locahomeLeaflet = "true";
        document.body.appendChild(script);
      }
      script.addEventListener("load", () => resolve(window.L), { once: true });
      script.addEventListener("error", reject, { once: true });
    });
  }
  return leafletPromise;
}

export default function SearchResultsMap({ properties = [], onSelect, onBoundsChange, formatPrice, lang = "fr" }) {
  const nodeRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const hasInitialFitRef = useRef(false);
  const [error, setError] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const copy = lang === "ar"
    ? { loading: "جاري تحميل الخريطة...", empty: "لا توجد إعلانات بموقع محدد لعرضها على الخريطة.", error: "تعذر تحميل الخريطة. تحقق من الاتصال." }
    : lang === "en"
      ? { loading: "Loading map...", empty: "No listings with mapped locations are available.", error: "The map could not load. Check your connection." }
      : { loading: "Chargement de la carte...", empty: "Aucune annonce avec emplacement défini à afficher.", error: "La carte n’a pas pu être chargée. Vérifiez votre connexion." };
  const mapped = properties.filter((p) => Number.isFinite(Number(p.latitude)) && Number.isFinite(Number(p.longitude)) && p.latitude !== null && p.longitude !== null);

  useEffect(() => {
    let active = true;
    loadLeaflet().then((L) => {
      if (!active || !nodeRef.current) return;
      const map = L.map(nodeRef.current, { scrollWheelZoom: false }).setView([31.9, -6.3], 5.5);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 18
      }).addTo(map);
      mapRef.current = map;
      setMapReady(true);
      map.on("moveend", () => {
        const bounds = map.getBounds();
        onBoundsChange?.({
          south: bounds.getSouth(),
          north: bounds.getNorth(),
          west: bounds.getWest(),
          east: bounds.getEast()
        });
      });
      setTimeout(() => map.invalidateSize(), 80);
    }).catch(() => { if (active) setError(copy.error); });
    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const L = window.L;
    if (!map || !L) return;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = mapped.map((property) => {
      const marker = L.marker([Number(property.latitude), Number(property.longitude)]).addTo(map);
      const price = formatPrice ? formatPrice(property) : property.price;
      const popup = document.createElement("div");
      popup.className = "listing-map-popup";
      const title = document.createElement("strong");
      title.textContent = property.title || (lang === "ar" ? "إقامة" : lang === "en" ? "Stay" : "Logement");
      const location = document.createElement("span");
      location.textContent = property.city || "";
      const amount = document.createElement("b");
      amount.textContent = String(price ?? "");
      const action = document.createElement("button");
      action.type = "button";
      action.textContent = lang === "ar" ? "عرض التفاصيل" : lang === "en" ? "View details" : "Voir le logement";
      action.addEventListener("click", () => onSelect?.(property));
      popup.append(title, location, amount, action);
      marker.bindPopup(popup);
      return marker;
    });
    if (mapped.length && !hasInitialFitRef.current) {
      const bounds = L.latLngBounds(mapped.map((p) => [Number(p.latitude), Number(p.longitude)]));
      map.fitBounds(bounds.pad(0.16), { maxZoom: 13 });
      hasInitialFitRef.current = true;
    }
  }, [properties, onSelect, formatPrice, lang, mapReady]);

  return (
    <div className="search-results-map-wrap">
      {error && <p className="search-error" role="alert">{error}</p>}
      {mapped.length === 0 && <p className="map-empty-note">{copy.empty}</p>}
      <div className="search-results-map" ref={nodeRef} aria-label={lang === "ar" ? "خريطة الإعلانات" : lang === "en" ? "Listing map" : "Carte des annonces"}>
        {!error && <span className="map-loading-label">{copy.loading}</span>}
      </div>
      <p className="map-attribution-note">© OpenStreetMap</p>
    </div>
  );
}
