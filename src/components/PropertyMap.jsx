import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../supabase";

const MOROCCO_BOUNDS = [[-17.8, 20.2], [-0.4, 36.8]];
const MOROCCO_CENTER = [-7.0926, 31.7917];

function formatPrice(value, currency = "MAD") {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0)) + " " + currency;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function makeMarker(label, clustered = false) {
  const element = document.createElement("button");
  element.type = "button";
  element.className = clustered ? "lh-map-cluster" : "lh-map-price";
  element.innerHTML = escapeHtml(label);
  element.setAttribute("aria-label", clustered ? `${label} annonces regroupées` : `Location ${label}`);
  return element;
}

export default function PropertyMap({ properties, onSelect, language = "fr" }) {
  const copy = {
    fr: {
      eyebrow: "EXPLOREZ LA CARTE", title: "Trouvez votre séjour sur la carte",
      description: "Explorez les locations autour de vous, comparez les prix et ouvrez chaque annonce en un instant.",
      count: "locations vérifiées", empty: "Aucune location géolocalisée pour cette sélection.",
      error: "La carte Mapbox est indisponible. Vérifiez le jeton Mapbox configuré pour le site.",
      all: "Toutes les villes", reset: "Recentrer", zoom: "Déplacez la carte pour explorer les environs"
    },
    en: {
      eyebrow: "EXPLORE THE MAP", title: "Find your stay on the map",
      description: "Explore nearby rentals, compare prices and open any listing in a tap.",
      count: "verified rentals", empty: "No mapped rentals for this selection.",
      error: "The Mapbox map is unavailable. Check the Mapbox token configured for this site.",
      all: "All cities", reset: "Reset map", zoom: "Move the map to explore nearby places"
    },
    ar: {
      eyebrow: "استكشف الخريطة", title: "اعثر على إقامتك عبر الخريطة",
      description: "اكتشف أماكن الإقامة القريبة، وقارن الأسعار، وافتح أي إعلان بسهولة.",
      count: "إيجارات موثّقة", empty: "لا توجد إعلانات محددة الموقع لهذا الاختيار.",
      error: "خريطة Mapbox غير متاحة. تحقق من إعداد رمز Mapbox للموقع.",
      all: "جميع المدن", reset: "إعادة ضبط الخريطة", zoom: "حرّك الخريطة لاكتشاف الأماكن القريبة"
    }
  };
  const t = copy[language] || copy.fr;
  const mapElement = useRef(null);
  const mapInstance = useRef(null);
  const markersRef = useRef([]);
  const selectRef = useRef(onSelect);
  const [points, setPoints] = useState([]);
  const [selectedCity, setSelectedCity] = useState("");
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
          && point.latitude >= MOROCCO_BOUNDS[0][1]
          && point.latitude <= MOROCCO_BOUNDS[1][1]
          && point.longitude >= MOROCCO_BOUNDS[0][0]
          && point.longitude <= MOROCCO_BOUNDS[1][0]);
      setPoints(safePoints);
    }
    loadPoints();
    return () => { active = false; };
  }, [properties, language, t.error]);

  useEffect(() => {
    let cancelled = false;
    let retryTimer;
    let map;

    const initializeMap = () => {
      if (cancelled || !mapElement.current || mapInstance.current) return;
      const mapboxgl = window.mapboxgl;
      const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
      if (!mapboxgl) {
        retryTimer = window.setTimeout(initializeMap, 100);
        return;
      }
      if (!token) {
        setError(t.error);
        return;
      }

      mapboxgl.accessToken = token;
      map = new mapboxgl.Map({
        container: mapElement.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: MOROCCO_CENTER,
        zoom: 5,
        minZoom: 4,
        maxZoom: 18,
        maxBounds: MOROCCO_BOUNDS,
        attributionControl: true,
        cooperativeGestures: true
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");
      map.addControl(new mapboxgl.FullscreenControl(), "top-right");
      map.on("load", () => {
        if (cancelled) return;
        mapInstance.current = map;
        setMapReady(true);
      });
      map.on("error", event => {
        if (event?.error?.status === 401 || event?.error?.status === 403) setError(t.error);
      });
    };

    initializeMap();
    return () => {
      cancelled = true;
      window.clearTimeout(retryTimer);
      markersRef.current.forEach(marker => marker.remove());
      markersRef.current = [];
      if (map) map.remove();
      mapInstance.current = null;
      setMapReady(false);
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
    const mapboxgl = window.mapboxgl;
    if (!map || !mapboxgl || !mapReady) return undefined;

    markersRef.current.forEach(marker => marker.remove());
    markersRef.current = [];
    if (!visiblePoints.length) return undefined;

    const groups = new Map();
    for (const point of visiblePoints) {
      const pixel = map.project([point.longitude, point.latitude]);
      const key = `${Math.floor(pixel.x / 58)}:${Math.floor(pixel.y / 58)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(point);
    }

    for (const group of groups.values()) {
      if (group.length > 1) {
        const center = [
          group.reduce((sum, point) => sum + point.longitude, 0) / group.length,
          group.reduce((sum, point) => sum + point.latitude, 0) / group.length
        ];
        const marker = new mapboxgl.Marker({ element: makeMarker(group.length, true), anchor: "center" })
          .setLngLat(center)
          .addTo(map);
        marker.getElement().addEventListener("click", () => {
          const bounds = new mapboxgl.LngLatBounds();
          group.forEach(point => bounds.extend([point.longitude, point.latitude]));
          map.fitBounds(bounds, { padding: 90, maxZoom: 15, duration: 600 });
        });
        markersRef.current.push(marker);
      } else {
        const point = group[0];
        const marker = new mapboxgl.Marker({ element: makeMarker(formatPrice(point.property.price, point.property.currency)) })
          .setLngLat([point.longitude, point.latitude])
          .addTo(map);
        marker.getElement().addEventListener("click", () => selectRef.current?.(point.property));
        markersRef.current.push(marker);
      }
    }
    return () => {
      markersRef.current.forEach(marker => marker.remove());
      markersRef.current = [];
    };
  }, [visiblePoints, mapReady]);

  function resetMap() {
    const map = mapInstance.current;
    if (!map) return;
    if (visiblePoints.length) {
      const bounds = new window.mapboxgl.LngLatBounds();
      visiblePoints.forEach(point => bounds.extend([point.longitude, point.latitude]));
      map.fitBounds(bounds, { padding: 70, maxZoom: 11, duration: 600 });
    } else {
      map.flyTo({ center: MOROCCO_CENTER, zoom: 5, duration: 700 });
    }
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
          {cities.map(city => (
            <button type="button" key={city} className={selectedCity === city ? "active" : ""} onClick={() => setSelectedCity(city)}>{city}</button>
          ))}
        </div>
      )}
      <div className="lh-map-shell">
        <div ref={mapElement} className="lh-map-canvas" role="application" aria-label={t.title} />
        <div className="lh-map-hint">{t.zoom}</div>
        <button type="button" className="lh-map-reset" onClick={resetMap}>◎ <span>{t.reset}</span></button>
        {!visiblePoints.length && <div className="lh-map-empty">{t.empty}</div>}
      </div>
      {error && <p className="map-error" role="status">{error}</p>}
    </section>
  );
}
