import { useEffect, useMemo, useRef, useState } from "react";

let leafletPromise;
let clusterPromise;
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
    location: "المغرب", locate: "موقعي", legend: "أنواع الإقامات", cities: "المدن المتاحة", citySelected: "إقامات متاحة في", availableListings: "إعلانات متاحة", backToMap: "العودة إلى الخريطة", allTypes: "الكل", noCityResults: "لا توجد إعلانات في هذه المدينة", bedrooms: "غرف", guests: "الأشخاص", rating: "التقييم", period: "مدة الكراء", showMore: "عرض المزيد", noFilteredResults: "ما لقيناش إقامات بهاد المواصفات. جرّب تبدّل الفلاتر.", filters: "تصفية", apply: "تطبيق", clear: "مسح", minPrice: "أقل ثمن", maxPrice: "أقصى ثمن", minBeds: "عدد الغرف", checkIn: "تاريخ الدخول", checkOut: "تاريخ الخروج", searchArea: "ابحث في هذه المنطقة", saved: "المفضلة", compare: "قارن", compareSelected: "مقارنة العقارات", remove: "إزالة", distance: "المسافة", listings: "إقامات", close: "إغلاق", noCompare: "اختر عقارين على الأقل", approximate: "الموقع المعروض تقريبي لحماية خصوصية المضيف"
  },
  fr: {
    loading: "Chargement de la carte...", empty: "Aucune annonce avec coordonnées réelles à afficher.",
    error: "La carte n’a pas pu charger. Vérifiez votre connexion.", stay: "Logement",
    details: "Voir le logement", title: "Planifiez votre prochain séjour",
    subtitle: "Explorez les locations disponibles sur la carte", close: "Fermer la carte",
    count: "annonce(s) géolocalisée(s)", explore: "Explorer les logements",
    location: "Maroc", locate: "Ma position", legend: "Types de logements", cities: "Villes disponibles", citySelected: "Locations disponibles à", availableListings: "logement(s) disponible(s)", backToMap: "Retour à la carte", allTypes: "Tout", noCityResults: "Aucun logement dans cette ville", bedrooms: "chambres", guests: "voyageurs", rating: "Note", period: "Durée", showMore: "Afficher plus", noFilteredResults: "Aucun logement ne correspond. Modifiez les filtres.", filters: "Filtres", apply: "Appliquer", clear: "Effacer", minPrice: "Prix min.", maxPrice: "Prix max.", minBeds: "Chambres min.", checkIn: "Arrivée", checkOut: "Départ", searchArea: "Rechercher dans cette zone", saved: "Favoris", compare: "Comparer", compareSelected: "Comparer les logements", remove: "Retirer", distance: "Distance", listings: "logements", close: "Fermer", noCompare: "Sélectionnez au moins deux logements", approximate: "Emplacement affiché approximatif pour protéger l’hôte"
  },
  en: {
    loading: "Loading map...", empty: "No listings with real coordinates are available.",
    error: "The map could not load. Check your connection.", stay: "Stay",
    details: "View listing", title: "Plan your next stay",
    subtitle: "Explore available rentals on the map", close: "Close map",
    count: "mapped listing(s)", explore: "Explore rentals",
    location: "Morocco", locate: "My location", legend: "Rental types", cities: "Available cities", citySelected: "Available rentals in", availableListings: "available listing(s)", backToMap: "Back to map", allTypes: "All", noCityResults: "No rentals in this city", bedrooms: "beds", guests: "guests", rating: "Rating", period: "Rental period", showMore: "Show more", noFilteredResults: "No rentals match these filters. Try changing them.", filters: "Filters", apply: "Apply", clear: "Clear", minPrice: "Min price", maxPrice: "Max price", minBeds: "Min bedrooms", checkIn: "Check-in", checkOut: "Check-out", searchArea: "Search this area", saved: "Saved", compare: "Compare", compareSelected: "Compare rentals", remove: "Remove", distance: "Distance", listings: "rentals", close: "Close", noCompare: "Choose at least two rentals", approximate: "Displayed location is approximate to protect the host"
  }
};

const TYPE_ICONS = {
  Apartment: '<path d="M4 20V5.8L12 3l8 2.8V20M8 8h1m6 0h1M8 12h1m6 0h1M10 20v-4h4v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  House: '<path d="m3 11 9-7 9 7M5.5 9.5V20h13V9.5M9 20v-6h6v6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  Villa: '<path d="m2.8 11 9.2-7 9.2 7M5 10v10h14V10M9 20v-6h6v6M16.5 5.8l2.2-1.7 2.5 1.9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 12h.01M17 12h.01" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
  Studio: '<path d="M4 20V5h16v15M8 9h3m2 0h3m-8 4h3m2 0h3M9 20v-4h6v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  Commercial: '<path d="M3 20h18M5 20V8l7-4 7 4v12M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 20v-3h4v3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  Hotel: '<path d="M4 20V5m0 10h16v5M4 12h5a3 3 0 0 1 3 3m0-3h5a3 3 0 0 1 3 3M7 8h.01M7 11h.01" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  "Student accommodation": '<path d="M3 9.5 12 4l9 5.5-9 5.5-9-5.5ZM6 12v5c3.5 3 8.5 3 12 0v-5M21 10v6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
};

