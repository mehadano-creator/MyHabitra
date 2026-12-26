import { useEffect, useRef, useState } from "react";
import { getMoroccanCityNames, getMoroccanNeighborhoods } from "./moroccoNeighborhoods.js";

const CITIES = [
  ["Casablanca",33.5731,-7.5898],["Rabat",34.0209,-6.8416],["Salé",34.0531,-6.7985],
  ["Fès",34.0181,-5.0078],["Marrakech",31.6295,-7.9811],["Tanger",35.7595,-5.8340],
  ["Agadir",30.4278,-9.5981],["Meknès",33.8935,-5.5473],["Oujda",34.6814,-1.9086],
  ["Kenitra",34.2610,-6.5802],["Tétouan",35.5889,-5.3626],["El Jadida",33.2316,-8.5007],
  ["Safi",32.2994,-9.2372],["Béni Mellal",32.3373,-6.3498],["Khouribga",32.8811,-6.9063],
  ["Settat",33.0010,-7.6166],["Nador",35.1681,-2.9335],["Larache",35.1932,-6.1561],
  ["Essaouira",31.5085,-9.7595],["Errachidia",31.9314,-4.4266],["Taroudant",30.4700,-8.8769],
  ["Taza",34.2133,-4.0103],["Guelmim",28.9870,-10.0574],["Laâyoune",27.1536,-13.2033],
  ["Dakhla",23.6848,-15.9570],["Chefchaouen",35.1688,-5.2636],["Al Hoceima",35.2517,-3.9372],
  ["Mohammedia",33.6866,-7.3830],["Temara",33.9287,-6.9063],["Berrechid",33.2655,-7.5875],
  ["Khémisset",33.8240,-6.0663],["Azrou",33.4344,-5.2213],["Ifrane",33.5228,-5.1109],
  ["Midelt",32.6852,-4.7451],["Taourirt",34.4073,-2.8973],["Fquih Ben Salah",32.5021,-6.6877],
  ["Sidi Kacem",34.2215,-5.7078],["Sidi Slimane",34.2610,-5.9250],["Youssoufia",32.2463,-8.5294],
  ["Tiznit",29.6974,-9.7316],["Tan-Tan",28.4380,-11.1032],
  ["Aït Melloul",30.3342,-9.4972],["Berkane",34.9204,-2.3197],["Ouarzazate",30.9189,-6.8934],
  ["Oued Zem",32.8627,-6.5736],["Ksar El Kébir",35.0004,-5.9038],["Sefrou",33.8317,-4.8350],
  ["Tinghir",31.5147,-5.5328],["Tiflet",33.8947,-6.3065],["Fnideq",35.8491,-5.3575],
  ["M'Diq",35.6831,-5.3267],["Martil",35.6166,-5.2752],["Skhirat",33.8500,-7.0333],
  ["Ben Guerir",32.2300,-7.9500],["Bouskoura",33.4492,-7.6524],["Bouznika",33.7894,-7.1597],
  ["Azemmour",33.2895,-8.3425],["Sidi Bennour",32.6520,-8.4260],["Guercif",34.2257,-3.3530],
  ["Driouch",34.9760,-3.3920],["Jerada",34.3100,-2.1600],["Figuig",32.1090,-1.2290],
  ["Zagora",30.3324,-5.8384],["Rissani",31.2833,-4.2667],["Arfoud",31.4353,-4.2326],
  ["Goulmima",31.6920,-4.9530],["Tata",29.7440,-7.9730],["Sidi Ifni",29.3798,-10.1720],
  ["Boujdour",26.1258,-14.4842],["Tarfaya",27.9370,-12.9260],["Assilah",35.4650,-6.0340],
  ["Biougra",30.2130,-9.3700],["Oulad Teïma",30.3940,-9.2080],["Chichaoua",31.5430,-8.7620],
  ["El Kelaâ des Sraghna",32.0520,-7.4080],["Taounate",34.5360,-4.6400],["Tahla",34.0500,-4.4200],
  ["Berkane",34.9204,-2.3197],["Béni Ansar",35.2690,-2.9330],["Zaïo",34.9420,-2.7320]
];

