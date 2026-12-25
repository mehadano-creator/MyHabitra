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
      if (script && window.L) return resolve(window.L);
      if (!script) {
        script = document.createElement("script");
        script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        script.async = true;
        script.dataset.locahomeLeaflet = "true";
        document.body.appendChild(script);
      }
      script.addEventListener("load", () => window.L ? resolve(window.L) : reject(new Error("Leaflet unavailable")), { once: true });
      script.addEventListener("error", reject, { once: true });
    }).catch((error) => {
      leafletPromise = null;
      throw error;
    });
  }
  return leafletPromise;
}

const COPY = {
  ar: {
    loading: "جاري تحميل الخريطة...", empty: "لا توجد إعلانات بإحداثيات حقيقية لعرضها هنا.",
    error: "تعذر تحميل الخريطة. تحقق من الاتصال بالإنترنت.", stay: "سكن",
    details: "عرض السكن", title: "خطط لإقامتك القادمة", subtitle: "اكتشف أماكن الإقامة المتاحة حولك",
    close: "إغلاق الخريطة", count: "إعلان بموقع محدد", explore: "استكشف الإعلانات",
    location: "المغرب وشبه الجزيرة الإيبيرية"
  },
  fr: {
    loading: "Chargement de la carte...", empty: "Aucune annonce avec coordonnées réelles à afficher.",
    error: "La carte n’a pas pu charger. Vérifiez votre connexion.", stay: "Logement",
    details: "Voir le logement", title: "Planifiez votre prochain séjour",
    subtitle: "Explorez les locations disponibles sur la carte", close: "Fermer la carte",
    count: "annonce(s) géolocalisée(s)", explore: "Explorer les logements",
    location: "Maroc et péninsule Ibérique"
  },
  en: {
    loading: "Loading map...", empty: "No listings with real coordinates are available.",
    error: "The map could not load. Check your connection.", stay: "Stay",
    details: "View listing", title: "Plan your next stay",
    subtitle: "Explore available rentals on the map", close: "Close map",
    count: "mapped listing(s)", explore: "Explore rentals",
    location: "Morocco and the Iberian Peninsula"
  }
};

function markerIcon(L, property, price) {
  const colors = {
    Apartment: "#315b86", House: "#a27a42", Villa: "#a35c5c",
    Studio: "#6b8b58", Commercial: "#7b6b9d", Hotel: "#b46d86"
  };
  const type = String(property.property_type || property.type || "");
  const color = colors[type] || "#31a88a";
  const node = document.createElement("div");
  node.className = "locahome-map-pin";
  node.style.setProperty("--pin-accent", color);
  node.innerHTML = '<span class="locahome-map-pin-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="m3.5 10 8.5-7 8.5 7v10.5h-6v-6h-5v6h-6V10Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 10h.01M16 10h.01" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg></span>';
  const label = document.createElement("span");
  label.className = "locahome-map-pin-price";
  label.textContent = price === null || price === undefined || price === "" ? "LocaHome" : String(price);
  node.appendChild(label);
  return L.divIcon({
    className: "locahome-map-marker-shell",
    html: node,
    iconSize: [76, 64],
    iconAnchor: [38, 32]
  });
}

