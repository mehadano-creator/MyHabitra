import { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { compareRentalPrices, COUNTRY_MARKETS } from "./marketConfig.js";
import AuthModal from "./components/AuthModal.jsx";
import AccountDashboard from "./components/AccountDashboard.jsx";
import PublicProfilePage from "./PublicProfilePage.jsx";
import PropertyDetailModal from "./components/PropertyDetailModal.jsx";
import TripsMarketplace from "./components/TripsMarketplace.jsx";
import HotelMarketplace from "./components/HotelMarketplace.jsx";
import PropertyMap from "./components/PropertyMap.jsx";
import "./App.css";

const categories = [
  { id: "all", label: "Tout", icon: "✦" },
  { id: "Apartment", label: "Appartements", icon: "▦" },
  { id: "House", label: "Maisons", icon: "⌂" },
  { id: "Villa", label: "Villas", icon: "⌑" },
  { id: "Studio", label: "Studios", icon: "▤" },
  { id: "Student accommodation", label: "Étudiants", icon: "⌂" },
  { id: "Holiday rental", label: "Séjours", icon: "☼" },
  { id: "Serviced apartment", label: "Appart-hôtels", icon: "▣" },
  { id: "Office", label: "Bureaux", icon: "▤" },
  { id: "Coworking", label: "Coworking", icon: "▧" },
  { id: "Flexible space", label: "Espaces flexibles", icon: "◇" },
  { id: "Other", label: "Autres", icon: "✧" },
];

const languageCopy = {
  fr: { explore:"Explorer", how:"Comment ça marche", hotels:"Hôtels", trips:"Trips", host:"Devenir hôte", login:"Connexion", signup:"Créer un compte", eyebrow:"VOTRE PROCHAIN SÉJOUR COMMENCE ICI", intro:"Des locations choisies avec soin, pour vivre chaque séjour à votre façon.", destination:"Destination", destinationPlaceholder:"Ville, quartier ou logement", stayType:"Type de séjour", allTypes:"Tous les logements", search:"Rechercher", trust:"Des locations pour vos envies, partout.", exploreTitle:"Un séjour à votre image", exploreText:"Des espaces pour chaque moment de vie.", seeAll:"Voir toutes les locations", listings:"Des lieux à découvrir", emptyTitle:"Aucune annonce pour cette recherche", emptyText:"Essayez une autre destination ou une autre catégorie.", reset:"Réinitialiser la recherche", hostTitle:"Votre logement mérite d’être découvert.", hostText:"Présentez votre bien et échangez avec des voyageurs en toute simplicité.", hostButton:"Découvrir l’espace hôte", footer:"Contrôlez votre séjour." },
  en: { explore:"Explore", how:"How it works", hotels:"Hotels", trips:"Trips", host:"Become a host", login:"Log in", signup:"Create account", eyebrow:"YOUR NEXT STAY STARTS HERE", intro:"Thoughtfully selected rentals for stays that match your way of life.", destination:"Destination", destinationPlaceholder:"City, neighbourhood or property", stayType:"Stay type", allTypes:"All rentals", search:"Search", trust:"Rentals for every plan, everywhere.", exploreTitle:"A stay that feels like you", exploreText:"Spaces for every moment in life.", seeAll:"See all rentals", listings:"Places to discover", emptyTitle:"No rentals match this search", emptyText:"Try another destination or category.", reset:"Reset search", hostTitle:"Your property deserves to be discovered.", hostText:"Showcase your property and connect with guests with ease.", hostButton:"Explore the host space", footer:"Make your stay yours." },
  ar: { explore:"استكشف", how:"كيف تعمل المنصة", hotels:"فنادق", trips:"رحلات", host:"كن مضيفاً", login:"تسجيل الدخول", signup:"إنشاء حساب", eyebrow:"إقامتك القادمة تبدأ من هنا", intro:"إقامات مختارة بعناية لتعيش كل تجربة بالطريقة التي تحب.", destination:"الوجهة", destinationPlaceholder:"المدينة أو الحي أو السكن", stayType:"نوع الإقامة", allTypes:"جميع الإيجارات", search:"بحث", trust:"إيجارات تناسب خططك أينما كنت.", exploreTitle:"إقامة على ذوقك", exploreText:"مساحات تناسب كل لحظة في حياتك.", seeAll:"عرض جميع الإيجارات", listings:"أماكن لاكتشافها", emptyTitle:"لا توجد إعلانات مطابقة", emptyText:"جرّب وجهة أو فئة أخرى.", reset:"إعادة ضبط البحث", hostTitle:"مسكنك يستحق أن يكتشفه الجميع.", hostText:"اعرض عقارك وتواصل بسهولة مع الضيوف.", hostButton:"اكتشف فضاء المضيف", footer:"تحكّم في إقامتك." },

  de: { explore:"Entdecken", how:"So funktioniert es", hotels:"Hotels", trips:"Reisen", host:"Gastgeber werden", login:"Anmelden", signup:"Konto erstellen", eyebrow:"IHR NÄCHSTER AUFENTHALT BEGINNT HIER", intro:"Sorgfältig ausgewählte Mietunterkünfte für Aufenthalte ganz nach Ihrem Geschmack.", destination:"Reiseziel", destinationPlaceholder:"Stadt, Viertel oder Unterkunft", stayType:"Aufenthaltsart", allTypes:"Alle Mietunterkünfte", search:"Suchen", trust:"Mietunterkünfte für jeden Plan – überall.", exploreTitle:"Ein Aufenthalt ganz nach Ihrem Geschmack", exploreText:"Räume für jeden Moment des Lebens.", seeAll:"Alle Mietunterkünfte", listings:"Orte zum Entdecken", emptyTitle:"Keine passenden Angebote gefunden", emptyText:"Versuchen Sie ein anderes Reiseziel oder eine andere Kategorie.", reset:"Suche zurücksetzen", hostTitle:"Ihre Unterkunft verdient es, entdeckt zu werden.", hostText:"Präsentieren Sie Ihre Unterkunft und treten Sie ganz einfach mit Gästen in Kontakt.", hostButton:"Gastgeberbereich entdecken", footer:"Gestalten Sie Ihren Aufenthalt." },
  es: { explore:"Explorar", how:"Cómo funciona", hotels:"Hoteles", trips:"Viajes", host:"Ser anfitrión", login:"Iniciar sesión", signup:"Crear cuenta", eyebrow:"TU PRÓXIMA ESTANCIA EMPIEZA AQUÍ", intro:"Alojamientos seleccionados con cuidado para disfrutar cada estancia a tu manera.", destination:"Destino", destinationPlaceholder:"Ciudad, barrio o alojamiento", stayType:"Tipo de estancia", allTypes:"Todos los alquileres", search:"Buscar", trust:"Alquileres para cada plan, en cualquier lugar.", exploreTitle:"Una estancia a tu medida", exploreText:"Espacios para cada momento de la vida.", seeAll:"Ver todos los alquileres", listings:"Lugares por descubrir", emptyTitle:"No hay alojamientos para esta búsqueda", emptyText:"Prueba otro destino o categoría.", reset:"Restablecer búsqueda", hostTitle:"Tu alojamiento merece ser descubierto.", hostText:"Presenta tu propiedad y conecta fácilmente con los huéspedes.", hostButton:"Descubrir el espacio para anfitriones", footer:"Disfruta de tu estancia a tu manera." },
  it: { explore:"Esplora", how:"Come funziona", hotels:"Hotel", trips:"Viaggi", host:"Diventa host", login:"Accedi", signup:"Crea un account", eyebrow:"IL TUO PROSSIMO SOGGIORNO INIZIA QUI", intro:"Alloggi selezionati con cura per soggiorni in linea con il tuo stile.", destination:"Destinazione", destinationPlaceholder:"Città, quartiere o alloggio", stayType:"Tipo di soggiorno", allTypes:"Tutti gli affitti", search:"Cerca", trust:"Affitti per ogni esigenza, ovunque.", exploreTitle:"Un soggiorno su misura", exploreText:"Spazi per ogni momento della vita.", seeAll:"Vedi tutti gli affitti", listings:"Luoghi da scoprire", emptyTitle:"Nessun alloggio trovato", emptyText:"Prova un'altra destinazione o categoria.", reset:"Reimposta la ricerca", hostTitle:"Il tuo alloggio merita di essere scoperto.", hostText:"Presenta la tua proprietà e contatta facilmente gli ospiti.", hostButton:"Scopri lo spazio host", footer:"Vivi il soggiorno a modo tuo." }
};

const categoryTranslations = {
  en: { all:"All", Apartment:"Apartments", House:"Houses", Villa:"Villas", Studio:"Studios", "Student accommodation":"Student stays", "Holiday rental":"Holiday rentals", "Serviced apartment":"Serviced apartments", Office:"Offices", Coworking:"Coworking", "Flexible space":"Flexible spaces", Other:"Other" },
  ar: { all:"الكل", Apartment:"شقق", House:"منازل", Villa:"فيلات", Studio:"استوديوهات", "Student accommodation":"سكن الطلبة", "Holiday rental":"إيجارات العطلات", "Serviced apartment":"شقق فندقية", Office:"مكاتب", Coworking:"مساحات عمل مشتركة", "Flexible space":"مساحات مرنة", Other:"أخرى" },

  de: { all:"Alle", Apartment:"Wohnungen", House:"Häuser", Villa:"Villen", Studio:"Studios", "Student accommodation":"Studentenunterkünfte", "Holiday rental":"Ferienunterkünfte", "Serviced apartment":"Serviced Apartments", Office:"Büros", Coworking:"Coworking", "Flexible space":"Flexible Räume", Other:"Andere" },
  es: { all:"Todos", Apartment:"Apartamentos", House:"Casas", Villa:"Villas", Studio:"Estudios", "Student accommodation":"Alojamiento para estudiantes", "Holiday rental":"Alquiler vacacional", "Serviced apartment":"Apartamentos con servicios", Office:"Oficinas", Coworking:"Coworking", "Flexible space":"Espacios flexibles", Other:"Otros" },
  it: { all:"Tutti", Apartment:"Appartamenti", House:"Case", Villa:"Ville", Studio:"Monolocali", "Student accommodation":"Alloggi per studenti", "Holiday rental":"Case vacanza", "Serviced apartment":"Appartamenti con servizi", Office:"Uffici", Coworking:"Coworking", "Flexible space":"Spazi flessibili", Other:"Altro" }
};

const howCopy = {
  fr: { eyebrow:"SIMPLE, DU DÉBUT À LA FIN", title:"Louer n’a jamais été aussi simple", intro:"Quelques étapes pour préparer votre prochain séjour.", steps:[["01","Explorez","Trouvez le logement qui correspond à votre projet."],["02","Envoyez votre demande","Choisissez vos dates et échangez avec le propriétaire."],["03","Profitez de votre séjour","Votre réservation est confirmée par le propriétaire."]] },
  en: { eyebrow:"SIMPLE FROM START TO FINISH", title:"Renting made simple", intro:"Just a few steps to plan your next stay.", steps:[["01","Explore","Find a rental that fits your plans."],["02","Send your request","Choose your dates and connect with the host."],["03","Enjoy your stay","Your booking is confirmed by the host."]] },
  ar: { eyebrow:"بسهولة من البداية إلى النهاية", title:"الكراء أصبح أسهل", intro:"خطوات بسيطة لتحضير إقامتك القادمة.", steps:[["01","اكتشف","اعثر على السكن الذي يناسب خططك."],["02","أرسل طلبك","اختر التواريخ وتواصل مع المضيف."],["03","استمتع بإقامتك","يؤكد المضيف طلب الحجز."]] },

  de: { eyebrow:"EINFACH VON ANFANG BIS ENDE", title:"Mieten leicht gemacht", intro:"Nur wenige Schritte bis zu Ihrem nächsten Aufenthalt.", steps:[["01","Entdecken","Finden Sie eine Unterkunft, die zu Ihren Plänen passt."],["02","Anfrage senden","Wählen Sie Ihre Daten und kontaktieren Sie den Gastgeber."],["03","Aufenthalt genießen","Ihre Buchung wird vom Gastgeber bestätigt."]] },
  es: { eyebrow:"SENCILLO DE PRINCIPIO A FIN", title:"Alquilar nunca fue tan fácil", intro:"Solo unos pasos para preparar tu próxima estancia.", steps:[["01","Explora","Encuentra un alojamiento que se adapte a tus planes."],["02","Envía tu solicitud","Elige las fechas y contacta con el anfitrión."],["03","Disfruta tu estancia","El anfitrión confirma tu reserva."]] },
  it: { eyebrow:"SEMPLICE DALL'INIZIO ALLA FINE", title:"Affittare è più semplice", intro:"Pochi passaggi per organizzare il tuo prossimo soggiorno.", steps:[["01","Esplora","Trova un alloggio adatto ai tuoi programmi."],["02","Invia la richiesta","Scegli le date e contatta l'host."],["03","Goditi il soggiorno","La prenotazione viene confermata dall'host."]] }
};

function money(value, currency = "MAD", language = "fr") {
  const locale = ({fr:"fr-FR",en:"en-US",ar:"ar-MA",de:"de-DE",es:"es-ES",it:"it-IT"})[language] || "fr-FR";
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Number(value || 0)) + " " + currency;
}