export default function MoroccoMapPicker({ value, onChange, lang = "fr", country = "Morocco", city = "", neighborhood = "", onNeighborhoodChange = () => {} }) {
  const mapNode = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const cityMarkersRef = useRef(null);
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
        const map = L.map(mapNode.current, { scrollWheelZoom: false, zoomControl: false, preferCanvas: true }).setView(
          hasPoint ? [Number(value.latitude), Number(value.longitude)] : defaultCenter,
          hasPoint ? 12 : defaultZoom
        );
        L.control.zoom({ position: "bottomright" }).addTo(map);
        L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
          attribution: '&copy; OpenStreetMap contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
          subdomains: "abcd", maxZoom: 20
        }).addTo(map);
        const pinIcon = L.divIcon({ className: "lh-map-pin-wrap", html: '<span class="lh-map-pin"><i></i></span>', iconSize: [30, 38], iconAnchor: [15, 36] });
        mapRef.current = map;
        cityMarkersRef.current = L.layerGroup().addTo(map);
        CITIES.forEach(([name, lat, lng]) => L.circleMarker([lat,lng], { radius: 3.5, color: "#ffffff", weight: 1.5, fillColor: "#7c3aed", fillOpacity: 0.88 }).bindTooltip(name, { direction: "top", className: "lh-map-city-tooltip" }).addTo(cityMarkersRef.current));
        if (hasPoint) {
          markerRef.current = L.marker([Number(value.latitude), Number(value.longitude)], { icon: pinIcon, riseOnHover: true }).addTo(map);
        }
        map.on("click", async (event) => {
          const { lat, lng } = event.latlng;
          if (markerRef.current) markerRef.current.setLatLng(event.latlng);
          else markerRef.current = L.marker(event.latlng, { icon: pinIcon, riseOnHover: true }).addTo(map);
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
    load().catch(() => setError(copy.mapError));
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
    if (!mapRef.current || !window.L || !event.target.value) return;
    if (!city) {
      const name = event.target.value;
      fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&country=Morocco&city=${encodeURIComponent(name)}`)
        .then(response => response.json()).then(results => {
          if (!results?.[0]) return;
          const lat = Number(results[0].lat), lng = Number(results[0].lon);
          mapRef.current?.setView([lat,lng], 11);
          onChange({ latitude: null, longitude: null, city: name });
        }).catch(() => setError(copy.manualCity));
      return;
    }
    const [, lat, lng] = city;
    mapRef.current.setView([lat, lng], 11);
    if (markerRef.current) {
      mapRef.current.removeLayer(markerRef.current);
      markerRef.current = null;
    }
    onChange({ latitude: null, longitude: null, city: city[0] });
  }

  return (
    <section className="morocco-map-picker">
      <div className="morocco-map-heading">
        <div><strong>{label}</strong><p>{hint}</p></div>
        <span aria-hidden="true">⌖</span>
      </div>
      {country === "Morocco" && <select aria-label={copy.chooseCity} defaultValue="" onChange={chooseCity}>
        <option value="">{copy.jumpCity}</option>
        {getMoroccanCityNames().map(city => <option key={city} value={city}>{city}</option>)}
      </select>}
      <div className="morocco-map-canvas" ref={mapNode} role="application" aria-label={label}>
        {!ready && <div className="morocco-map-loading">{copy.loading}</div>}
      </div>
      <div className="morocco-map-footer">
        {value?.latitude !== null && value?.latitude !== undefined && value?.longitude !== null && value?.longitude !== undefined ? (
          <span>{`${Number(value.latitude).toFixed(5)}, ${Number(value.longitude).toFixed(5)}`}</span>
        ) : city && getMoroccanNeighborhoods(city)?.length > 0 ? (
          <label className="morocco-map-neighborhood">
            <span>{lang === "ar" ? `أحياء ${city}` : lang === "en" ? `${city} neighborhoods` : `Quartiers de ${city}`}</span>
            <select value={neighborhood} onChange={event => onNeighborhoodChange(event.target.value)}>
              <option value="">{lang === "ar" ? "اختر الحي" : lang === "en" ? "Select a neighborhood" : "Choisir un quartier"}</option>
              {getMoroccanNeighborhoods(city).map(area => <option key={area} value={area}>{area}</option>)}
            </select>
          </label>
        ) : <span>{copy.noPoint}</span>}
        {loadingAddress && <small>{copy.finding}</small>}
      </div>
      {error && <p className="morocco-map-error" role="status">{error}</p>}
    </section>
  );
}