function loadMarkerCluster(L) {
  if (L.markerClusterGroup) return Promise.resolve(true);
  if (!clusterPromise) {
    clusterPromise = new Promise((resolve) => {
      if (!document.querySelector("link[data-locahome-cluster]")) {
        ["MarkerCluster.css", "MarkerCluster.Default.css"].forEach((file) => {
          const link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = "https://unpkg.com/leaflet.markercluster@1.5.3/dist/" + file;
          link.dataset.locahomeCluster = "true";
          document.head.appendChild(link);
        });
      }
      const existing = document.querySelector("script[data-locahome-cluster]");
      const script = existing || document.createElement("script");
      if (L.markerClusterGroup) return resolve(true);
      script.addEventListener("load", () => resolve(Boolean(L.markerClusterGroup)), { once: true });
      script.addEventListener("error", () => resolve(false), { once: true });
      if (!existing) {
        script.src = "https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js";
        script.async = true;
        script.dataset.locahomeCluster = "true";
        document.body.appendChild(script);
      }
    });
  }
  return clusterPromise;
}

function haversineKm(from, to) {
  const radians = (value) => value * Math.PI / 180;
  const dLat = radians(to[0] - from[0]);
  const dLng = radians(to[1] - from[1]);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(from[0])) * Math.cos(radians(to[0])) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(distance, lang) {
  return distance < 1 ? Math.round(distance * 1000) + " m" : distance.toLocaleString(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-US", { maximumFractionDigits: 1 }) + " km";
}

function approximatePoint(property) {
  const source = String(property.id || property.latitude + ":" + property.longitude);
  let hash = 0;
  for (let index = 0; index < source.length; index += 1) hash = (hash * 31 + source.charCodeAt(index)) | 0;
  const latOffset = ((Math.abs(hash) % 2001) / 2001 - 0.5) * 0.0022;
  const lngOffset = ((Math.abs(hash * 17) % 2001) / 2001 - 0.5) * 0.0022;
  return [Number(property.latitude) + latOffset, Number(property.longitude) + lngOffset];
}

function markerIcon(L, property, price) {
  const colors = {
    Apartment: "#315b86", House: "#a27a42", Villa: "#a35c5c",
    Studio: "#6b8b58", Commercial: "#7b6b9d", Hotel: "#b46d86",
    "Student accommodation": "#7b65a5"
  };
  const type = String(property.property_type || property.type || "");
  const color = colors[type] || "#159b80";
  const icon = TYPE_ICONS[type] || TYPE_ICONS.House;
  const node = document.createElement("div");
  node.className = "locahome-map-pin";
  node.style.setProperty("--pin-accent", color);
  node.innerHTML = '<span class="locahome-map-pin-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" role="img">' + icon + '</svg></span>';
  const label = document.createElement("span");
  label.className = "locahome-map-pin-price";
  label.textContent = price === null || price === undefined || price === "" ? "LocaHome" : String(price);
  node.appendChild(label);
  return L.divIcon({
    className: "locahome-map-marker-shell",
    html: node,
    iconSize: [82, 68],
    iconAnchor: [41, 34]
  });
}
export default function SearchResultsMap({
  properties = [], onSelect, onBoundsChange, onClose, formatPrice, lang = "fr",
  favorites = [], onToggleFavorite, reviewSummaries = {}, occupancyPeriods = [], availabilityLoading = false, availabilityError = ""
}) {
  const nodeRef = useRef(null);
  const mapRef = useRef(null);
  const formatPriceRef = useRef(formatPrice);
  const onSelectRef = useRef(onSelect);
  formatPriceRef.current = formatPrice;
  onSelectRef.current = onSelect;
  const markersRef = useRef([]);
  const markerLayerRef = useRef(null);
  const hasInitialFitRef = useRef(false);
  const initialMapMoveRef = useRef(true);
  const markerRenderRef = useRef(0);
  const sheetTouchStartRef = useRef(null);
  const sheetTouchHandledRef = useRef(false);
  const [error, setError] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(true);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [pendingBounds, setPendingBounds] = useState(null);
  const [appliedBounds, setAppliedBounds] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [minimumPrice, setMinimumPrice] = useState("");
  const [maximumPrice, setMaximumPrice] = useState("");
  const [minimumBedrooms, setMinimumBedrooms] = useState("0");
  const [minimumGuests, setMinimumGuests] = useState("1");
  const [minimumRating, setMinimumRating] = useState("0");
  const [selectedRentalPeriod, setSelectedRentalPeriod] = useState("All");
  const [selectedCurrency, setSelectedCurrency] = useState("All");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [comparisonIds, setComparisonIds] = useState([]);
  const [showComparison, setShowComparison] = useState(false);
  const [sheetMode, setSheetMode] = useState("peek");
  const [resultsLimit, setResultsLimit] = useState(12);
  const copy = COPY[lang] || COPY.fr;

  function locateMe() {
    if (!navigator.geolocation || !mapRef.current) {
      setLocationMessage(copy.error);
      return;
    }
    setLocating(true);
    setLocationMessage("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = [coords.latitude, coords.longitude];
        setUserLocation(point);
        mapRef.current?.flyTo(point, 13, { duration: 1.1 });
        setLocating(false);
      },
      () => {
        setLocationMessage(copy.error);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 }
    );
  }

  const mapped = useMemo(() => properties.filter((property) => {
    if (property.latitude === null || property.latitude === undefined ||
        property.longitude === null || property.longitude === undefined) return false;
    const latitude = Number(property.latitude);
    const longitude = Number(property.longitude);
    return Number.isFinite(latitude) && Number.isFinite(longitude) &&
      latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
  }), [properties]);

  useEffect(() => {
    let active = true;
    loadLeaflet().then((L) => {
      if (!active || !nodeRef.current) return;
      const map = L.map(nodeRef.current, {
        scrollWheelZoom: true,
        zoomControl: false,
        preferCanvas: true
      }).setView([29.2, -9.0], 4.65);

      L.control.zoom({ position: "topright" }).addTo(map);
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        attribution: '&copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community',
        maxZoom: 19,
        minZoom: 3
      }).addTo(map);

      mapRef.current = map;
      setMapReady(true);
      const captureBounds = () => {
        const bounds = map.getBounds();
        setPendingBounds({
          south: bounds.getSouth(), north: bounds.getNorth(),
          west: bounds.getWest(), east: bounds.getEast()
        });
      };
      map.on("dragend zoomend", () => {
        if (!initialMapMoveRef.current) captureBounds();
      });
      window.setTimeout(() => {
        map.invalidateSize();
        initialMapMoveRef.current = false;
      }, 350);
    }).catch(() => {
      if (active) setError(copy.error);
    });

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markerLayerRef.current = null;
      markersRef.current = [];
    };
  }, []);

  const boundsMapped = useMemo(() => {
    if (!appliedBounds) return mapped;
    return mapped.filter((property) => {
      const [latitude, longitude] = approximatePoint(property);
      return latitude >= appliedBounds.south && latitude <= appliedBounds.north &&
        longitude >= appliedBounds.west && longitude <= appliedBounds.east;
    });
  }, [mapped, appliedBounds]);
  const availableCategories = useMemo(() => [...new Set(mapped.map((property) => property.property_type).filter(Boolean))].sort(), [mapped]);
  const availableCurrencies = [...new Set(mapped.map((property) => property.currency).filter(Boolean))].sort();
  const priceValues = mapped.filter((property) => selectedCurrency === "All" || property.currency === selectedCurrency).map((property) => Number(property.price)).filter((value) => Number.isFinite(value) && value > 0);
  const priceCeiling = priceValues.length ? Math.max(...priceValues) : 10000;
  const filteredMapped = useMemo(() => boundsMapped.filter((property) => {
    const price = Number(property.price);
    if (minimumPrice !== "" && Number.isFinite(price) && price < Number(minimumPrice)) return false;
    if (maximumPrice !== "" && Number.isFinite(price) && price > Number(maximumPrice)) return false;
    if (selectedCurrency !== "All" && property.currency !== selectedCurrency) return false;
    if (selectedRentalPeriod !== "All" && property.rental_period !== selectedRentalPeriod) return false;
    if (minimumBedrooms !== "0" && Number(property.bedrooms || 0) < Number(minimumBedrooms)) return false;
    if (minimumGuests !== "1" && (!property.max_guests || Number(property.max_guests) < Number(minimumGuests))) return false;
    if (minimumRating !== "0") {
      const summary = reviewSummaries[String(property.id)];
      if (!summary || Number(summary.average_rating) < Number(minimumRating)) return false;
    }
    if (checkIn || checkOut) {
      if (availabilityLoading || availabilityError || property.availability_status !== "available") return false;
      const requestedStart = checkIn || checkOut;
      const requestedEnd = checkOut || checkIn;
      if (property.availability_start && property.availability_start > requestedStart) return false;
      if (property.availability_end && property.availability_end < requestedEnd) return false;
      const hasConflict = occupancyPeriods.some((period) =>
        String(period.property_id) === String(property.id) &&
        requestedStart <= period.end_date && requestedEnd >= period.start_date
      );
      if (hasConflict) return false;
    }
    return true;
  }), [boundsMapped, minimumPrice, maximumPrice, minimumBedrooms, minimumGuests, minimumRating, selectedRentalPeriod, selectedCurrency, checkIn, checkOut, occupancyPeriods, availabilityLoading, availabilityError, reviewSummaries]);
  const categoryNames = {
    Apartment: lang === "ar" ? "شقق" : lang === "fr" ? "Appartements" : "Apartments",
    House: lang === "ar" ? "منازل" : lang === "fr" ? "Maisons" : "Houses",
    Villa: lang === "ar" ? "فيلات" : lang === "fr" ? "Villas" : "Villas",
    Studio: lang === "ar" ? "استوديو" : lang === "fr" ? "Studios" : "Studios",
    Commercial: lang === "ar" ? "تجاري" : lang === "fr" ? "Locaux" : "Commercial",
    Hotel: lang === "ar" ? "فنادق" : lang === "fr" ? "Hôtels" : "Hotels",
    "Student accommodation": lang === "ar" ? "سكن الطلبة" : lang === "fr" ? "Étudiants" : "Student stays",
    Rent: lang === "ar" ? "كراء" : lang === "fr" ? "Locations" : "Rentals"
  };
  const visibleMapped = useMemo(() => selectedCategory === "All" ? filteredMapped : filteredMapped.filter((property) => property.property_type === selectedCategory), [filteredMapped, selectedCategory]);
  const cityGroups = useMemo(() => visibleMapped.reduce((groups, property) => {
    const city = String(property.city || property.location || "").trim();
    if (!city) return groups;
    if (!groups[city]) groups[city] = [];
    groups[city].push(property);
    return groups;
  }, {}), [visibleMapped]);
  const cities = Object.entries(cityGroups).sort((a, b) => b[1].length - a[1].length);
  const cityProperties = selectedCity ? (cityGroups[selectedCity] || []) : [];
  const selectedPhoto = selectedProperty
    ? [selectedProperty.image, ...(Array.isArray(selectedProperty.images) ? selectedProperty.images : [])]
        .find((candidate) => typeof candidate === "string" && /^https?:\/\//i.test(candidate))
    : null;
  const comparisonProperties = visibleMapped.filter((property) => comparisonIds.includes(String(property.id)));
  const isFavorite = (property) => favorites.map(String).includes(String(property.id));
  const priceLabel = (property) => formatPrice
    ? formatPrice(property.price, property.currency)
    : property.price || "";
  const distanceLabel = (property) => userLocation
    ? formatDistance(haversineKm(userLocation, approximatePoint(property)), lang)
    : "";
  const ratingLabel = (property) => {
    const summary = reviewSummaries[String(property.id)];
    return summary && Number(summary.review_count) > 0 ? summary : null;
  };
  function applyAreaSearch() {
    if (!pendingBounds) return;
    setAppliedBounds(pendingBounds);
    onBoundsChange?.(pendingBounds);
    setSelectedCity("");
    setSelectedProperty(null);
  }

  function clearMapFilters() {
    setMinimumPrice("");
    setMaximumPrice("");
    setMinimumBedrooms("0");
    setMinimumGuests("1");
    setMinimumRating("0");
    setSelectedRentalPeriod("All");
    setSelectedCurrency("All");
    setCheckIn("");
    setCheckOut("");
    setSelectedCategory("All");
    setAppliedBounds(null);
    setPendingBounds(null);
    onBoundsChange?.(null);
  }

  function toggleComparison(property) {
    const id = String(property.id);
    setComparisonIds((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : current.length < 3 ? [...current, id] : current);
  }

  function applyAreaSearch() {
    if (!pendingBounds) return;
    setAppliedBounds(pendingBounds);
    onBoundsChange?.(pendingBounds);
    setSelectedCity("");
    setSelectedProperty(null);
  }

  function clearMapFilters() {
    setMinimumPrice("");
    setMaximumPrice("");
    setMinimumBedrooms("0");
    setCheckIn("");
    setCheckOut("");
    setSelectedCategory("All");
    setAppliedBounds(null);
    setPendingBounds(null);
    onBoundsChange?.(null);
  }

  function toggleComparison(property) {
    const id = String(property.id);
    setComparisonIds((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : current.length < 3 ? [...current, id] : current);
  }

  function selectCategory(category) {
    setSelectedCategory(category);
    setSelectedCity("");
    setSelectedProperty(null);
    setSheetExpanded(true);
    const items = category === "All" ? mapped : mapped.filter((property) => property.property_type === category);
    const L = window.L;
    if (mapRef.current && L && items.length) {
      const bounds = L.latLngBounds(items.map((property) => approximatePoint(property)));
      mapRef.current.flyToBounds(bounds.pad(0.18), { duration: 0.8, maxZoom: 12 });
    }
  }

  function selectCity(city) {
    setSelectedCity(city);
    setSelectedProperty(null);
    setSheetExpanded(true);
    const cityItems = cityGroups[city] || [];
    const map = mapRef.current;
    const L = window.L;
    if (map && L && cityItems.length) {
      const bounds = L.latLngBounds(cityItems.map((property) => approximatePoint(property)));
      map.flyToBounds(bounds.pad(0.28), { duration: 0.8, maxZoom: 13 });
    }
  }

  useEffect(() => {
    const map = mapRef.current;
    const L = window.L;
    if (!map || !L) return;

    if (markerLayerRef.current) {
      map.removeLayer(markerLayerRef.current);
      markerLayerRef.current = null;
    }
    const renderId = ++markerRenderRef.current;
    markersRef.current = visibleMapped.map((property) => {
      const price = formatPriceRef.current ? formatPriceRef.current(property.price, property.currency) : property.price;
      const marker = L.marker(
        approximatePoint(property),
        {
          icon: markerIcon(L, property, price),
          keyboard: true,
          title: property.title || copy.stay,
          alt: property.title || copy.stay
        }
      );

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
      const heading = document.createElement("div");
      heading.className = "listing-map-popup-heading";
      const title = document.createElement("strong");
      title.textContent = property.title || copy.stay;
      const location = document.createElement("span");
      location.className = "listing-map-popup-location";
      location.textContent = [property.city, property.country].filter(Boolean).join(", ");
      heading.append(title, location);

      const summary = document.createElement("div");
      summary.className = "listing-map-popup-summary";
      const facts = [
        Number(property.bedrooms) > 0 ? property.bedrooms + " " + copy.bedrooms : "",
        Number(property.max_guests) > 0 ? property.max_guests + " " + copy.guests : ""
      ].filter(Boolean);
      const review = reviewSummaries[String(property.id)];
      if (review && Number(review.review_count) > 0) {
        facts.push("★ " + Number(review.average_rating).toFixed(1) + " (" + review.review_count + ")");
      }
      summary.textContent = facts.join("  ·  ");

      const footer = document.createElement("div");
      footer.className = "listing-map-popup-footer";
      const amount = document.createElement("b");
      amount.textContent = String(price ?? "");
      const period = document.createElement("span");
      const rentalPeriod = String(property.rental_period || "").toLowerCase();
      const periodLabels = {
        daily: lang === "ar" ? "/ ليلة" : lang === "fr" ? "/ nuit" : "/ night",
        weekly: lang === "ar" ? "/ أسبوع" : lang === "fr" ? "/ semaine" : "/ week",
        monthly: lang === "ar" ? "/ شهر" : lang === "fr" ? "/ mois" : "/ month",
        yearly: lang === "ar" ? "/ سنة" : lang === "fr" ? "/ an" : "/ year"
      };
      period.textContent = periodLabels[rentalPeriod] || "";
      footer.append(amount, period);

      const action = document.createElement("button");
      action.type = "button";
      action.className = "listing-map-popup-action";
      action.textContent = copy.details;
      action.addEventListener("click", () => onSelectRef.current?.(property));
      content.append(heading, summary, footer, action);
      popup.appendChild(content);
      marker.bindPopup(popup, { closeButton: true, maxWidth: 260 });
      marker.on("click", () => {
        setSelectedProperty(property);
        if (property.city) setSelectedCity(String(property.city));
        setSheetExpanded(true);
        markersRef.current.forEach((other) => {
          other.getElement()?.querySelector(".locahome-map-pin")?.classList.remove("is-selected");
        });
        marker.getElement()?.querySelector(".locahome-map-pin")?.classList.add("is-selected");
      });
      return marker;
    });

    loadMarkerCluster(L).then((clusterReady) => {
      if (!mapRef.current || mapRef.current !== map || renderId !== markerRenderRef.current) return;
      const layer = clusterReady
        ? L.markerClusterGroup({
            showCoverageOnHover: false,
            spiderfyOnMaxZoom: true,
            removeOutsideVisibleBounds: true,
            maxClusterRadius: 58,
            iconCreateFunction: (cluster) => {
              const count = cluster.getChildCount();
              const label = count > 99 ? "99+" : String(count);
              return L.divIcon({
                html: '<span class="locahome-map-cluster-count">' + label + '</span>',
                className: "locahome-map-cluster-shell",
                iconSize: [48, 48]
              });
            }
          })
        : L.layerGroup();
      if (layer.addLayers) layer.addLayers(markersRef.current);
      else markersRef.current.forEach((marker) => layer.addLayer(marker));
      layer.addTo(map);
      markerLayerRef.current = layer;
    });

    if (userLocation) {
      if (map._locahomeUserMarker) map.removeLayer(map._locahomeUserMarker);
      map._locahomeUserMarker = L.circleMarker(userLocation, {
        radius: 8, color: "#fff", weight: 3, fillColor: "#168b72", fillOpacity: 1
      }).addTo(map);
    }

    if (mapped.length && !hasInitialFitRef.current) {
      const bounds = L.latLngBounds(mapped.map((property) => approximatePoint(property)));
      map.fitBounds(bounds.pad(0.18), { maxZoom: 12 });
      hasInitialFitRef.current = true;
    }
  }, [visibleMapped, lang, mapReady, userLocation]);

  return (
    <section className="locahome-map-experience" aria-label={copy.title}>
      <div className="locahome-map-topbar">
        <div className="locahome-map-brand">
          <span className="locahome-map-brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10h-6v-6H9v6H3V10Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="m7 7 5-4 5 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></span>
          <span>LocaHome</span>
        </div>
        <div className="locahome-map-region">{copy.location}</div>
        <button className="locahome-map-close" type="button" onClick={onClose} aria-label={copy.close}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
      </div>

      {error && <p className="search-error locahome-map-error" role="alert">{error}</p>}
      <div className="locahome-map-count" aria-live="polite">
        <strong>{visibleMapped.length}</strong><span>{copy.count}</span>
      </div>
      <button type="button" className="locahome-map-filter-trigger" onClick={() => setShowFilters((value) => !value)} aria-expanded={showFilters}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10m-7 6h4"/><circle cx="8" cy="6" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="12" cy="18" r="1.5"/></svg>{copy.filters}
      </button>
      {showFilters && (
        <div className="locahome-map-filter-panel" role="dialog" aria-label={copy.filters}>
          <div className="locahome-map-filter-heading"><strong>{copy.filters}</strong><button type="button" onClick={() => setShowFilters(false)} aria-label={copy.close}>×</button></div>
          <div className="locahome-map-filter-grid">
            <label>{copy.minPrice}<input type="number" min="0" inputMode="numeric" disabled={availableCurrencies.length > 1 && selectedCurrency === "All"} value={minimumPrice} onChange={(event) => setMinimumPrice(event.target.value)} placeholder="0" /></label>
            <label>{copy.maxPrice}<input type="number" min="0" inputMode="numeric" disabled={availableCurrencies.length > 1 && selectedCurrency === "All"} value={maximumPrice} onChange={(event) => setMaximumPrice(event.target.value)} placeholder={String(priceCeiling)} /></label>
            <label>{copy.minBeds}<select value={minimumBedrooms} onChange={(event) => setMinimumBedrooms(event.target.value)}><option value="0">0+</option><option value="1">1+</option><option value="2">2+</option><option value="3">3+</option><option value="4">4+</option></select></label>
            <label>{copy.guests}<select value={minimumGuests} onChange={(event) => setMinimumGuests(event.target.value)}>{Array.from({ length: 10 }, (_, index) => index + 1).map((count) => <option value={String(count)} key={count}>{count}+</option>)}</select></label>
            <label>{copy.rating}<select value={minimumRating} onChange={(event) => setMinimumRating(event.target.value)}><option value="0">—</option><option value="3">3+</option><option value="3.5">3.5+</option><option value="4">4+</option><option value="4.5">4.5+</option></select></label>
            <label>{copy.period}<select value={selectedRentalPeriod} onChange={(event) => setSelectedRentalPeriod(event.target.value)}><option value="All">{copy.allTypes}</option><option value="daily">{lang === "ar" ? "يومي" : lang === "fr" ? "Journalier" : "Daily"}</option><option value="weekly">{lang === "ar" ? "أسبوعي" : lang === "fr" ? "Hebdomadaire" : "Weekly"}</option><option value="monthly">{lang === "ar" ? "شهري" : lang === "fr" ? "Mensuel" : "Monthly"}</option><option value="yearly">{lang === "ar" ? "سنوي" : lang === "fr" ? "Annuel" : "Yearly"}</option></select></label>
            <label>{lang === "ar" ? "العملة" : lang === "fr" ? "Devise" : "Currency"}<select value={selectedCurrency} onChange={(event) => setSelectedCurrency(event.target.value)}><option value="All">{copy.allTypes}</option>{availableCurrencies.map((currency) => <option value={currency} key={currency}>{currency}</option>)}</select></label>
            <label>{copy.checkIn}<input type="date" value={checkIn} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setCheckIn(event.target.value)} /></label>
            <label>{copy.checkOut}<input type="date" value={checkOut} min={checkIn || new Date().toISOString().slice(0, 10)} onChange={(event) => setCheckOut(event.target.value)} /></label>
          </div>
          <div className="locahome-map-filter-actions"><button type="button" onClick={clearMapFilters}>{copy.clear}</button><button type="button" onClick={() => setShowFilters(false)}>{copy.apply} · {visibleMapped.length}</button></div>
          <p className="locahome-map-filter-note">{(checkIn || checkOut) && availabilityLoading ? (lang === "ar" ? "جارٍ التحقق من التوفر والحجوزات..." : lang === "fr" ? "Vérification des disponibilités et réservations..." : "Checking availability and existing bookings...") : (checkIn || checkOut) && availabilityError ? (lang === "ar" ? "تعذر تحميل بيانات التوفر؛ نتائج التاريخ مخفية لحمايتك." : lang === "fr" ? "Disponibilités indisponibles : les résultats par date sont masqués." : "Availability data is unavailable; date results are hidden for safety.") : availableCurrencies.length > 1 && selectedCurrency === "All" ? (lang === "ar" ? "اختار العملة باش تفلتر الأثمنة بشكل صحيح." : lang === "fr" ? "Choisissez une devise pour filtrer les prix correctement." : "Choose a currency to filter prices accurately.") : (lang === "ar" ? "التواريخ كتتحقق من فترة التوفر والحجوزات المسجلة." : lang === "fr" ? "Les dates vérifient la période disponible et les réservations enregistrées." : "Dates check each listing’s availability window and recorded bookings.")}</p>
        </div>
      )}
      {pendingBounds && (
        <button type="button" className="locahome-map-search-area" onClick={applyAreaSearch}>{copy.searchArea}</button>
      )}
      {mapped.length === 0 && !error && <p className="locahome-map-empty">{copy.empty}</p>}
      {availableCategories.length > 0 && (
        <div className="locahome-map-category-strip" role="group" aria-label={copy.legend}>
          <button type="button" className={`locahome-map-category-chip ${selectedCategory === "All" ? "is-active" : ""}`} onClick={() => selectCategory("All") }>
            <span className="locahome-map-category-icon"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg></span>{copy.allTypes}
          </button>
          {availableCategories.map((category) => (
            <button type="button" key={category} className={`locahome-map-category-chip ${selectedCategory === category ? "is-active" : ""}`} onClick={() => selectCategory(category)}>
              <span className="locahome-map-category-icon"><svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: TYPE_ICONS[category] || TYPE_ICONS.House }} /></span>
              {categoryNames[category] || category}
              <small>{mapped.filter((property) => property.property_type === category).length}</small>
            </button>
          ))}
        </div>
      )}
      {cities.length > 0 && (
        <div className="locahome-map-city-strip" aria-label={copy.cities}>
          {cities.slice(0, 8).map(([city, items]) => (
            <button type="button" key={city} className={`locahome-map-city-chip ${selectedCity === city ? "is-active" : ""}`} onClick={() => selectCity(city)}>
              <span className="locahome-map-city-chip-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.3"/></svg></span>
              <span>{city}</span><small>{items.length}</small>
            </button>
          ))}
        </div>
      )}

      <div className="search-results-map locahome-map-canvas" ref={nodeRef} aria-label={copy.location}>
        {!mapReady && !error && <span className="map-loading-label">{copy.loading}</span>}
      </div>
      <button className={`locahome-map-locate ${locating ? "is-loading" : ""}`} type="button" onClick={locateMe} aria-label={copy.locate} title={copy.locate} disabled={locating}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg></button>
      {locationMessage && <div className="locahome-map-location-message" role="status">{locationMessage}</div>}
      <div className={`locahome-map-sheet ${sheetExpanded ? "is-expanded" : "is-collapsed"} ${sheetMode === "full" ? "is-full" : ""}`}>
        <button
          type="button"
          className="locahome-map-sheet-handle"
          onClick={() => {
            if (sheetTouchHandledRef.current) { sheetTouchHandledRef.current = false; return; }
            setSheetExpanded((value) => !value);
            setSheetMode((value) => value === "full" ? "peek" : "full");
          }}
          onTouchStart={(event) => { sheetTouchStartRef.current = event.touches[0]?.clientY ?? null; }}
          onTouchEnd={(event) => {
            const start = sheetTouchStartRef.current;
            const end = event.changedTouches[0]?.clientY;
            if (start !== null && end !== undefined && Math.abs(end - start) > 35) {
              sheetTouchHandledRef.current = true;
              if (end < start) { setSheetExpanded(true); setSheetMode("full"); }
              else { setSheetExpanded(false); setSheetMode("peek"); }
            }
            sheetTouchStartRef.current = null;
          }}
          aria-label={sheetExpanded ? "Réduire le panneau" : "Développer le panneau"}
        ><span /></button>
        <div className="locahome-map-sheet-content">
          <div className="locahome-map-sheet-toolbar">
            <strong>{visibleMapped.length} {copy.listings}</strong>
            <button type="button" className={showComparison ? "is-active" : ""} onClick={() => setShowComparison((value) => !value)}>{copy.compare} ({comparisonIds.length}/3)</button>
          </div>
          {showComparison && (
            <div className="locahome-map-comparison">
              <div className="locahome-map-comparison-heading"><strong>{copy.compareSelected}</strong><button type="button" onClick={() => setShowComparison(false)}>{copy.close}</button></div>
              {comparisonProperties.length < 2 ? <p>{copy.noCompare}</p> : (
                <div className="locahome-map-comparison-grid">
                  {comparisonProperties.map((property) => <div key={property.id}><strong>{property.title || copy.stay}</strong><b>{priceLabel(property)}</b><small>{property.bedrooms || "—"} {copy.bedrooms}</small>{ratingLabel(property) && <small>★ {ratingLabel(property).average_rating} ({ratingLabel(property).review_count})</small>}<button type="button" onClick={() => toggleComparison(property)}>{copy.remove}</button></div>)}
                </div>
              )}
            </div>
          )}
          {selectedProperty ? (
            <div className="locahome-map-selected-listing">
              {selectedPhoto && <img src={selectedPhoto} alt={selectedProperty.title || copy.stay} />}
              <div className="locahome-map-selected-copy">
                <span className="locahome-map-sheet-eyebrow">{selectedProperty.city || copy.stay}</span>
                <h2>{selectedProperty.title || copy.stay}</h2>
                <p>{[selectedProperty.city, selectedProperty.country].filter(Boolean).join(", ")}</p>
                <strong>{priceLabel(selectedProperty)}</strong>
              </div>
              <button type="button" className="locahome-map-selected-open" onClick={() => onSelect?.(selectedProperty)} aria-label={copy.details}><svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button>
            </div>
          ) : selectedCity ? (
            <>
              <p className="locahome-map-sheet-eyebrow">{copy.citySelected}</p>
              <h2>{selectedCity}</h2>
              <p>{cityProperties.length} {copy.availableListings}</p>
              {cityProperties.length === 0 && <p className="locahome-map-no-city-results">{copy.noCityResults}</p>}
              <div className="locahome-map-city-listings">
                {cityProperties.slice(0, 8).map((property) => {
                  const photo = [property.image, ...(Array.isArray(property.images) ? property.images : [])].find((candidate) => typeof candidate === "string" && /^https?:\/\//i.test(candidate));
                  return (
                    <button type="button" className="locahome-map-listing-card" key={property.id || property.title} onClick={() => setSelectedProperty(property)}>
                      {photo ? <img src={photo} alt="" loading="lazy" /> : <span className="locahome-map-listing-placeholder"><svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10h-6v-6H9v6H3V10Z"/></svg></span>}
                      <span className="locahome-map-listing-info"><strong>{property.title || copy.stay}</strong><small>{[property.city, property.bedrooms ? `${property.bedrooms} ${copy.bedrooms}` : "", property.max_guests ? `${property.max_guests} ${copy.guests}` : ""].filter(Boolean).join(" · ")}</small><b>{priceLabel(property)}</b></span>
                    </button>
                  );
                })}
              </div>
              <button type="button" className="locahome-map-sheet-action" onClick={() => { setSelectedCity(""); setSelectedProperty(null); }}>{copy.backToMap}</button>
            </>
          ) : (
            <>
              <p className="locahome-map-sheet-eyebrow">LOCAHOME · LOCATION</p>
              <h2>{copy.title}</h2>
              <p>{copy.subtitle}</p>
              <button type="button" className="locahome-map-sheet-action" onClick={onClose}>{copy.explore}<span aria-hidden="true"> →</span></button>
            </>
          )}
          <div className="locahome-map-results-grid">
            {visibleMapped.slice(0, resultsLimit).map((property) => {
              const photo = [property.image, ...(Array.isArray(property.images) ? property.images : [])].find((candidate) => typeof candidate === "string" && /^https?:\/\//i.test(candidate));
              const selected = comparisonIds.includes(String(property.id));
              return (
                <article className="locahome-map-result-card" key={property.id}>
                  <button type="button" className="locahome-map-result-main" onClick={() => { setSelectedProperty(property); setSheetExpanded(true); setSheetMode("peek"); mapRef.current?.flyTo(approximatePoint(property), Math.max(mapRef.current.getZoom(), 13), { duration: .7 }); }}>
                    {photo ? <img src={photo} alt={property.title || copy.stay} loading="lazy" /> : <span className="locahome-map-result-placeholder"><svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10h-6v-6H9v6H3V10Z"/></svg></span>}
                    <span className="locahome-map-result-info"><strong>{property.title || copy.stay}</strong><small>{[property.city, property.bedrooms ? `${property.bedrooms} ${copy.bedrooms}` : "", property.max_guests ? `${property.max_guests} ${copy.guests}` : ""].filter(Boolean).join(" · ")}</small><b>{priceLabel(property)}</b>{ratingLabel(property) && <small className="locahome-map-result-rating">★ {ratingLabel(property).average_rating} ({ratingLabel(property).review_count})</small>}{distanceLabel(property) && <small>{copy.distance}: {distanceLabel(property)}</small>}</span>
                  </button>
                  <div className="locahome-map-result-actions">
                    <button type="button" className={isFavorite(property) ? "is-favorite" : ""} onClick={() => onToggleFavorite?.(property.id)} aria-label={isFavorite(property) ? copy.remove : copy.saved} aria-pressed={isFavorite(property)}>{isFavorite(property) ? "♥" : "♡"}</button>
                    <button type="button" className={selected ? "is-active" : ""} onClick={() => toggleComparison(property)} aria-pressed={selected}>{selected ? "✓" : "+"} {copy.compare}</button>
                  </div>
                </article>
              );
            })}
          </div>
          {mapped.length > 0 && visibleMapped.length === 0 && <p className="locahome-map-no-city-results">{copy.noFilteredResults}</p>}
          {visibleMapped.length > resultsLimit && <button type="button" className="locahome-map-sheet-action locahome-map-show-more" onClick={() => setResultsLimit((value) => value + 12)}>{copy.showMore}</button>}
        </div>
      </div>
      <div className="locahome-map-attribution">© Esri, Maxar, Earthstar Geographics, and the GIS User Community</div>
    </section>
  );
}