const cardCopy = {
  fr:{verified:"Vérifié",fallback:"Logement à découvrir",location:"Emplacement à confirmer",bedrooms:"chambres",details:"Détails disponibles",view:"Découvrir le logement",period:"mois",remove:"Retirer des favoris",add:"Ajouter aux favoris"},
  en:{verified:"Verified",fallback:"Rental to discover",location:"Location to be confirmed",bedrooms:"bedrooms",details:"Details available",view:"View rental",period:"month",remove:"Remove from favourites",add:"Add to favourites"},
  ar:{verified:"موثّق",fallback:"سكن لاكتشافه",location:"الموقع قيد التأكيد",bedrooms:"غرف",details:"التفاصيل متاحة",view:"عرض السكن",period:"شهر",remove:"إزالة من المفضلة",add:"إضافة إلى المفضلة"},
  de:{verified:"Verifiziert",fallback:"Unterkunft entdecken",location:"Standort wird bestätigt",bedrooms:"Schlafzimmer",details:"Details verfügbar",view:"Unterkunft ansehen",period:"Monat",remove:"Aus Favoriten entfernen",add:"Zu Favoriten hinzufügen"},
  es:{verified:"Verificado",fallback:"Alojamiento por descubrir",location:"Ubicación por confirmar",bedrooms:"dormitorios",details:"Detalles disponibles",view:"Ver alojamiento",period:"mes",remove:"Quitar de favoritos",add:"Añadir a favoritos"},
  it:{verified:"Verificato",fallback:"Alloggio da scoprire",location:"Posizione da confermare",bedrooms:"camere",details:"Dettagli disponibili",view:"Scopri l'alloggio",period:"mese",remove:"Rimuovi dai preferiti",add:"Aggiungi ai preferiti"}
};

