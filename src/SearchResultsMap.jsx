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
  const copy = ({
    ar: { loading: "جاري تحميل الخريطة...", empty: "لا توجد إعلانات بموقع محدد لعرضها على الخريطة.", error: "تعذر تحميل الخريطة. تحقق من الاتصال.", stay: "إقامة", details: "عرض التفاصيل", map: "خريطة الإعلانات" },
    en: { loading: "Loading map...", empty: "No listings with mapped locations are available.", error: "The map could not load. Check your connection.", stay: "Stay", details: "View details", map: "Listing map" },
    fr: { loading: "Chargement de la carte...", empty: "Aucune annonce avec emplacement défini à afficher.", error: "La carte n’a pas pu être chargée. Vérifiez votre connexion.", stay: "Logement", details: "Voir le logement", map: "Carte des annonces" },
    de: { loading: "Karte wird geladen...", empty: "Keine Angebote mit Kartenstandort verfügbar.", error: "Die Karte konnte nicht geladen werden. Prüfen Sie Ihre Verbindung.", stay: "Unterkunft", details: "Details anzeigen", map: "Angebotskarte" },
    es: { loading: "Cargando el mapa...", empty: "No hay alojamientos con ubicación disponible en el mapa.", error: "No se pudo cargar el mapa. Comprueba tu conexión.", stay: "Alojamiento", details: "Ver detalles", map: "Mapa de alojamientos" },
    it: { loading: "Caricamento della mappa...", empty: "Nessun alloggio con posizione disponibile sulla mappa.", error: "Impossibile caricare la mappa. Controlla la connessione.", stay: "Alloggio", details: "Visualizza dettagli", map: "Mappa degli alloggi" }
  })[lang] || {
    loading: "Chargement de la carte...", empty: "Aucune annonce avec emplacement défini à afficher.", error: "La carte n’a pas pu être chargée. Vérifiez votre connexion.", stay: "Logement", details: "Voir le logement", map: "Carte des annonces"
  };
  const mapped = properties.filter((p) => {
    if (p.latitude === null || p.latitude === undefined || p.longitude === null || p.longitude === undefined) return false;
    const latitude = Number(p.latitude);
    const longitude = Number(p.longitude);
    return Number.isFinite(latitude) && Number.isFinite(longitude)
      && latitude >= -90 && latitude <= 90
      && longitude >= -180 && longitude <= 180
      && p.location_verified === true;
  });

  useEffect(() => {
    let active = true;
    loadLeaflet().then((L) => {
      if (!active || !nodeRef.current) return;
      const map = L.map(nodeRef.current, { scrollWheelZoom: false, zoomControl: false }).setView([31.9, -6.3], 5.5);
      L.control.zoom({ position: "topright" }).addTo(map);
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
      const price = formatPrice ? formatPrice(property) : property.price;
      const markerLabel = document.createElement("span");
      markerLabel.className = "locahome-map-price-marker";
      markerLabel.textContent = price === null || price === undefined || price === ""
        ? copy.stay
        : String(price);
      const marker = L.marker([Number(property.latitude), Number(property.longitude)], {
        icon: L.divIcon({
          className: "locahome-map-marker-shell",
          html: markerLabel,
          iconSize: [1, 1],
          iconAnchor: [0, 0]
        }),
        keyboard: true,
        title: property.title || copy.stay,
        alt: property.title || copy.stay
      }).addTo(map);
      const popup = document.createElement("div");
      popup.className = "listing-map-popup";
      const photoCandidates = [
        property.image,
        ...(Array.isArray(property.images) ? property.images : [])
      ];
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
        markersRef.current.forEach((otherMarker) => {
          const otherElement = otherMarker.getElement()?.querySelector(".locahome-map-price-marker");
          otherElement?.classList.remove("is-selected");
        });
        marker.getElement()?.querySelector(".locahome-map-price-marker")?.classList.add("is-selected");
      });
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
      <div className="search-results-map-summary" aria-live="polite">
        <strong>{mapped.length}</strong>
        <span>{lang === "ar" ? "عقار بموقع موثّق على الخريطة" : lang === "en" ? "rentals with verified map locations" : "locations vérifiées sur la carte"}</span>
      </div>
      {mapped.length === 0 && <p className="map-empty-note">{copy.empty}</p>}
      <div className="search-results-map" ref={nodeRef} aria-label={copy.map}>
        {!error && <span className="map-loading-label">{copy.loading}</span>}
      </div>
      <p className="map-attribution-note">© OpenStreetMap</p>
    </div>
  );
}
