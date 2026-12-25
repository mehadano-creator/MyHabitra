import { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import AuthModal from "./components/AuthModal.jsx";
import AccountDashboard from "./components/AccountDashboard.jsx";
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
  { id: "Commercial", label: "Commercial", icon: "▥" },
  { id: "Office", label: "Bureaux", icon: "▤" },
  { id: "Coworking", label: "Coworking", icon: "▧" },
  { id: "Flexible space", label: "Espaces flexibles", icon: "◇" },
  { id: "Other", label: "Autres", icon: "✧" },
];

const languageCopy = {
  fr: { explore:"Explorer", how:"Comment ça marche", hotels:"Hôtels", trips:"Trips", host:"Devenir hôte", login:"Connexion", signup:"Créer un compte", eyebrow:"VOTRE PROCHAIN SÉJOUR COMMENCE ICI", intro:"Des locations choisies avec soin, pour vivre chaque séjour à votre façon.", destination:"Destination", destinationPlaceholder:"Ville, quartier ou logement", stayType:"Type de séjour", allTypes:"Tous les logements", search:"Rechercher", trust:"Des locations pour vos envies, partout.", exploreTitle:"Un séjour à votre image", exploreText:"Des espaces pour chaque moment de vie.", seeAll:"Voir toutes les locations", listings:"Des lieux à découvrir", emptyTitle:"Aucune annonce pour cette recherche", emptyText:"Essayez une autre destination ou une autre catégorie.", reset:"Réinitialiser la recherche", hostTitle:"Votre logement mérite d’être découvert.", hostText:"Présentez votre bien et échangez avec des voyageurs en toute simplicité.", hostButton:"Découvrir l’espace hôte", footer:"Contrôlez votre séjour." },
  en: { explore:"Explore", how:"How it works", hotels:"Hotels", trips:"Trips", host:"Become a host", login:"Log in", signup:"Create account", eyebrow:"YOUR NEXT STAY STARTS HERE", intro:"Thoughtfully selected rentals for stays that match your way of life.", destination:"Destination", destinationPlaceholder:"City, neighbourhood or property", stayType:"Stay type", allTypes:"All rentals", search:"Search", trust:"Rentals for every plan, everywhere.", exploreTitle:"A stay that feels like you", exploreText:"Spaces for every moment in life.", seeAll:"See all rentals", listings:"Places to discover", emptyTitle:"No rentals match this search", emptyText:"Try another destination or category.", reset:"Reset search", hostTitle:"Your property deserves to be discovered.", hostText:"Showcase your property and connect with guests with ease.", hostButton:"Explore the host space", footer:"Make your stay yours." },
  ar: { explore:"استكشف", how:"كيف تعمل المنصة", hotels:"فنادق", trips:"رحلات", host:"كن مضيفاً", login:"تسجيل الدخول", signup:"إنشاء حساب", eyebrow:"إقامتك القادمة تبدأ من هنا", intro:"إقامات مختارة بعناية لتعيش كل تجربة بالطريقة التي تحب.", destination:"الوجهة", destinationPlaceholder:"المدينة أو الحي أو السكن", stayType:"نوع الإقامة", allTypes:"جميع الإيجارات", search:"بحث", trust:"إيجارات تناسب خططك أينما كنت.", exploreTitle:"إقامة على ذوقك", exploreText:"مساحات تناسب كل لحظة في حياتك.", seeAll:"عرض جميع الإيجارات", listings:"أماكن لاكتشافها", emptyTitle:"لا توجد إعلانات مطابقة", emptyText:"جرّب وجهة أو فئة أخرى.", reset:"إعادة ضبط البحث", hostTitle:"مسكنك يستحق أن يكتشفه الجميع.", hostText:"اعرض عقارك وتواصل بسهولة مع الضيوف.", hostButton:"اكتشف فضاء المضيف", footer:"تحكّم في إقامتك." }
};