function expandSmartSearch(value) {
  const normalized = String(value || "").toLocaleLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[’']/g, " ");
  const aliases = [
    [/\\b(casa|kaza|casablanca|الدار البيضاء)\\b/g, "casablanca"],
    [/\\b(marrakech|marrakesh|mrakch|مراكش)\\b/g, "marrakech"],
    [/\\b(rabat|rbat|الرباط)\\b/g, "rabat"],
    [/\\b(tanger|tangier|طنجة)\\b/g, "tanger"],
    [/\\b(agadir|أكادير)\\b/g, "agadir"],
    [/\\b(appartement|apartment|flat|شقة|شقق)\\b/g, "apartment"],
    [/\\b(maison|house|دار|منزل)\\b/g, "house"],
    [/\\b(villa|فيلا)\\b/g, "villa"],
    [/\\b(studio|ستوديو)\\b/g, "studio"],
    [/\\b(plage|beach|البحر|بحر)\\b/g, "beach"],
    [/\\b(meuble|furnished|مفروش)\\b/g, "furnished"],
    [/\\b(wifi|wi fi|واي فاي)\\b/g, "wifi"],
    [/\\b(jardin|garden|حديقة)\\b/g, "garden"],
    [/\\b(piscine|pool|مسبح)\\b/g, "pool"],
    [/\\b(chambre|bedroom|غرفة)\\b/g, "bedroom"]
  ];
  let expanded = normalized;
  aliases.forEach(([pattern, replacement]) => { expanded = expanded.replace(pattern, replacement); });
  const budgetMatch = normalized.match(/(?:\\b(?:moins de|max|maximum|budget|under|below|less than)\\s*)?(\\d{2,7})\\s*(?:dh|dhs|mad|درهم)/i);
  const budget = budgetMatch ? Number(budgetMatch[1]) : null;
  const stopWords = new Set(["bghit"," بغيت","je","veux","un","une","des","de","du","a","à","f","fi","pour","the","a","in","with","and","near","proche","قريب","بغيت","ابحث","عن","في","من","درهم","dhs","mad","dh"]);
  const tokens = expanded.split(/[^\\p{L}\\p{N}]+/u).filter(token => token.length > 1 && !stopWords.has(token) && !/^\\d+$/.test(token));
  return { tokens: [...new Set(tokens)], budget };
}

function PropertyCard({ property, onOpen, isFavorite, onToggleFavorite, isCompared, onToggleCompare, compareDisabled, language, reviewSummary }) {
  const image = property.image || property.images?.[0];
  const copy = cardCopy[language] || cardCopy.fr;
  const compareLabel = ({fr:"Comparer",en:"Compare",ar:"قارن",de:"Vergleichen",es:"Comparar",it:"Confronta"})[language] || "Comparer";
  return <article className="property-card">
    <div className="property-photo" onClick={onOpen} role="button" tabIndex={0} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) onOpen(); }}>
      <button className={isFavorite?"favorite-button active":"favorite-button"} aria-label={isFavorite?copy.remove:copy.add} onClick={(event)=>{event.stopPropagation();onToggleFavorite();}}>{isFavorite?"♥":"♡"}</button>
      {image ? <img src={image} alt={property.title || "Logement à louer"} loading="lazy" /> : <div className="photo-placeholder">LocaHome</div>}

      {property.is_verified && <span className="verified-tag">✓ {copy.verified}</span>}
    </div>
    <div className="property-info">
      <div className="property-heading"><h3><a href={"/?rental="+encodeURIComponent(property.id)} onClick={(event)=>{event.preventDefault();onOpen();}}>{property.title || copy.fallback}</a></h3></div>
      <p>{[property.city, property.country].filter(Boolean).join(", ") || copy.location}</p>
      {reviewSummary && Number(reviewSummary.review_count) > 0 && <p className="property-rating" aria-label={Number(reviewSummary.average_rating).toFixed(1) + " / 5"}><span>★</span> <strong>{Number(reviewSummary.average_rating).toFixed(1)}</strong> <small>({reviewSummary.review_count})</small></p>}
      <p className="property-meta">{property.bedrooms ? property.bedrooms + (" "+copy.bedrooms+" · ") : ""}{property.area ? property.area + " m²" : copy.details}</p>
      <strong>{property.discount_percent && Number(property.discount_percent)>0 && Number(property.discount_percent)<=80 && (!property.discount_start || property.discount_start<=new Date().toISOString().slice(0,10)) && (!property.discount_end || property.discount_end>=new Date().toISOString().slice(0,10)) ? <><del className="property-old-price">{money(property.price,property.currency,language)}</del> {money(Number(property.price)*(1-Number(property.discount_percent)/100),property.currency,language)} <span className="property-discount-tag">-{Number(property.discount_percent)}%</span></> : money(property.price, property.currency, language)} <small>/ {property.rental_period || copy.period}</small></strong>
      <button className="property-open-button" onClick={onOpen}>{copy.view}</button>
      <button className={isCompared?"compare-listing-button selected":"compare-listing-button"} disabled={compareDisabled&&!isCompared} onClick={onToggleCompare}>{isCompared?"✓ ":"＋ "}{compareLabel}</button>
    </div>
  </article>;
}