export default function SearchResultsMap({
  properties = [], onSelect, onBoundsChange, onClose, formatPrice, lang = "fr"
}) {
  const nodeRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const hasInitialFitRef = useRef(false);
  const [error, setError] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(true);
  const copy = COPY[lang] || COPY.fr;

  const mapped = properties.filter((property) => {
    if (property.latitude === null || property.latitude === undefined ||
        property.longitude === null || property.longitude === undefined) return false;
    const latitude = Number(property.latitude);
    const longitude = Number(property.longitude);
    return Number.isFinite(latitude) && Number.isFinite(longitude) &&
      latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
  });

  useEffect(() => {
    let active = true;
    loadLeaflet().then((L) => {
      if (!active || !nodeRef.current) return;
      const map = L.map(nodeRef.current, {
        scrollWheelZoom: true,
        zoomControl: false,
        preferCanvas: true
      }).setView([34.1, -7.2], 5.25);

      L.control.zoom({ position: "topright" }).addTo(map);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
        minZoom: 3
      }).addTo(map);

      mapRef.current = map;
      setMapReady(true);
      map.on("moveend", () => {
        const bounds = map.getBounds();
        onBoundsChange?.({
          south: bounds.getSouth(), north: bounds.getNorth(),
          west: bounds.getWest(), east: bounds.getEast()
        });
      });
      window.setTimeout(() => map.invalidateSize(), 120);
    }).catch(() => {
      if (active) setError(copy.error);
    });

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
      const price = formatPrice ? formatPrice(property) : property.price;
      const marker = L.marker(
        [Number(property.latitude), Number(property.longitude)],
        {
          icon: markerIcon(L, property, price),
          keyboard: true,
          title: property.title || copy.stay,
          alt: property.title || copy.stay
        }
      ).addTo(map);

      const popup = document.createElement("div");
      popup.className = "listing-map-popup";
      const photoCandidates = [property.image, ...(Array.isArray(property.images) ? property.images : [])];
      const photoUrl = photoCandidates.find((candidate) => {
        if (typeof candidate !== "string" || !candidate.trim()) return false;
        try {
          return ["http:", "https:"].includes(new URL(candidate, window.location.origin).protocol);
        } catch {
          return false;
        }
      });
      if (photoUrl) {
        const photo = document.createElement("img");
        photo.src = photoUrl;
        photo.alt = property.title || copy.stay;
        photo.loading = "lazy";
        photo.className = "listing-map-popup-photo";
        popup.appendChild(photo);
      }

      const content = document.createElement("div");
      content.className = "listing-map-popup-content";
      const title = document.createElement("strong");
      title.textContent = property.title || copy.stay;
      const location = document.createElement("span");
      location.textContent = [property.city, property.country].filter(Boolean).join(", ");
      const amount = document.createElement("b");
      amount.textContent = String(price ?? "");
      const action = document.createElement("button");
      action.type = "button";
      action.textContent = copy.details;
      action.addEventListener("click", () => onSelect?.(property));
      content.append(title, location, amount, action);
      popup.appendChild(content);
      marker.bindPopup(popup, { closeButton: true, maxWidth: 260 });
      marker.on("click", () => {
        markersRef.current.forEach((other) => {
          other.getElement()?.querySelector(".locahome-map-pin")?.classList.remove("is-selected");
        });
        marker.getElement()?.querySelector(".locahome-map-pin")?.classList.add("is-selected");
      });
      return marker;
    });

    if (mapped.length && !hasInitialFitRef.current) {
      const bounds = L.latLngBounds(mapped.map((property) => [
        Number(property.latitude), Number(property.longitude)
      ]));
      map.fitBounds(bounds.pad(0.18), { maxZoom: 12 });
      hasInitialFitRef.current = true;
    }
  }, [properties, onSelect, formatPrice, lang, mapReady]);

  return (
    <section className="locahome-map-experience" aria-label={copy.title}>
      <div className="locahome-map-topbar">
        <div className="locahome-map-brand">
          <span className="locahome-map-brand-mark">L</span>
          <span>LocaHome</span>
        </div>
        <div className="locahome-map-region">{copy.location}</div>
        <button className="locahome-map-close" type="button" onClick={onClose} aria-label={copy.close}>×</button>
      </div>

      {error && <p className="search-error locahome-map-error" role="alert">{error}</p>}
      <div className="locahome-map-count" aria-live="polite">
        <strong>{mapped.length}</strong><span>{copy.count}</span>
      </div>
      {mapped.length === 0 && !error && <p className="locahome-map-empty">{copy.empty}</p>}
      <div className="search-results-map locahome-map-canvas" ref={nodeRef} aria-label={copy.location}>
        {!mapReady && !error && <span className="map-loading-label">{copy.loading}</span>}
      </div>
      <div className={`locahome-map-sheet ${sheetExpanded ? "is-expanded" : "is-collapsed"}`}>
        <button
          type="button"
          className="locahome-map-sheet-handle"
          onClick={() => setSheetExpanded((value) => !value)}
          aria-label={sheetExpanded ? "Réduire le panneau" : "Développer le panneau"}
        ><span /></button>
        <div className="locahome-map-sheet-content">
          <p className="locahome-map-sheet-eyebrow">LOCAHOME · LOCATION</p>
          <h2>{copy.title}</h2>
          <p>{copy.subtitle}</p>
          <button type="button" className="locahome-map-sheet-action" onClick={onClose}>
            {copy.explore}<span aria-hidden="true"> →</span>
          </button>
        </div>
      </div>
      <div className="locahome-map-attribution">© OpenStreetMap contributors</div>
    </section>
  );
}
