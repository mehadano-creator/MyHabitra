import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../supabase";

const MOROCCO_BOUNDS = [[20.2, -17.8], [36.8, -0.4]];
const MOROCCO_CENTER = [31.7917, -7.0926];

function formatPrice(value, currency = "MAD") {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0)) + " " + currency;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function markerIcon(L, label, { clustered = false, active = false } = {}) {
  const html = clustered
    ? `<span class="lh-map-cluster">${escapeHtml(label)}</span>`
    : `<span class="lh-map-price${active ? " is-active" : ""}">${escapeHtml(label)}</span>`;
  return L.divIcon({
    className: "lh-map-icon",
    html,
    iconSize: clustered ? [44, 44] : null,
    iconAnchor: clustered ? [22, 22] : [0, 18]
  });
}

export default function PropertyMap({ properties, onSelect, language = "fr" }) {
  const copy = {
    fr: {
      eyebrow: "EXPLOREZ LA CARTE", title: "Trouvez votre séjour sur la carte",
      description: "Explorez les locations, comparez les prix et ouvrez chaque annonce directement sur la carte.",
      count: "locations", empty: "Aucune location géolocalisée pour cette sélection.",
      error: "La carte Jawg est indisponible. Vérifiez le jeton configuré pour le site.",
      all: "Toutes les villes", reset: "Voir tout le Maroc", hint: "Zoomez et déplacez la carte pour explorer"
    },
    en: {
      eyebrow: "EXPLORE THE MAP", title: "Find your stay on the map",
      description: "Explore rentals, compare prices and open any listing directly from the map.",
      count: "rentals", empty: "No mapped rentals for this selection.",
      error: "The Jawg map is unavailable. Check the map token configured for this site.",
      all: "All cities", reset: "View all Morocco", hint: "Zoom and move the map to explore"
    },
    ar: {
      eyebrow: "استكشف الخريطة", title: "اعثر على إقامتك عبر الخريطة",
      description: "اكتشف أماكن الإقامة وقارن الأسعار وافتح أي إعلان مباشرة من الخريطة.",
      count: "إعلانات", empty: "لا توجد إعلانات محددة الموقع لهذا الاختيار.",
      error: "خريطة Jawg غير متاحة. تحقق من رمز الخريطة المُعدّ للموقع.",
      all: "جميع المدن", reset: "عرض المغرب كاملاً", hint: "قرّب وحرّك الخريطة لاكتشاف الأماكن"
    }
  };
  const t = copy[language] || copy.fr;
  const mapElement = useRef(null);
  const mapInstance = useRef(null);
  const markerLayer = useRef(null);
  const selectRef = useRef(onSelect);
  const [points, setPoints] = useState([]);
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [error, setError] = useState("");
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => { selectRef.current = onSelect; }, [onSelect]);

  useEffect(() => {
    let active = true;
    async function loadPoints() {
      setError("");
      if (!supabase || !properties?.length) {
        setPoints([]);
        return;
      }
      const ids = properties.map(item => Number(item.id)).filter(Number.isSafeInteger);
      if (!ids.length) {
        setPoints([]);
        return;
      }
      const { data, error: requestError } = await supabase.rpc(
        "get_public_property_map_points",
        { p_property_ids: ids }
      );
      if (!active) return;
      if (requestError) {
        setError(t.error);
        setPoints([]);
        return;
      }
      const byId = new Map(properties.map(property => [String(property.id), property]));
      const safePoints = (data || [])
        .map(point => ({
          ...point,
          latitude: Number(point.latitude),
          longitude: Number(point.longitude),
          property: byId.get(String(point.property_id))
        }))
        .filter(point => point.property
          && Number.isFinite(point.latitude)
          && Number.isFinite(point.longitude)
          && point.latitude >= MOROCCO_BOUNDS[0][0]
          && point.latitude <= MOROCCO_BOUNDS[1][0]
          && point.longitude >= MOROCCO_BOUNDS[0][1]
          && point.longitude <= MOROCCO_BOUNDS[1][1]);
      setPoints(safePoints);
    }
    loadPoints();
    return () => { active = false; };
  }, [properties, language, t.error]);

  useEffect(() => {
    let cancelled = false;
    let retryTimer;
    let attempts = 0;

    const initializeMap = () => {
      if (cancelled || !mapElement.current || mapInstance.current) return;
      const L = window.L;
      if (!L) {
        attempts += 1;
        if (attempts < 50) retryTimer = window.setTimeout(initializeMap, 100);
        else setError(t.error);
        return;
      }

      const token = import.meta.env.VITE_JAWG_ACCESS_TOKEN;
      if (!token) {
        setError(t.error);
        return;
      }

      const map = L.map(mapElement.current, {
        zoomControl: false,
        scrollWheelZoom: true,
        minZoom: 4,
        maxZoom: 18,
        maxBounds: MOROCCO_BOUNDS,
        maxBoundsViscosity: 0.82,
        preferCanvas: true
      }).setView(MOROCCO_CENTER, 5);

      const tiles = L.tileLayer(`https://tile.jawg.io/jawg-streets/{z}/{x}/{y}{r}.png?access-token=${encodeURIComponent(token)}`, {
        maxZoom: 22,
        updateWhenIdle: true,
        keepBuffer: 3,
        attribution: '<a href="https://jawg.io" target="_blank" rel="noopener">© Jawg Maps</a> · © OpenStreetMap contributors'
      }).addTo(map);

      tiles.on("tileerror", () => {
        if (!cancelled) setError(t.error);
      });
      L.control.zoom({ position: "bottomright" }).addTo(map);
      markerLayer.current = L.layerGroup().addTo(map);
      mapInstance.current = map;
      setMapReady(true);

      const resizeMap = () => {
        if (!cancelled && mapInstance.current === map) map.invalidateSize({ pan: false });
      };
      window.addEventListener("resize", resizeMap);
      map.once("unload", () => window.removeEventListener("resize", resizeMap));
      window.setTimeout(resizeMap, 160);
    };

    initializeMap();
    return () => {
      cancelled = true;
      window.clearTimeout(retryTimer);
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
        markerLayer.current = null;
      }
    };
  }, [t.error]);

  const cities = useMemo(() => [...new Set(
    points.map(point => String(point.property.city || "").trim()).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, language)), [points, language]);

  const visiblePoints = useMemo(() => selectedCity
    ? points.filter(point => String(point.property.city || "").trim() === selectedCity)
    : points, [points, selectedCity]);

  useEffect(() => {
    const map = mapInstance.current;
    const L = window.L;
    if (!map || !L || !selectedCity || !visiblePoints.length) return;
    map.fitBounds(
      L.latLngBounds(visiblePoints.map(point => [point.latitude, point.longitude])).pad(0.22),
      { maxZoom: 12, animate: true }
    );
  }, [selectedCity, visiblePoints, mapReady]);

  useEffect(() => {
    const map = mapInstance.current;
    const L = window.L;
    const layer = markerLayer.current;
    if (!map || !L || !layer) return undefined;

    const refreshMarkers = () => {
      layer.clearLayers();
      if (!visiblePoints.length) return;
      const buckets = new Map();
      for (const point of visiblePoints) {
        const pixel = map.latLngToContainerPoint([point.latitude, point.longitude]);
        const key = `${Math.floor(pixel.x / 58)}:${Math.floor(pixel.y / 58)}`;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(point);
      }
      for (const group of buckets.values()) {
        if (group.length > 1) {
          const center = L.latLng(
            group.reduce((sum, point) => sum + point.latitude, 0) / group.length,
            group.reduce((sum, point) => sum + point.longitude, 0) / group.length
          );
          L.marker(center, {
            icon: markerIcon(L, group.length, { clustered: true }),
            keyboard: true,
            title: `${group.length} locations`
          }).on("click", () => {
            const bounds = L.latLngBounds(group.map(point => [point.latitude, point.longitude]));
            map.fitBounds(bounds.pad(0.55), { maxZoom: 15, animate: true });
          }).addTo(layer);
        } else {
          const point = group[0];
          const id = String(point.property.id);
          L.marker([point.latitude, point.longitude], {
            icon: markerIcon(L, formatPrice(point.property.price, point.property.currency), {
              active: selectedPropertyId === id
            }),
            keyboard: true,
            title: point.property.title || "LocaHome rental",
            riseOnHover: true,
            riseOffset: 250
          }).on("click", () => {
            setSelectedPropertyId(id);
            selectRef.current?.(point.property);
          }).addTo(layer);
        }
      }
    };
    map.on("moveend zoomend", refreshMarkers);
    refreshMarkers();
    return () => map.off("moveend zoomend", refreshMarkers);
  }, [visiblePoints, mapReady, selectedPropertyId]);

  function resetMap() {
    setSelectedCity("");
    setSelectedPropertyId("");
    if (!mapInstance.current) return;
    mapInstance.current.fitBounds(MOROCCO_BOUNDS, { padding: [18, 18], animate: true });
  }

  return (
    <section className="property-map-section">
      <div className="lh-map-heading">
        <div>
          <span className="eyebrow">{t.eyebrow}</span>
          <h2>{t.title}</h2>
          <p>{t.description}</p>
        </div>
        <span className="map-count">{visiblePoints.length} {t.count}</span>
      </div>
      {cities.length > 0 && (
        <div className="lh-map-cities" aria-label={t.all}>
          <button type="button" className={!selectedCity ? "active" : ""} onClick={() => setSelectedCity("")}>{t.all}</button>
          {cities.map(city => {
            const cityCount = points.filter(point => String(point.property.city || "").trim() === city).length;
            return (
              <button type="button" key={city} className={selectedCity === city ? "active" : ""} onClick={() => setSelectedCity(city)}>
                {city}<span className="lh-city-count">{cityCount}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="lh-map-shell">
        <div ref={mapElement} className="lh-map-canvas" role="application" aria-label={t.title} />
        <div className="lh-map-hint">{t.hint}</div>
        <button type="button" className="lh-map-reset" onClick={resetMap}>⌖ <span>{t.reset}</span></button>
        {!visiblePoints.length && <div className="lh-map-empty">{t.empty}</div>}
      </div>
      {error && <p className="map-error" role="status">{error}</p>}
    </section>
  );
}