function CompareRentalsModal({ properties, language, onClose, onRemove }) {
  const labels = {
    fr:{title:"Comparer les logements",price:"Prix",period:"Période",location:"Emplacement",type:"Type",area:"Surface",bedrooms:"Chambres",bathrooms:"Salles de bain",guests:"Capacité",amenities:"Équipements",verified:"Annonce vérifiée",remove:"Retirer",close:"Fermer",empty:"Non précisé"},
    en:{title:"Compare rentals",price:"Price",period:"Billing period",location:"Location",type:"Type",area:"Area",bedrooms:"Bedrooms",bathrooms:"Bathrooms",guests:"Guest capacity",amenities:"Amenities",verified:"Verified listing",remove:"Remove",close:"Close",empty:"Not specified"},
    ar:{title:"مقارنة أماكن الإقامة",price:"السعر",period:"الفترة",location:"الموقع",type:"النوع",area:"المساحة",bedrooms:"غرف النوم",bathrooms:"الحمامات",guests:"عدد الضيوف",amenities:"التجهيزات",verified:"إعلان موثّق",remove:"إزالة",close:"إغلاق",empty:"غير محدد"},
    de:{title:"Unterkünfte vergleichen",price:"Preis",period:"Zeitraum",location:"Standort",type:"Typ",area:"Fläche",bedrooms:"Schlafzimmer",bathrooms:"Badezimmer",guests:"Gäste",amenities:"Ausstattung",verified:"Verifiziertes Angebot",remove:"Entfernen",close:"Schließen",empty:"Nicht angegeben"},
    es:{title:"Comparar alojamientos",price:"Precio",period:"Periodo",location:"Ubicación",type:"Tipo",area:"Superficie",bedrooms:"Dormitorios",bathrooms:"Baños",guests:"Huéspedes",amenities:"Servicios",verified:"Anuncio verificado",remove:"Quitar",close:"Cerrar",empty:"Sin especificar"},
    it:{title:"Confronta alloggi",price:"Prezzo",period:"Periodo",location:"Posizione",type:"Tipo",area:"Superficie",bedrooms:"Camere",bathrooms:"Bagni",guests:"Ospiti",amenities:"Servizi",verified:"Annuncio verificato",remove:"Rimuovi",close:"Chiudi",empty:"Non specificato"}
  };
  const t=labels[language]||labels.fr;
  const rows=[
    [t.price,p=>money(p.price,p.currency,language)],
    [t.period,p=>p.rental_period||t.empty],
    [t.location,p=>[p.city,p.country].filter(Boolean).join(", ")||t.empty],
    [t.type,p=>p.property_type||p.type||t.empty],
    [t.area,p=>p.area?String(p.area)+" m²":t.empty],
    [t.bedrooms,p=>p.bedrooms??t.empty],
    [t.bathrooms,p=>p.bathrooms??t.empty],
    [t.guests,p=>p.max_guests??t.empty],
    [t.verified,p=>p.is_verified?"✓":"—"],
    [t.amenities,p=>Array.isArray(p.amenities)&&p.amenities.length?p.amenities.join(", "):t.empty]
  ];
  return <div className="compare-modal-backdrop" role="presentation" onClick={onClose}>
    <section className="compare-modal" role="dialog" aria-modal="true" aria-label={t.title} onClick={event=>event.stopPropagation()}>
      <div className="compare-modal-heading"><h2>{t.title}</h2><button onClick={onClose} aria-label={t.close}>×</button></div>
      <div className="compare-table-scroll"><table className="compare-table"><thead><tr><th></th>{properties.map(p=><th key={p.id}><span>{p.title||"LocaHome"}</span><button onClick={()=>onRemove(p.id)}>{t.remove}</button></th>)}</tr></thead><tbody>{rows.map(([label,value])=><tr key={label}><th>{label}</th>{properties.map(p=><td key={p.id}>{value(p)}</td>)}</tr>)}</tbody></table></div>
      <button className="compare-close-button" onClick={onClose}>{t.close}</button>
    </section>
  </div>;
}

