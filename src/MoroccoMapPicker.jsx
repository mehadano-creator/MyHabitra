import { useEffect, useRef, useState } from "react";

const CITIES = [
  ["Casablanca", 33.5731, -7.5898], ["Rabat", 34.0209, -6.8416],
  ["Marrakech", 31.6295, -7.9811], ["Fès", 34.0181, -5.0078],
  ["Meknès", 33.8935, -5.5473], ["Tanger", 35.7595, -5.8340],
  ["Agadir", 30.4278, -9.5981], ["Oujda", 34.6814, -1.9086],
  ["Tétouan", 35.5889, -5.3626], ["Essaouira", 31.5085, -9.7595],
  ["El Jadida", 33.2316, -8.5007], ["Béni Mellal", 32.3373, -6.3498],
  ["Nador", 35.1681, -2.9335], ["Kenitra", 34.2610, -6.5802],
  ["Laâyoune", 27.1536, -13.2033], ["Dakhla", 23.6848, -15.9570]
];

export default function MoroccoMapPicker({ value, onChange, lang = "fr", country = "Morocco" }) {
  const mapNode = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [loadingAddress, setLoadingAddress] = useState(false);
  const [error, setError] = useState("");
  const copy = ({
    ar: { label:"حدد الموقع الدقيق للعقار على الخريطة", hint:"اختار المدينة ثم اضغط على موقع العقار بالضبط. تحديد الموقع إجباري للنشر.", chooseCity:"اختر مدينة", jumpCity:"انتقل إلى مدينة...", loading:"جاري تحميل الخريطة...", noPoint:"لم يتم تحديد نقطة بعد", finding:"تحديد المدينة...", manualCity:"حدد المدينة يدوياً إذا لم تظهر تلقائياً.", mapError:"تعذر تحميل الخريطة. تحقق من الاتصال بالإنترنت." },
    en: { label:"Pin the exact property location on the map", hint:"Choose a city, then tap the exact property location. A pin is required to publish.", chooseCity:"Choose a city", jumpCity:"Jump to a city...", loading:"Loading map...", noPoint:"No point selected yet", finding:"Finding city...", manualCity:"Enter the city manually if it is not detected.", mapError:"Map could not load. Check your internet connection." },
    fr: { label:"Placez le logement précisément sur la carte", hint:"Choisissez une ville puis placez le repère à l’emplacement exact. Le point est obligatoire pour publier.", chooseCity:"Choisir une ville", jumpCity:"Aller à une ville...", loading:"Chargement de la carte...", noPoint:"Aucun point sélectionné", finding:"Recherche de la ville...", manualCity:"Saisissez la ville manuellement si elle n’est pas détectée.", mapError:"La carte n’a pas pu être chargée. Vérifiez votre connexion." },
    de: { label:"Markieren Sie den genauen Standort der Unterkunft auf der Karte", hint:"Wählen Sie eine Stadt und tippen Sie dann auf den genauen Standort. Zum Veröffentlichen ist eine Markierung erforderlich.", chooseCity:"Stadt auswählen", jumpCity:"Zu einer Stadt springen...", loading:"Karte wird geladen...", noPoint:"Noch kein Standort ausgewählt", finding:"Stadt wird gesucht...", manualCity:"Geben Sie die Stadt manuell ein, wenn sie nicht erkannt wird.", mapError:"Die Karte konnte nicht geladen werden. Prüfen Sie Ihre Internetverbindung." },
    es: { label:"Marca la ubicación exacta del alojamiento en el mapa", hint:"Elige una ciudad y pulsa la ubicación exacta. Se necesita un marcador para publicar.", chooseCity:"Elegir ciudad", jumpCity:"Ir a una ciudad...", loading:"Cargando el mapa...", noPoint:"Todavía no se ha seleccionado ningún punto", finding:"Buscando la ciudad...", manualCity:"Introduce la ciudad manualmente si no se detecta.", mapError:"No se pudo cargar el mapa. Comprueba tu conexión a internet." },
    it: { label:"Indica sulla mappa la posizione esatta dell’alloggio", hint:"Scegli una città e tocca la posizione esatta. Per pubblicare è necessario un segnaposto.", chooseCity:"Scegli una città", jumpCity:"Vai a una città...", loading:"Caricamento della mappa...", noPoint:"Nessun punto selezionato", finding:"Ricerca della città...", manualCity:"Inserisci manualmente la città se non viene rilevata.", mapError:"Impossibile caricare la mappa. Controlla la connessione." }
  })[lang] || ({
    label:"Placez le logement précisément sur la carte", hint:"Choisissez une ville puis placez le repère à l’emplacement exact. Le point est obligatoire pour publier.", chooseCity:"Choisir une ville", jumpCity:"Aller à une ville...", loading:"Chargement de la carte...", noPoint:"Aucun point sélectionné", finding:"Recherche de la ville...", manualCity:"Saisissez la ville manuellement si elle n’est pas détectée.", mapError:"La carte n’a pas pu être chargée. Vérifiez votre connexion."
  });
  const label = copy.label;
  const hint = copy.hint;
  const ar = lang === "ar";

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!document.querySelector('link[data-locahome-leaflet]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        link.dataset.locahomeLeaflet = "true";
        document.head.appendChild(link);
      }
      if (!window.L) {
        let script = document.querySelector('script[data-locahome-leaflet]');
        if (!script) {
          script = document.createElement("script");
          script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
          script.async = true;
          script.dataset.locahomeLeaflet = "true";
          document.body.appendChild(script);
        }
        await new Promise((resolve, reject) => {
          if (window.L) return resolve();
          script.addEventListener("load", resolve, { once: true });
          script.addEventListener("error", reject, { once: true });
        });
      }
      if (!cancelled && mapNode.current && !mapRef.current) {
        const L = window.L;
        const hasPoint = value?.latitude !== null && value?.latitude !== undefined && value?.longitude !== null && value?.longitude !== undefined;
        const defaultCenter = country === "France" ? [46.6, 2.2] : country === "Morocco" ? [31.9, -6.3] : [20, 0];
        const defaultZoom = country === "Morocco" || country === "France" ? 5.5 : 2.5;
        const map = L.map(mapNode.current, { scrollWheelZoom: false }).setView(
          hasPoint ? [Number(value.latitude), Number(value.longitude)] : defaultCenter,
          hasPoint ? 12 : defaultZoom
        );
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 18
        }).addTo(map);
        mapRef.current = map;
        if (hasPoint) {
          markerRef.current = L.marker([Number(value.latitude), Number(value.longitude)]).addTo(map);
        }
        map.on("click", async (event) => {
          const { lat, lng } = event.latlng;
          if (markerRef.current) markerRef.current.setLatLng(event.latlng);
          else markerRef.current = L.marker(event.latlng).addTo(map);
          onChange({ latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)), city: "" });
          setLoadingAddress(true);
          setError("");
          try {
            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=10`);
            if (!response.ok) throw new Error("Reverse geocoding unavailable");
            const data = await response.json();
            const address = data.address || {};
            const city = address.city || address.town || address.village || address.municipality || address.county || "";
            if (city) onChange({ latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)), city });
          } catch {
            setError(copy.manualCity);
          } finally {
            setLoadingAddress(false);
          }
        });
        setReady(true);
        setTimeout(() => map.invalidateSize(), 100);
      }
    };
    load().catch(() => setError(ar ? "تعذر تحميل الخريطة. تحقق من الاتصال بالإنترنت." : lang === "en" ? "Map could not load. Check your internet connection." : "La carte n’a pas pu être chargée. Vérifiez votre connexion."));
    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const hasPoint = value?.latitude !== null && value?.latitude !== undefined
      && value?.longitude !== null && value?.longitude !== undefined;
    if (hasPoint) {
      const point = [Number(value.latitude), Number(value.longitude)];
      map.setView(point, 12);
      if (markerRef.current) markerRef.current.setLatLng(point);
      else markerRef.current = window.L.marker(point).addTo(map);
      return;
    }
    if (markerRef.current) {
      map.removeLayer(markerRef.current);
      markerRef.current = null;
    }
    const center = country === "France" ? [46.6, 2.2]
      : country === "Morocco" ? [31.9, -6.3] : [20, 0];
    map.setView(center, country === "Morocco" || country === "France" ? 5.5 : 2.5);
  }, [country, value?.latitude, value?.longitude]);

  function chooseCity(event) {
    const city = CITIES.find(([name]) => name === event.target.value);
    if (!city || !mapRef.current || !window.L) return;
    const [, lat, lng] = city;
    mapRef.current.setView([lat, lng], 11);
    if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
    else markerRef.current = window.L.marker([lat, lng]).addTo(mapRef.current);
    onChange({ latitude: lat, longitude: lng, city: city[0] });
  }

  return (
    <section className="morocco-map-picker">
      <div className="morocco-map-heading">
        <div><strong>{label}</strong><p>{hint}</p></div>
        <span aria-hidden="true">⌖</span>
      </div>
      {country === "Morocco" && <select aria-label={copy.chooseCity} defaultValue="" onChange={chooseCity}>
        <option value="">{copy.jumpCity}</option>
        {CITIES.map(([city]) => <option key={city} value={city}>{city}</option>)}
      </select>}
      <div className="morocco-map-canvas" ref={mapNode} role="application" aria-label={label}>
        {!ready && <div className="morocco-map-loading">{copy.loading}</div>}
      </div>
      <div className="morocco-map-footer">
        <span>{value?.latitude !== null && value?.latitude !== undefined && value?.longitude !== null && value?.longitude !== undefined ? `${Number(value.latitude).toFixed(5)}, ${Number(value.longitude).toFixed(5)}` : (copy.noPoint)}</span>
        {loadingAddress && <small>{copy.finding}</small>}
      </div>
      {error && <p className="morocco-map-error" role="status">{error}</p>}
    </section>
  );
}