const categoryTranslations = {
  en: { all:"All", Apartment:"Apartments", House:"Houses", Villa:"Villas", Studio:"Studios", "Student accommodation":"Student stays", "Holiday rental":"Holiday rentals", "Serviced apartment":"Serviced apartments", Commercial:"Commercial", Office:"Offices", Coworking:"Coworking", "Flexible space":"Flexible spaces", Other:"Other" },
  ar: { all:"الكل", Apartment:"شقق", House:"منازل", Villa:"فيلات", Studio:"استوديوهات", "Student accommodation":"سكن الطلبة", "Holiday rental":"إيجارات العطلات", "Serviced apartment":"شقق فندقية", Commercial:"تجاري", Office:"مكاتب", Coworking:"مساحات عمل مشتركة", "Flexible space":"مساحات مرنة", Other:"أخرى" }
};

const howCopy = {
  fr: { eyebrow:"SIMPLE, DU DÉBUT À LA FIN", title:"Louer n’a jamais été aussi simple", intro:"Quelques étapes pour préparer votre prochain séjour.", steps:[["01","Explorez","Trouvez le logement qui correspond à votre projet."],["02","Envoyez votre demande","Choisissez vos dates et échangez avec le propriétaire."],["03","Profitez de votre séjour","Votre réservation est confirmée par le propriétaire."]] },
  en: { eyebrow:"SIMPLE FROM START TO FINISH", title:"Renting made simple", intro:"Just a few steps to plan your next stay.", steps:[["01","Explore","Find a rental that fits your plans."],["02","Send your request","Choose your dates and connect with the host."],["03","Enjoy your stay","Your booking is confirmed by the host."]] },
  ar: { eyebrow:"بسهولة من البداية إلى النهاية", title:"الكراء أصبح أسهل", intro:"خطوات بسيطة لتحضير إقامتك القادمة.", steps:[["01","اكتشف","اعثر على السكن الذي يناسب خططك."],["02","أرسل طلبك","اختر التواريخ وتواصل مع المضيف."],["03","استمتع بإقامتك","يؤكد المضيف طلب الحجز."]] }
};

function money(value, currency = "MAD") {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0)) + " " + currency;
}

function PropertyCard({ property, onOpen, isFavorite, onToggleFavorite, language }) {
  const image = property.image || property.images?.[0];
  return <article className="property-card">
    <div className="property-photo" onClick={onOpen} role="button" tabIndex={0} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) onOpen(); }}>
      <button className={isFavorite?"favorite-button active":"favorite-button"} aria-label={isFavorite?"Retirer des favoris":"Ajouter aux favoris"} onClick={(event)=>{event.stopPropagation();onToggleFavorite();}}>{isFavorite?"♥":"♡"}</button>
      {image ? <img src={image} alt={property.title || "Logement à louer"} loading="lazy" /> : <div className="photo-placeholder">LocaHome</div>}

      {property.is_verified && <span className="verified-tag">✓ {language==="en"?"Verified":language==="ar"?"موثّق":"Vérifié"}</span>}
    </div>
    <div className="property-info">
      <div className="property-heading"><h3>{property.title || (language==="en"?"Rental to discover":language==="ar"?"سكن لاكتشافه":"Logement à découvrir")}</h3></div>
      <p>{[property.city, property.country].filter(Boolean).join(", ") || "Emplacement à confirmer"}</p>
      <p className="property-meta">{property.bedrooms ? property.bedrooms + (language==="en"?" bedrooms · ":language==="ar"?" غرف · ":" chambres · ") : ""}{property.area ? property.area + " m²" : (language==="en"?"Details available":language==="ar"?"التفاصيل متاحة":"Détails disponibles")}</p>
      <strong>{money(property.price, property.currency)} <small>/ {property.rental_period || "mois"}</small></strong>
      <button className="property-open-button" onClick={onOpen}>{language==="en"?"View rental":language==="ar"?"عرض السكن":"Découvrir le logement"}</button>
    </div>
  </article>;
}