export default function App() {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [budgetLimit, setBudgetLimit] = useState("5000");
  const [budgetCurrency, setBudgetCurrency] = useState("MAD");
  const [minimumPrice, setMinimumPrice] = useState("");
  const [maximumPrice, setMaximumPrice] = useState("");
  const [priceCurrency, setPriceCurrency] = useState("MAD");
  const [minimumBedrooms, setMinimumBedrooms] = useState("0");
  const [minimumGuests, setMinimumGuests] = useState("1");
  const [rentalPeriod, setRentalPeriod] = useState("all");
  const [reviewSummaries, setReviewSummaries] = useState({});
  const [error, setError] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [publicProfileId, setPublicProfileId] = useState(() => new URLSearchParams(window.location.search).get("profile"));
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [recentIds, setRecentIds] = useState(() => { try { return JSON.parse(window.localStorage.getItem("locahome_recently_viewed") || "[]").map(String).slice(0,4); } catch { return []; } });
  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [language, setLanguage] = useState(() => { try { const saved = window.localStorage.getItem("locahome_language"); return ["en","ar","de","es","it"].includes(saved) ? saved : "fr"; } catch { return "fr"; } });
  const t = languageCopy[language];
  const how = howCopy[language];

  useEffect(() => {
    try { window.localStorage.setItem("locahome_language", language); } catch { /* Storage may be unavailable. */ }
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user || null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user || null));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    if (!user || !supabase) { setFavoriteIds([]); return () => { active = false; }; }
    supabase.from("user_favorites").select("entity_id").eq("user_id", user.id).eq("entity_type", "property")
      .then(({ data }) => { if (active) setFavoriteIds((data || []).map(item => String(item.entity_id))); });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    try { window.localStorage.setItem("locahome_recently_viewed", JSON.stringify(recentIds.slice(0,4))); } catch { /* Storage may be unavailable. */ }
  }, [recentIds]);

  useEffect(() => {
    if (!selectedProperty?.id) return;
    const id = String(selectedProperty.id);
    setRecentIds(current => [id, ...current.filter(value => value !== id)].slice(0,4));
  }, [selectedProperty?.id]);

  function toggleCompare(property) {
    const id=String(property.id);
    setCompareIds(current=>current.includes(id)?current.filter(value=>value!==id):current.length<3?[...current,id]:current);
  }

  async function toggleFavorite(property) {
    if (!user) { setAuthOpen(true); return; }
    const id = String(property.id);
    const exists = favoriteIds.includes(id);
    if (exists) {
      const { error: removeError } = await supabase.from("user_favorites").delete().eq("user_id", user.id).eq("entity_type", "property").eq("entity_id", id);
      if (!removeError) setFavoriteIds(old => old.filter(value => value !== id));
    } else {
      const { error: addError } = await supabase.from("user_favorites").insert({ user_id: user.id, entity_type: "property", entity_id: id });
      if (!addError) setFavoriteIds(old => [...old, id]);
    }
  }

  useEffect(() => {
    const rentalId = new URLSearchParams(window.location.search).get("rental");
    if (!rentalId || !supabase) return;
    let active = true;
    supabase.from("properties")
      .select("id,title,description,city,country,type,property_type,price,currency,discount_percent,discount_start,discount_end,area,bedrooms,bathrooms,max_guests,amenities,image,images,rental_period,is_verified,moderation_status,availability_status")
      .eq("id", rentalId).eq("type","Rent").eq("moderation_status","published")
      .neq("property_type","Commercial").eq("availability_status","available").is("owner_archived_at",null)
      .maybeSingle()
      .then(({data}) => { if(active && data) setSelectedProperty(data); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const canonical = document.querySelector('link[rel="canonical"]');
    const description = document.querySelector('meta[name="description"]');
    const ogTitle = document.querySelector('meta[property="og:title"]');
    const ogDescription = document.querySelector('meta[property="og:description"]');
    const base = window.location.origin + window.location.pathname;
    if (!selectedProperty) {
      document.title = "LocaHome — " + (language==="en"?"Find your stay, anywhere":language==="ar"?"اعثر على إقامتك أينما كنت":language==="de"?"Finden Sie Ihre Unterkunft überall":language==="es"?"Encuentra tu estancia en cualquier lugar":language==="it"?"Trova il tuo soggiorno ovunque":"Trouvez votre séjour, partout");
      if(canonical) canonical.href = base;
      if(description) description.content = language==="en"?"Find rental homes, apartments, holiday stays and hotels worldwide with LocaHome.":language==="ar"?"اكتشف مساكن وشققاً للإيجار حول العالم مع LocaHome.":"Découvrez des logements à louer partout dans le monde avec LocaHome.";
      if(ogTitle) ogTitle.content = document.title;
      if(ogDescription && description) ogDescription.content = description.content;
      document.getElementById("locahome-rental-schema")?.remove();
      return;
    }
    const rentalUrl = base + "?rental=" + encodeURIComponent(selectedProperty.id);
    window.history.replaceState({}, "", rentalUrl);
    const place = [selectedProperty.city,selectedProperty.country].filter(Boolean).join(", ");
    const title = selectedProperty.title + (place ? " — " + place : "") + " | LocaHome";
    const summary = (selectedProperty.description || "Rental accommodation on LocaHome.").replace(/\s+/g," ").slice(0,280);
    document.title = title;
    if(canonical) canonical.href = rentalUrl;
    if(description) description.content = summary;
    if(ogTitle) ogTitle.content = title;
    if(ogDescription) ogDescription.content = summary;    const schema = document.createElement("script");
    schema.id = "locahome-rental-schema";
    schema.type = "application/ld+json";
    schema.textContent = JSON.stringify({
      "@context":"https://schema.org","@type":"Accommodation","name":selectedProperty.title,
      "description":summary,"url":rentalUrl,"address":{"@type":"PostalAddress","addressLocality":selectedProperty.city||undefined,"addressCountry":selectedProperty.country||undefined},
      "image":selectedProperty.images?.length?selectedProperty.images:(selectedProperty.image?[selectedProperty.image]:undefined),
      "offers":{"@type":"Offer","price":Number(selectedProperty.price||0),"priceCurrency":selectedProperty.currency||"MAD","availability":"https://schema.org/InStock"}
    });
    document.getElementById("locahome-rental-schema")?.remove();
    document.head.appendChild(schema);
    return () => schema.remove();
  }, [selectedProperty,language]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        setError("La connexion au service est momentanément indisponible.");
        setLoading(false);
        return;
      }
      const { data, error: requestError } = await supabase
        .from("properties")
        .select("id,title,description,city,country,type,property_type,price,currency,discount_percent,discount_start,discount_end,area,bedrooms,bathrooms,max_guests,amenities,image,images,rental_period,is_verified,moderation_status,availability_status,availability_start,availability_end,owner_archived_at")
        .is("owner_archived_at", null)
        .eq("moderation_status", "published")
        .eq("availability_status", "available")
        .eq("type", "Rent")
        .neq("property_type", "Commercial")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (!active) return;
      if (requestError) setError("Impossible de charger les annonces pour le moment.");
      else setProperties(data || []);
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const ids = properties.map(item => item.id).filter(Boolean);
    if (!ids.length || !supabase) { setReviewSummaries({}); return () => { active = false; }; }
    supabase.from("property_review_summaries")
      .select("property_id,average_rating,review_count")
      .in("property_id", ids)
      .then(({ data, error: summaryError }) => {
        if (!active) return;
        if (summaryError) { setReviewSummaries({}); return; }
        setReviewSummaries(Object.fromEntries((data || []).map(item => [String(item.property_id), item])));
      });
    return () => { active = false; };
  }, [properties]);

  const visibleProperties = useMemo(() => {
    const smart = expandSmartSearch(query);
    const filtered = properties.filter((item) => {
      const matchesCategory = category === "all" || String(item.property_type || "").toLowerCase() === category.toLowerCase();
      const haystack = [item.title, item.description, item.city, item.country, item.property_type, item.type, ...(Array.isArray(item.amenities) ? item.amenities : [])].filter(Boolean).join(" ").toLocaleLowerCase(language).normalize("NFD").replace(/[\\u0300-\\u036f]/g, "");
      const matchesWords = smart.tokens.every(token => haystack.includes(token));
      const matchesBudget = smart.budget === null || Number(item.price || 0) <= smart.budget;
      const price = Number(item.price || 0);
      const hasPriceFilter = minimumPrice !== "" || maximumPrice !== "";
      const matchesCurrency = !hasPriceFilter || String(item.currency || "MAD").toUpperCase() === priceCurrency;
      const matchesMinimumPrice = minimumPrice === "" || price >= Number(minimumPrice);
      const matchesMaximumPrice = maximumPrice === "" || price <= Number(maximumPrice);
      const matchesBedrooms = minimumBedrooms === "0" || Number(item.bedrooms || 0) >= Number(minimumBedrooms);
      const matchesGuests = minimumGuests === "1" || Number(item.max_guests || 0) >= Number(minimumGuests);
      const matchesPeriod = rentalPeriod === "all" || String(item.rental_period || "").toLowerCase() === rentalPeriod;
      return matchesCategory && matchesWords && matchesBudget && matchesCurrency && matchesMinimumPrice && matchesMaximumPrice && matchesBedrooms && matchesGuests && matchesPeriod;
    });
    return [...filtered].sort((a,b) => {
      if (sortBy === "price-asc") return compareRentalPrices(a,b,"asc");
      if (sortBy === "price-desc") return compareRentalPrices(a,b,"desc");
      return new Date(b.created_at||0).getTime()-new Date(a.created_at||0).getTime();
    });
  }, [properties,category,query,sortBy,language,minimumPrice,maximumPrice,priceCurrency,minimumBedrooms,minimumGuests,rentalPeriod]);

  const smartRecommendations = useMemo(() => {
    const interestIds = new Set([...favoriteIds, ...recentIds].map(String));
    const signals = properties.filter(item => interestIds.has(String(item.id)));
    const preferredCities = new Set(signals.map(item => String(item.city || "").toLowerCase()).filter(Boolean));
    const preferredTypes = new Set(signals.map(item => String(item.property_type || "").toLowerCase()).filter(Boolean));
    return properties.map(item => {
      const amenities = Array.isArray(item.amenities) ? item.amenities.length : 0;
      const photos = (Array.isArray(item.images) ? item.images.length : 0) + (item.image ? 1 : 0);
      let score = (item.is_verified ? 3 : 0) + (item.description && String(item.description).length >= 100 ? 2 : 0);
      score += photos >= 3 ? 2 : photos > 0 ? 1 : 0;
      score += amenities >= 5 ? 2 : amenities >= 2 ? 1 : 0;
      score += item.area ? 1 : 0;
      score += item.max_guests ? 1 : 0;
      score += preferredCities.has(String(item.city || "").toLowerCase()) ? 3 : 0;
      score += preferredTypes.has(String(item.property_type || "").toLowerCase()) ? 2 : 0;
      score -= interestIds.has(String(item.id)) ? 5 : 0;
      return { item, score };
    }).sort((a,b) => b.score-a.score || Number(b.item.is_verified)-Number(a.item.is_verified))
      .slice(0,3).map(entry=>entry.item);
  }, [properties, favoriteIds, recentIds]);

  const budgetRadarResults = useMemo(() => {
    const limit = Number(budgetLimit);
    if (!Number.isFinite(limit) || limit <= 0) return [];
    return properties.filter(item =>
      String(item.currency || "MAD").toUpperCase() === budgetCurrency &&
      Number(item.price || 0) > 0 &&
      Number(item.price) <= limit
    ).sort((a,b) => Number(a.price)-Number(b.price)).slice(0,3);
  }, [properties, budgetLimit, budgetCurrency]);

  const selectedComparables = useMemo(() => {
    if (!selectedProperty) return [];
    const same = value => String(value || "").trim().toLocaleLowerCase();
    if (!same(selectedProperty.city) || !same(selectedProperty.property_type || selectedProperty.type)) return [];
    return properties.filter(item =>
      String(item.id) !== String(selectedProperty.id) &&
      same(item.city) === same(selectedProperty.city) &&
      same(item.country) === same(selectedProperty.country) &&
      same(item.property_type || item.type) === same(selectedProperty.property_type || selectedProperty.type) &&
      same(item.currency || "MAD") === same(selectedProperty.currency || "MAD") &&
      same(item.rental_period) === same(selectedProperty.rental_period) &&
      Number(item.price) > 0
    ).slice(0, 100);
  }, [properties, selectedProperty]);

  if (publicProfileId) return <PublicProfilePage supabase={supabase} profileId={publicProfileId} lang={language} onBack={() => { window.history.replaceState({}, "", window.location.pathname); setPublicProfileId(null); }} />;

  return <div className="app-shell">
    <header className="site-header">
      <a className="brand" href="/" aria-label="LocaHome accueil"><img src="/locahome-mark.svg" alt="" /><span>Loca<span className="brand-accent">Home</span></span></a>
      <nav className="desktop-nav"><a className="active" href="#explore">{t.explore}</a><a href="#how">{t.how}</a><a href="#hotels">{t.hotels}</a><a href="#trips">{t.trips}</a><a href="#host">{t.host}</a></nav>
      <div className="header-actions"><select className="language-button" aria-label="Language" value={language} onChange={e=>setLanguage(e.target.value)}><option value="fr">FR</option><option value="en">EN</option><option value="ar">AR</option><option value="de">DE</option><option value="es">ES</option><option value="it">IT</option></select>{user ? <button className="signup-button" onClick={() => setAccountOpen(true)}>Mon espace</button> : <><button className="login-button" onClick={() => setAuthOpen(true)}>{t.login}</button><button className="signup-button" onClick={() => setAuthOpen(true)}>{t.signup}</button></>}</div>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><i /> {t.eyebrow}</span>
          <h1>{language==="fr"?<>Trouvez un lieu<br/>qui vous <em>ressemble.</em></>:language==="en"?<>Find a place<br/>that feels like <em>you.</em></>:language==="ar"?<>اعثر على مكان<br/>يناسب <em>ذوقك.</em></>:language==="de"?<>Finden Sie einen Ort,<br/>der zu <em>Ihnen passt.</em></>:language==="es"?<>Encuentra un lugar<br/>que vaya <em>contigo.</em></>:language==="it"?<>Trova un luogo<br/>che ti <em>rappresenti.</em></>:<>Trouvez un lieu<br/>qui vous <em>ressemble.</em></>}</h1>
          <p>{t.intro}</p>
          <div className="search-panel">
            <label className="search-field"><span className="search-icon">⌕</span><span><small>{t.destination}</small><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.destinationPlaceholder} /></span></label>
            <span className="search-divider" />
            <label className="search-field compact"><span className="search-icon">⌑</span><span><small>{t.stayType}</small><select value={category} onChange={(e) => setCategory(e.target.value)}><option value="all">{t.allTypes}</option>{categories.slice(1).map(c => <option key={c.id} value={c.id}>{categoryTranslations[language]?.[c.id]||c.label}</option>)}</select></span></label>            <button className="search-submit" onClick={() => document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" })}><span>⌕</span> {t.search}</button>
          </div>
          <div className="hero-trust"><span>✦</span> {t.trust}</div>
        </div>
        <div className="hero-visual">
          <div className="hero-image-main"><img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85" alt="Intérieur lumineux et élégant" /></div>
          <div className="hero-image-small"><img src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=700&q=85" alt="Salon contemporain" /></div>
          <div className="floating-note"><span className="note-icon">⌂</span><span><strong>Votre espace, votre rythme</strong><small>Réservez en toute simplicité</small></span></div>
          <div className="hero-orbit" />
        </div>
      </section>

      {smartRecommendations.length > 0 && <section className="smart-picks-section" aria-label="Smart rental recommendations">
        <div className="section-top"><div><span className="eyebrow">{language==="ar"?"اكتشاف ذكي":language==="en"?"SMART DISCOVERY":language==="de"?"INTELLIGENTE ENTDECKUNGEN":language==="es"?"DESCUBRIMIENTO INTELIGENTE":language==="it"?"SCOPERTA INTELLIGENTE":"DÉCOUVERTE INTELLIGENTE"}</span><h2>{language==="ar"?"اقتراحات تستحق اكتشافك":language==="en"?"Stays worth discovering":language==="de"?"Unterkünfte zum Entdecken":language==="es"?"Estancias que merece la pena descubrir":language==="it"?"Soggiorni da scoprire":"Des séjours à découvrir"}</h2><p>{language==="ar"?"ترتيب ذكي يعتمد على جودة تفاصيل الإعلان وتفضيلاتك المحفوظة.":language==="en"?"Ranked using listing quality and the places you have saved or viewed.":language==="de"?"Sortiert nach Angebotsqualität und Ihren gespeicherten oder angesehenen Unterkünften.":language==="es"?"Ordenados según la calidad del anuncio y tus alojamientos guardados o vistos.":language==="it"?"Ordinati in base alla qualità dell'annuncio e agli alloggi salvati o visualizzati.":"Une sélection classée selon la qualité des annonces et vos favoris ou consultations."}</p></div><span className="smart-picks-mark">✦ LocaHome</span></div>
        <div className="property-grid">{smartRecommendations.map(item=><PropertyCard key={"smart-"+item.id} property={item} onOpen={()=>{window.history.replaceState({},"",window.location.pathname+"?rental="+encodeURIComponent(item.id));setSelectedProperty(item);}} isFavorite={favoriteIds.includes(String(item.id))} onToggleFavorite={()=>toggleFavorite(item)} isCompared={compareIds.includes(String(item.id))} onToggleCompare={()=>toggleCompare(item)} compareDisabled={compareIds.length>=3} language={language} reviewSummary={reviewSummaries[String(item.id)]}/>)}</div>
      </section>}

      <section className="budget-radar-section" aria-label="Smart rental budget planner">
        <div className="budget-radar-copy">
          <span className="eyebrow">{language==="ar"?"رادار الميزانية الذكي":language==="en"?"SMART BUDGET RADAR":language==="de"?"INTELLIGENTER BUDGET-RADAR":language==="es"?"RADAR DE PRESUPUESTO INTELIGENTE":language==="it"?"RADAR BUDGET INTELLIGENTE":"RADAR BUDGET INTELLIGENT"}</span>
          <h2>{language==="ar"?"شنو تقدر تكري بميزانيتك؟":language==="en"?"What can you rent within your budget?":language==="de"?"Was können Sie mit Ihrem Budget mieten?":language==="es"?"¿Qué puedes alquilar con tu presupuesto?":language==="it"?"Cosa puoi affittare con il tuo budget?":"Que pouvez-vous louer avec votre budget ?"}</h2>
          <p>{language==="ar"?"حدد ميزانيتك وشوف الإعلانات المتاحة فعلياً بنفس العملة، مرتبة من الأرخص.":language==="en"?"Set your budget to see real available listings in the same currency, ranked from lowest price.":language==="de"?"Legen Sie Ihr Budget fest und sehen Sie verfügbare Angebote in derselben Währung, nach Preis sortiert.":language==="es"?"Indica tu presupuesto y descubre anuncios disponibles en la misma moneda, ordenados por precio.":language==="it"?"Imposta il budget e scopri gli annunci disponibili nella stessa valuta, ordinati per prezzo.":"Indiquez votre budget pour découvrir les annonces disponibles dans la même devise, classées du prix le plus bas."}</p>
          <div className="budget-radar-controls">
            <label><span>{language==="ar"?"الميزانية القصوى":language==="en"?"Your maximum budget":language==="de"?"Ihr maximales Budget":language==="es"?"Tu presupuesto máximo":language==="it"?"Budget massimo":"Votre budget maximum"}</span><input type="number" min="1" step="100" value={budgetLimit} onChange={event=>setBudgetLimit(event.target.value)} /></label>
            <label><span>{language==="ar"?"العملة":language==="en"?"Currency":language==="de"?"Währung":language==="es"?"Moneda":language==="it"?"Valuta":"Devise"}</span><select value={budgetCurrency} onChange={event=>setBudgetCurrency(event.target.value)}>{[...new Set(COUNTRY_MARKETS.map(market=>market.currency))].sort().map(currency=><option key={currency} value={currency}>{currency}</option>)}</select></label>
          </div>
          <div className="budget-radar-count">{budgetRadarResults.length ? (language==="ar"?"أفضل "+budgetRadarResults.length+" اختيارات ضمن ميزانيتك":language==="en"?budgetRadarResults.length+" best matches within budget":language==="de"?budgetRadarResults.length+" passende Angebote im Budget":language==="es"?budgetRadarResults.length+" opciones dentro de tu presupuesto":language==="it"?budgetRadarResults.length+" soluzioni nel tuo budget":budgetRadarResults.length+" correspondance(s) dans votre budget") : (language==="ar"?"ما لقيناش إعلاناً مطابقاً حالياً. جرّب ميزانية أخرى.":language==="en"?"No matching listing right now. Try another budget.":language==="de"?"Derzeit keine passenden Angebote. Versuchen Sie ein anderes Budget.":language==="es"?"No hay anuncios coincidentes. Prueba otro presupuesto.":language==="it"?"Nessun annuncio corrispondente. Prova un altro budget.":"Aucune annonce correspondante pour le moment. Essayez un autre budget.")}</div>
        </div>
        <div className="budget-radar-results">{budgetRadarResults.length ? <div className="property-grid">{budgetRadarResults.map(item=><PropertyCard key={"budget-"+item.id} property={item} onOpen={()=>{window.history.replaceState({},"",window.location.pathname+"?rental="+encodeURIComponent(item.id));setSelectedProperty(item);}} isFavorite={favoriteIds.includes(String(item.id))} onToggleFavorite={()=>toggleFavorite(item)} isCompared={compareIds.includes(String(item.id))} onToggleCompare={()=>toggleCompare(item)} compareDisabled={compareIds.length>=3} language={language} reviewSummary={reviewSummaries[String(item.id)]}/>)}</div> : <div className="budget-radar-empty">✦ <span>{language==="ar"?"الميزانية كتتبدل والاقتراحات كتتحدث مباشرة.":language==="en"?"Change your budget and results update instantly.":language==="de"?"Ändern Sie Ihr Budget – die Ergebnisse aktualisieren sich sofort.":language==="es"?"Cambia tu presupuesto y los resultados se actualizan al instante.":language==="it"?"Modifica il budget: i risultati si aggiornano subito.":"Modifiez votre budget : les résultats se mettent à jour instantanément."}</span></div>}</div>
      </section>

      <section className="explore-section" id="explore">
        <div className="section-top"><div><span className="eyebrow">EXPLOREZ SELON VOS ENVIES</span><h2>{t.exploreTitle}</h2><p>{t.exploreText}</p></div><button className="see-all" onClick={()=>{setQuery("");setCategory("all");}}>{t.seeAll} <span>↗</span></button></div>
        <div className="category-row">{categories.map(c => <button key={c.id} className={category === c.id ? "category-chip selected" : "category-chip"} onClick={() => setCategory(c.id)}><span>{c.icon}</span>{categoryTranslations[language]?.[c.id]||c.label}</button>)}</div>
        <div className="advanced-rental-filters" aria-label={language==="ar"?"فلاتر البحث المتقدم":language==="en"?"Advanced rental filters":"Filtres avancés"}>
          <label><span>{language==="ar"?"العملة":language==="en"?"Currency":"Devise"}</span><select value={priceCurrency} onChange={event=>setPriceCurrency(event.target.value)}>{[...new Set(properties.map(item=>String(item.currency||"MAD").toUpperCase()))].sort().map(currency=><option key={currency} value={currency}>{currency}</option>)}</select></label>
          <label><span>{language==="ar"?"الثمن الأدنى":language==="en"?"Min price":"Prix min."}</span><input type="number" min="0" value={minimumPrice} onChange={event=>setMinimumPrice(event.target.value)} placeholder="—"/></label>
          <label><span>{language==="ar"?"الثمن الأقصى":language==="en"?"Max price":"Prix max."}</span><input type="number" min="0" value={maximumPrice} onChange={event=>setMaximumPrice(event.target.value)} placeholder="—"/></label>
          <label><span>{language==="ar"?"غرف النوم":language==="en"?"Bedrooms":"Chambres min."}</span><select value={minimumBedrooms} onChange={event=>setMinimumBedrooms(event.target.value)}><option value="0">{language==="ar"?"الكل":language==="en"?"Any":"Toutes"}</option>{[1,2,3,4,5].map(value=><option key={value} value={String(value)}>{value}+</option>)}</select></label>
          <label><span>{language==="ar"?"عدد الضيوف":language==="en"?"Guests":"Voyageurs"}</span><select value={minimumGuests} onChange={event=>setMinimumGuests(event.target.value)}>{[1,2,3,4,5,6,8,10].map(value=><option key={value} value={String(value)}>{value}+</option>)}</select></label>
          <label><span>{language==="ar"?"مدة الكراء":language==="en"?"Rental period":"Durée"}</span><select value={rentalPeriod} onChange={event=>setRentalPeriod(event.target.value)}><option value="all">{language==="ar"?"الكل":language==="en"?"Any":"Toutes"}</option>{["daily","weekly","monthly","yearly"].map(value=><option key={value} value={value}>{({daily:language==="ar"?"يومي":language==="en"?"Daily":"Jour",weekly:language==="ar"?"أسبوعي":language==="en"?"Weekly":"Semaine",monthly:language==="ar"?"شهري":language==="en"?"Monthly":"Mois",yearly:language==="ar"?"سنوي":language==="en"?"Yearly":"Année"})[value]}</option>)}</select></label>
          <button type="button" onClick={()=>{setMinimumPrice("");setMaximumPrice("");setPriceCurrency("MAD");setMinimumBedrooms("0");setMinimumGuests("1");setRentalPeriod("all");}}>{language==="ar"?"مسح الفلاتر":language==="en"?"Clear filters":"Effacer les filtres"}</button>
        </div>
        <div className="listing-heading"><h3>{t.listings}</h3><div className="listing-tools"><span>{loading ? (language==="en"?"Loading…":language==="ar"?"جارٍ التحميل…":language==="de"?"Lädt…":language==="es"?"Cargando…":language==="it"?"Caricamento…":"Chargement…") : visibleProperties.length + " " + (language==="en"?"rentals":language==="ar"?"إعلاناً":language==="de"?"Unterkünfte":language==="es"?"alojamientos":language==="it"?"alloggi":"annonces")}</span><label className="sort-control"><span>{language==="ar"?"ترتيب":language==="en"?"Sort":language==="de"?"Sortieren":language==="es"?"Ordenar":language==="it"?"Ordina":"Trier"}</span><select value={sortBy} onChange={event=>setSortBy(event.target.value)} aria-label={language==="ar"?"ترتيب النتائج":"Sort results"}><option value="newest">{language==="ar"?"الأحدث":language==="en"?"Newest":language==="de"?"Neueste":language==="es"?"Más recientes":language==="it"?"Più recenti":"Plus récentes"}</option><option value="price-asc">{language==="ar"?"الأقل سعراً":language==="en"?"Lowest price":language==="de"?"Niedrigster Preis":language==="es"?"Precio más bajo":language==="it"?"Prezzo più basso":"Prix croissant"}</option><option value="price-desc">{language==="ar"?"الأعلى سعراً":language==="en"?"Highest price":language==="de"?"Höchster Preis":language==="es"?"Precio más alto":language==="it"?"Prezzo più alto":"Prix décroissant"}</option></select></label></div></div>
        {error && <div className="notice">{error}</div>}
        {!loading && !error && visibleProperties.length === 0 && <div className="empty-state"><span>⌂</span><h3>{t.emptyTitle}</h3><p>{t.emptyText}</p><button onClick={() => { setQuery(""); setCategory("all"); }}>{t.reset}</button></div>}
        <div className="listings-map-layout">
          <div className="listings-column">
            {loading && <div className="loading-grid">{[1,2,3,4].map(n => <div className="skeleton" key={n} />)}</div>}
            <div className="property-grid">{visibleProperties.map(item => <PropertyCard key={item.id} property={item} onOpen={() => { window.history.replaceState({}, "", window.location.pathname + "?rental=" + encodeURIComponent(item.id)); setSelectedProperty(item); }} isFavorite={favoriteIds.includes(String(item.id))} onToggleFavorite={() => toggleFavorite(item)} isCompared={compareIds.includes(String(item.id))} onToggleCompare={() => toggleCompare(item)} compareDisabled={compareIds.length>=3} language={language} reviewSummary={reviewSummaries[String(item.id)]} />)}</div>
          </div>
          <PropertyMap language={language} properties={visibleProperties} onSelect={setSelectedProperty} />
        </div>
      </section>
      {recentIds.some(id => properties.some(item => String(item.id) === id)) && <section className="recent-section"><div className="section-top"><div><span className="eyebrow">{language==="ar"?"عدت إليها مؤخراً":language==="en"?"PICK UP WHERE YOU LEFT OFF":language==="de"?"ZULETZT ANGESEHEN":language==="es"?"VISTOS RECIENTEMENTE":language==="it"?"VISTI DI RECENTE":"RETROUVEZ VOS DÉCOUVERTES"}</span><h2>{language==="ar"?"شوهدت مؤخراً":language==="en"?"Recently viewed":language==="de"?"Zuletzt angesehen":language==="es"?"Vistos recientemente":language==="it"?"Visti di recente":"Consultés récemment"}</h2><p>{language==="ar"?"أماكن الإقامة التي فتحتها مؤخراً.":language==="en"?"Your latest rental discoveries, saved on this device.":language==="de"?"Ihre zuletzt geöffneten Unterkünfte.":language==="es"?"Los alojamientos que has abierto recientemente.":language==="it"?"Gli alloggi che hai aperto di recente.":"Retrouvez facilement les logements que vous avez consultés."}</p></div><button className="see-all" onClick={()=>setRecentIds([])}>{language==="ar"?"مسح السجل":language==="en"?"Clear history":language==="de"?"Verlauf löschen":language==="es"?"Borrar historial":language==="it"?"Cancella cronologia":"Effacer l’historique"}</button></div><div className="property-grid">{recentIds.map(id=>properties.find(item=>String(item.id)===id)).filter(Boolean).map(item=><PropertyCard key={"recent-"+item.id} property={item} onOpen={()=>{window.history.replaceState({},"",window.location.pathname+"?rental="+encodeURIComponent(item.id));setSelectedProperty(item);}} isFavorite={favoriteIds.includes(String(item.id))} onToggleFavorite={()=>toggleFavorite(item)} isCompared={compareIds.includes(String(item.id))} onToggleCompare={()=>toggleCompare(item)} compareDisabled={compareIds.length>=3} language={language} reviewSummary={reviewSummaries[String(item.id)]}/>)}</div></section>}
      <HotelMarketplace supabase={supabase} lang={language} user={user} onRequireLogin={() => setAuthOpen(true)} />
      <TripsMarketplace supabase={supabase} lang={language} user={user} onRequireLogin={() => setAuthOpen(true)} />

      <section className="host-banner" id="host"><div><span className="eyebrow">VOUS AVEZ UN ESPACE À LOUER ?</span><h2>{t.hostTitle}</h2><p>{t.hostText}</p><button onClick={()=>user?setAccountOpen(true):setAuthOpen(true)}>{t.hostButton} <span>↗</span></button></div><div className="host-art">L<span>H</span><i>+</i></div></section>
    </main>

    {compareIds.length>0 && <div className="compare-floating-bar"><span>{compareIds.length}/3 {language==="ar"?"أماكن للمقارنة":language==="en"?"rentals selected":language==="de"?"Unterkünfte ausgewählt":language==="es"?"alojamientos seleccionados":language==="it"?"alloggi selezionati":"logements sélectionnés"}</span><button disabled={compareIds.length<2} onClick={()=>setCompareOpen(true)}>{language==="ar"?"قارن الآن":language==="en"?"Compare now":language==="de"?"Jetzt vergleichen":language==="es"?"Comparar ahora":language==="it"?"Confronta ora":"Comparer maintenant"}</button><button className="compare-clear-button" onClick={()=>setCompareIds([])} aria-label="Clear comparison">×</button></div>}
    {compareOpen && <CompareRentalsModal properties={compareIds.map(id=>properties.find(p=>String(p.id)===id)).filter(Boolean)} language={language} onClose={()=>setCompareOpen(false)} onRemove={id=>setCompareIds(current=>current.filter(value=>value!==String(id)))} />}
    <footer><a className="brand footer-brand" href="/"><img src="/locahome-mark.svg" alt="" /><span>Loca<span className="brand-accent">Home</span></span></a><p>{t.footer}</p><div><a href="mailto:locahome.app@gmail.com">Contact</a><a href="https://wa.me/212723223495">WhatsApp</a><span>© {new Date().getFullYear()} LocaHome</span></div></footer>
    {selectedProperty && <PropertyDetailModal language={language} property={selectedProperty} priceComparables={selectedComparables} user={user} onClose={() => { window.history.replaceState({}, "", window.location.pathname); setSelectedProperty(null); }} onLogin={() => { setSelectedProperty(null); setAuthOpen(true); }} />}
    {authOpen && <AuthModal language={language} onClose={() => setAuthOpen(false)} onAuthenticated={() => { setAuthOpen(false); setAccountOpen(true); }} />}
    {accountOpen && user && <AccountDashboard language={language} user={user} onClose={() => setAccountOpen(false)} onSignOut={async () => { await supabase.auth.signOut(); setAccountOpen(false); }} />}
  </div>;
}