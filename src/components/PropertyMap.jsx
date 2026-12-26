import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../supabase";

const MOROCCO_BOUNDS = [[20.2, -17.8], [36.8, -0.4]];
const MOROCCO_CENTER = [31.7917, -7.0926];

/** Unified visual outline used in the first approved LocaHome map design. */
const MOROCCO_UNIFIED_OUTLINE = [
  [35.92, -5.92], [35.72, -5.36], [35.28, -4.95], [35.12, -4.42],
  [35.18, -3.95], [35.08, -3.05], [34.78, -2.52], [34.95, -1.72],
  [33.92, -1.05], [32.12, -1.45], [30.75, -2.05], [29.55, -3.05],
  [28.72, -4.15], [27.72, -5.15], [27.68, -8.67], [26.95, -9.35],
  [25.72, -10.05], [24.45, -11.10], [23.15, -12.18], [21.85, -13.25],
  [20.82, -14.55], [20.78, -16.95], [21.45, -17.05], [22.35, -16.35],
  [23.45, -15.35], [24.55, -14.35], [25.75, -13.55], [26.75, -12.85],
  [27.45, -12.15], [28.10, -11.45], [28.55, -10.55], [29.02, -9.72],
  [29.28, -8.72], [29.65, -7.65], [30.18, -6.62], [31.02, -5.82],
  [31.85, -5.42], [32.72, -5.25], [33.55, -5.42], [34.28, -5.62],
  [35.05, -5.78], [35.92, -5.92]
];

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
      description: "Explorez les locations autour de vous, comparez les prix et ouvrez chaque annonce en un instant.",
      count: "locations vérifiées", empty: "Aucune location géolocalisée pour cette sélection.",
      error: "La carte est momentanément indisponible.", all: "Toutes les villes",
      reset: "Recentrer", zoom: "Utilisez la carte pour explorer les environs",
      attribution: "© Esri, Maxar, Earthstar Geographics"
    },
    en: {
      eyebrow: "EXPLORE THE MAP", title: "Find your stay on the map",
      description: "Explore nearby rentals, compare prices and open any listing in a tap.",
      count: "verified rentals", empty: "No mapped rentals for this selection.",
      error: "The map is temporarily unavailable.", all: "All cities",
      reset: "Reset map", zoom: "Move the map to explore nearby places",
      attribution: "© Esri, Maxar, Earthstar Geographics"
    },
    ar: {
      eyebrow: "استكشف الخريطة", title: "اعثر على إقامتك عبر الخريطة",
      description: "اكتشف أماكن الإقامة القريبة، وقارن الأسعار، وافتح أي إعلان بسهولة.",
      count: "إيجارات موثّقة", empty: "لا توجد إعلانات محددة الموقع لهذا الاختيار.",
      error: "الخريطة غير متاحة مؤقتاً.", all: "جميع المدن",
      reset: "إعادة ضبط الخريطة", zoom: "حرّك الخريطة لاكتشاف الأماكن القريبة",
      attribution: "© Esri, Maxar, Earthstar Geographics"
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

    const initializeMap = () => {
      if (cancelled || !mapElement.current || mapInstance.current) return;
      const L = window.L;
      // Leaflet is loaded from a deferred CDN script; wait briefly if React mounts first.
      if (!L) {
        retryTimer = window.setTimeout(initializeMap, 100);
        return;
      }

      const map = L.map(mapElement.current, {
        zoomControl: false,
        scrollWheelZoom: true,
        minZoom: 4,
        maxZoom: 18,
        maxBounds: MOROCCO_BOUNDS,
        maxBoundsViscosity: 0.72
      }).setView(MOROCCO_CENTER, 5);

      // Restore the original LocaHome satellite map.
      // Keep the full Morocco view unified, including the southern regions.
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 19,
        attribution: '&copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community'
      }).addTo(map);

      // Restore the first approved LocaHome map treatment: one continuous
      // Morocco silhouette, including the southern regions, over the map.
      L.polygon(MOROCCO_UNIFIED_OUTLINE, {
        color: "#168f76",
        weight: 2.5,
        opacity: 0.9,
        fillColor: "#31c6a0",
        fillOpacity: 0.13,
        interactive: false,
        lineJoin: "round"
      }).addTo(map).bringToFront();

      L.control.zoom({ position: "bottomright" }).addTo(map);
      markerLayer.current = L.layerGroup().addTo(map);
      mapInstance.current = map;
      setMapReady(true);
      window.setTimeout(() => {
        if (!cancelled && mapInstance.current === map) map.invalidateSize();
      }, 120);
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
  }, []);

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

      // Rebuild clusters from the current viewport so markers never duplicate.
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
          L.marker(center, { icon: markerIcon(L, group.length, { clustered: true }), keyboard: true,
            title: `${group.length} locations` })
            .on("click", () => {
              const bounds = L.latLngBounds(group.map(point => [point.latitude, point.longitude]));
              map.fitBounds(bounds.pad(0.55), { maxZoom: 15, animate: true });
            })
            .addTo(layer);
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
        <div className="lh-map-hint">{language === "ar" ? "قرّب وحرّك الخريطة لاكتشاف الأماكن" : language === "en" ? "Zoom and move the map to explore" : "Zoomez et déplacez la carte pour explorer"}</div>
        <button type="button" className="lh-map-reset" onClick={resetMap}>⌖ <span>{language === "ar" ? "عرض المغرب كاملاً" : language === "en" ? "View all Morocco" : "Voir tout le Maroc"}</span></button>
        {!visiblePoints.length && <div className="lh-map-empty">{t.empty}</div>}
      </div>
      {error && <p className="map-error" role="status">{error}</p>}
    </section>
  );
}
