import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";

const bounds = { west: -17.5, east: -0.5, south: 20.5, north: 36.5 };
const mercatorY = latitude => Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI / 180) / 2));
const price = (value, currency) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0)) + " " + (currency || "MAD");

export default function PropertyMap({ properties, onSelect, language = "fr" }) {
  const copy = {
    fr: { eyebrow: "EXPLOREZ LA CARTE", title: "Les locations, en un coup d’œil", description: "Les marqueurs affichent uniquement les emplacements validés, avec une précision réduite pour protéger la vie privée.", count: "emplacements vérifiés", mapTitle: "Carte des locations LocaHome au Maroc", empty: "Les logements avec emplacement vérifié apparaîtront ici.", error: "La carte des emplacements vérifiés est indisponible.", allCities: "Toutes les villes", cities: "Villes avec annonces" },
    en: { eyebrow: "EXPLORE THE MAP", title: "Rentals at a glance", description: "Markers show verified locations only, with reduced precision to protect privacy.", count: "verified locations", mapTitle: "LocaHome rental map in Morocco", empty: "Rentals with verified locations will appear here.", error: "The verified locations map is unavailable.", allCities: "All cities", cities: "Cities with listings" },
    ar: { eyebrow: "استكشف الخريطة", title: "الإيجارات بنظرة واحدة", description: "تعرض العلامات المواقع التي تم التحقق منها فقط مع تقليل الدقة لحماية الخصوصية.", count: "مواقع موثّقة", mapTitle: "خريطة إيجارات لوكا هوم في المغرب", empty: "ستظهر هنا المساكن ذات المواقع الموثّقة.", error: "خريطة المواقع الموثّقة غير متاحة.", allCities: "جميع المدن", cities: "مدن بها إعلانات" }
  };
  const t = copy[language] || copy.fr;
  const [points, setPoints] = useState([]);
  const [error, setError] = useState("");
  const [selectedCity, setSelectedCity] = useState("");

  useEffect(() => {
    let live = true;
    async function loadPoints() {
      setError("");
      if (!supabase || !properties.length) {
        setPoints([]);
        setSelectedCity("");
        return;
      }
      const ids = properties.map(item => Number(item.id)).filter(Number.isSafeInteger);
      if (!ids.length) {
        setPoints([]);
        setSelectedCity("");
        return;
      }
      const { data, error: mapError } = await supabase.rpc("get_public_property_map_points", { p_property_ids: ids });
      if (!live) return;
      if (mapError) {
        setError(t.error);
        setPoints([]);
        return;
      }
      const byId = new Map(properties.map(property => [String(property.id), property]));
      const validPoints = (data || [])
        .map(point => ({ ...point, property: byId.get(String(point.property_id)) }))
        .filter(point => point.property && Number.isFinite(Number(point.latitude)) && Number.isFinite(Number(point.longitude))
          && Number(point.latitude) >= bounds.south && Number(point.latitude) <= bounds.north
          && Number(point.longitude) >= bounds.west && Number(point.longitude) <= bounds.east);
      setPoints(validPoints);
      setSelectedCity(current => validPoints.some(point => String(point.property.city || "").trim() === current) ? current : "");
    }
    loadPoints();
    return () => { live = false; };
  }, [properties, language]);

  const cities = useMemo(() => [...new Set(points.map(point => String(point.property.city || "").trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, language)), [points, language]);
  const visiblePoints = useMemo(() => selectedCity
    ? points.filter(point => String(point.property.city || "").trim() === selectedCity)
    : points, [points, selectedCity]);
  const northY = mercatorY(bounds.north);
  const southY = mercatorY(bounds.south);

  return <section className="property-map-section">
    <div className="section-top">
      <div><span className="eyebrow">{t.eyebrow}</span><h2>{t.title}</h2><p>{t.description}</p></div>
      <span className="map-count">{points.length} {t.count}</span>
    </div>
    {cities.length > 0 && <div className="map-city-filter" aria-label={t.cities}>
      <button type="button" className={!selectedCity ? "map-city-chip selected" : "map-city-chip"} onClick={() => setSelectedCity("")}>{t.allCities}</button>
      {cities.map(city => <button type="button" key={city} className={selectedCity === city ? "map-city-chip selected" : "map-city-chip"} onClick={() => setSelectedCity(city)}>{city}</button>)}
    </div>}
    <div className="property-map">
      <iframe title={t.mapTitle} src="https://www.openstreetmap.org/export/embed.html?bbox=-17.5%2C20.5%2C-0.5%2C36.5&layer=mapnik" loading="lazy" referrerPolicy="no-referrer" />
      <div className="map-markers">{visiblePoints.map(point => {
        const longitude = Number(point.longitude);
        const latitude = Number(point.latitude);
        const x = (longitude - bounds.west) / (bounds.east - bounds.west) * 100;
        const y = (northY - mercatorY(latitude)) / (northY - southY) * 100;
        return <button type="button" key={point.property_id} className="map-price-marker" style={{ left: x + "%", top: y + "%" }}
          aria-label={`${point.property.title || "Rental"} — ${price(point.property.price, point.property.currency)}`}
          onClick={() => onSelect(point.property)}>{price(point.property.price, point.property.currency)}</button>;
      })}</div>
      {!visiblePoints.length && <div className="map-empty-note">{selectedCity ? t.empty : t.empty}</div>}
    </div>
    {error && <p className="map-error" role="status">{error}</p>}
  </section>;
}