export default function App() {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [error, setError] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [language, setLanguage] = useState(() => { try { const saved = window.localStorage.getItem("locahome_language"); return saved === "en" || saved === "ar" ? saved : "fr"; } catch { return "fr"; } });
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
    let active = true;
    async function load() {
      if (!supabase) {
        setError("La connexion au service est momentanément indisponible.");
        setLoading(false);
        return;
      }
      const { data, error: requestError } = await supabase
        .from("properties")
        .select("id,title,description,city,country,type,property_type,created_at,price,currency,area,bedrooms,bathrooms,max_guests,amenities,image,images,rental_period,is_verified,moderation_status,availability_status,availability_start,availability_end,owner_archived_at")
        .is("owner_archived_at", null)
        .eq("moderation_status", "published")
        .eq("availability_status", "available")
        .eq("type", "Rent")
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

  const visibleProperties = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase(language === "ar" ? "ar" : language === "fr" ? "fr" : "en");
    const filtered = properties.filter((item) => {
      const matchesCategory = category === "all" || String(item.property_type || "").toLowerCase() === category.toLowerCase();
      const haystack = [item.title, item.description, item.city, item.country, item.property_type, item.type].filter(Boolean).join(" ").toLocaleLowerCase(language === "ar" ? "ar" : language === "fr" ? "fr" : "en");
      return matchesCategory && (!needle || haystack.includes(needle));
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === "price-asc") return Number(a.price || 0) - Number(b.price || 0);
      if (sortBy === "price-desc") return Number(b.price || 0) - Number(a.price || 0);
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
  }, [properties, category, query, sortBy, language]);

  return <div className="app-shell">
    <header className="site-header">
      <a className="brand" href="/" aria-label="LocaHome accueil"><img src="/locahome-mark.svg" alt="" /><span>Loca<span className="brand-accent">Home</span></span></a>
      <nav className="desktop-nav"><a className="active" href="#explore">{t.explore}</a><a href="#how">{t.how}</a><a href="#hotels">{t.hotels}</a><a href="#trips">{t.trips}</a><a href="#host">{t.host}</a></nav>
      <div className="header-actions"><select className="language-button" aria-label="Language" value={language} onChange={e=>setLanguage(e.target.value)}><option value="fr">FR</option><option value="en">EN</option><option value="ar">AR</option></select>{user ? <button className="signup-button" onClick={() => setAccountOpen(true)}>Mon espace</button> : <><button className="login-button" onClick={() => setAuthOpen(true)}>{t.login}</button><button className="signup-button" onClick={() => setAuthOpen(true)}>{t.signup}</button></>}</div>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><i /> {t.eyebrow}</span>
          <h1>{language==="fr"?<>Trouvez un lieu<br/>qui vous <em>ressemble.</em></>:language==="en"?<>Find a place<br/>that feels like <em>you.</em></>:<>اعثر على مكان<br/>يناسب <em>ذوقك.</em></>}</h1>
          <p>{t.intro}</p>
          <div className="search-panel">
            <label className="search-field"><span className="search-icon">⌕</span><span><small>{t.destination}</small><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.destinationPlaceholder} /></span></label>
            <span className="search-divider" />
            <label className="search-field compact"><span className="search-icon">⌑</span><span><small>{t.stayType}</small><select value={category} onChange={(e) => setCategory(e.target.value)}><option value="all">{t.allTypes}</option>{categories.slice(1).map(c => <option key={c.id} value={c.id}>{categoryTranslations[language]?.[c.id]||c.label}</option>)}</select></span></label>
            <button className="search-submit" onClick={() => document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" })}><span>⌕</span> {t.search}</button>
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

      <section className="explore-section" id="explore">
        <div className="section-top"><div><span className="eyebrow">EXPLOREZ SELON VOS ENVIES</span><h2>{t.exploreTitle}</h2><p>{t.exploreText}</p></div><button className="see-all" onClick={()=>{setQuery("");setCategory("all");}}>{t.seeAll} <span>↗</span></button></div>
        <div className="category-row">{categories.map(c => <button key={c.id} className={category === c.id ? "category-chip selected" : "category-chip"} onClick={() => setCategory(c.id)}><span>{c.icon}</span>{categoryTranslations[language]?.[c.id]||c.label}</button>)}</div>
        <div className="listing-heading"><h3>{t.listings}</h3><div className="listing-tools"><span>{loading ? "Chargement…" : visibleProperties.length + " annonces"}</span><label className="sort-control"><span>{language === "ar" ? "ترتيب" : language === "en" ? "Sort" : "Trier"}</span><select value={sortBy} onChange={event => setSortBy(event.target.value)} aria-label={language === "ar" ? "ترتيب النتائج" : language === "en" ? "Sort results" : "Trier les résultats"}><option value="newest">{language === "ar" ? "الأحدث" : language === "en" ? "Newest" : "Plus récentes"}</option><option value="price-asc">{language === "ar" ? "الأقل سعراً" : language === "en" ? "Lowest price" : "Prix croissant"}</option><option value="price-desc">{language === "ar" ? "الأعلى سعراً" : language === "en" ? "Highest price" : "Prix décroissant"}</option></select></label></div></div>
        {error && <div className="notice">{error}</div>}
        {!loading && !error && visibleProperties.length === 0 && <div className="empty-state"><span>⌂</span><h3>{t.emptyTitle}</h3><p>{t.emptyText}</p><button onClick={() => { setQuery(""); setCategory("all"); }}>{t.reset}</button></div>}
        <div className="listings-map-layout">
          <div className="listings-column">
            {loading && <div className="loading-grid">{[1,2,3,4].map(n => <div className="skeleton" key={n} />)}</div>}
            <div className="property-grid">{visibleProperties.map(item => <PropertyCard key={item.id} property={item} onOpen={() => setSelectedProperty(item)} isFavorite={favoriteIds.includes(String(item.id))} onToggleFavorite={() => toggleFavorite(item)} language={language} />)}</div>
          </div>
          <PropertyMap language={language} properties={visibleProperties} onSelect={setSelectedProperty} />
        </div>
      </section>
      <HotelMarketplace language={language} user={user} onLogin={() => setAuthOpen(true)} />
      <TripsMarketplace language={language} user={user} onLogin={() => setAuthOpen(true)} />

      <section className="host-banner" id="host"><div><span className="eyebrow">VOUS AVEZ UN ESPACE À LOUER ?</span><h2>{t.hostTitle}</h2><p>{t.hostText}</p><button onClick={()=>user?setAccountOpen(true):setAuthOpen(true)}>{t.hostButton} <span>↗</span></button></div><div className="host-art">L<span>H</span><i>+</i></div></section>
    </main>

    <footer><a className="brand footer-brand" href="/"><img src="/locahome-mark.svg" alt="" /><span>Loca<span className="brand-accent">Home</span></span></a><p>{t.footer}</p><div><a href="mailto:locahome.app@gmail.com">Contact</a><a href="https://wa.me/212723223495">WhatsApp</a><span>© {new Date().getFullYear()} LocaHome</span></div></footer>
    {selectedProperty && <PropertyDetailModal language={language} property={selectedProperty} user={user} onClose={() => setSelectedProperty(null)} onLogin={() => { setSelectedProperty(null); setAuthOpen(true); }} />}
    {authOpen && <AuthModal language={language} onClose={() => setAuthOpen(false)} onAuthenticated={() => { setAuthOpen(false); setAccountOpen(true); }} />}
    {accountOpen && user && <AccountDashboard language={language} user={user} onClose={() => setAccountOpen(false)} onSignOut={async () => { await supabase.auth.signOut(); setAccountOpen(false); }} />}
  </div>;
}
