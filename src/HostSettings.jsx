import { useEffect, useState } from "react";
import "./HostSettings.css";

const defaults = {
  booking_mo    de: {
      payoutsTitle:"Zahlungen und Auszahlungen",
      payoutsIntro:"Hier wird künftig Ihr Konto für Gastgeber-Auszahlungen eingerichtet.",
      payoutsStatus:"Auszahlungskonto einrichten",
      payoutsPending:"Aktivierung derzeit nicht verfügbar",
      payoutsSecure:"RIB-Eingabe und Kontoprüfung erfolgen nach Freigabe des LocaHome-Marktplatzes über einen sicheren Zahlungsanbieter. Karten- oder CVC-Daten werden hier niemals abgefragt.",
      payoutsNoForm:"Senden Sie Bankdaten nicht per Nachricht oder über Ihr öffentliches Profil. Das Bankformular ist noch nicht aktiv.",
      title:"Gastgebereinstellungen", "request",
  cancellation_policy: "moderate",
  min_nights: 1,
  max_nights: 365,
  check_in_time: "15:00",
  check_out_time: "11:00",
  notify_bookings: true,
  notify_messag    es: {
      payoutsTitle:"Pagos y cobros",
      payoutsIntro:"Espacio para configurar la cuenta donde recibirás tus ingresos como anfitrión.",
      payoutsStatus:"Configuración de la cuenta de cobro",
      payoutsPending:"La activación aún no está disponible",
      payoutsSecure:"El RIB y la verificación de la cuenta se gestionarán mediante un proveedor de pagos seguro cuando se apruebe el marketplace de LocaHome. Nunca solicitaremos aquí datos de tarjeta ni CVC.",
      payoutsNoForm:"No envíes datos bancarios por mensajes ni en tu perfil público. El formulario bancario aún no está activo.",
      title:"Ajustes del anfitrión", true,
  public_profile: true,
};

export default function HostSettings({ supabase, user, lang = "fr" }) {
  const ar = lang === "ar";
  const wordsByLanguage = {
          ar: {
      payoutsTitle:"المدفوعات والتحويلات",
      payoutsIntro:"مكان مخصص لإعداد حساب استلام أرباحك كمضيف.",
      payoutsStatus:"إعداد حساب التحويل",
      payoutsPending:"التفعيل غير متاح حالياً",
      payoutsSecure:"سيتم تفعيل إدخال RIB والتحقق من الحساب عبر مزود دفع آمن بعد استكمال اعتماد LocaHome. لن نطلب منك بيانات البطاقة أو رمز CVC هنا.",
      payoutsNoForm:"لا تدخل معلوماتك البنكية في الرسائل أو الملف الشخصي. لا يوجد حالياً نموذج بنكي نشط.",
      title:"إعدادات المضيف", {
      title:"إعدادات المضيف", intro:"تحكم في طريقة استقبال الحجوزات وإدارة إقامتك.",
      booking:"طريقة الحجز", request:"بطلب موافقة المضيف", instant:"حجز فوري",
      cancellation:"سياسة الإلغاء", flexible:"مرنة", moderate:"متوسطة", strict:"صارمة",
      min:"أقل مدة للإقامة (ليالٍ)", max:"أقصى مدة للإقامة (ليالٍ)",
      checkin:"وقت تسجيل الدخول", checkout:"وقت تسجيل المغادرة",
      notifications:"الإشعارات", bookingNotices:"إشعارات طلبات الحجز", messageNotices:"إشعارات الرسائل",
      visibility:"ظهور الملف الشخصي للمضيف", save:"حفظ الإعدادات", saving:"جارٍ الحفظ...",
      saved:"تم حفظ إعدادات المضيف.", loadError:"تعذر تحميل الإعدادات: ",
      saveError:"تعذر حفظ الإعدادات: ", validation:"تأكد من أن مدة الإقامة القصوى أكبر من أو تساوي المدة الدنيا.",
      loading:"جاري التحميل..."
    },
        en: {
      payoutsTitle:"Payments & payouts",
      payoutsIntro:"A dedicated place to set up where you receive your host earnings.",
      payoutsStatus:"Payout account setup",
      payoutsPending:"Activation is not available yet",
      payoutsSecure:"RIB entry and account verification will be handled through a secure payment provider once LocaHome's marketplace onboarding is approved. We will never ask for card details or a CVC here.",
      payoutsNoForm:"Do not send bank details through messages or your public profile. There is no active bank-details form yet.",
      title:"Host settings", {
      title:"Host settings", intro:"Control how you receive bookings and manage each stay.",
      booking:"Booking method", request:"Request host approval", instant:"Instant booking",
      cancellation:"Cancellation policy", flexible:"Flexible", moderate:"Moderate", strict:"Strict",
      min:"Minimum stay (nights)", max:"Maximum stay (nights)",
      checkin:"Check-in time", checkout:"Check-out time",
      notifications:"Notifications", bookingNotices:"Booking request alerts", messageNotices:"New message alerts",
      visibility:"Public host profile visibility", save:"Save settings", saving:"Saving...",
      saved:"Host settings saved.", loadError:"Could not load settings: ",
      saveError:"Could not save settings: ", validation:"Maximum stay must be greater than or equal to minimum stay.",
      loading:"Loading..."
    },
        fr: {
      payoutsTitle:"Paiements et versements",
      payoutsIntro:"Un espace dédié à la configuration du compte qui recevra vos revenus d’hôte.",
      payoutsStatus:"Configuration du compte de versement",
      payoutsPending:"Activation pas encore disponible",
      payoutsSecure:"La saisie du RIB et la vérification du compte passeront par un prestataire de paiement sécurisé dès que l’agrément marketplace de LocaHome sera finalisé. Aucune donnée de carte ni aucun CVC ne sera demandé ici.",
      payoutsNoForm:"Ne transmettez pas vos coordonnées bancaires par message ni dans votre profil public. Le formulaire bancaire n’est pas encore actif.",
      title:"Paramètres de l’hôte", {
      title:"Paramètres de l’hôte", intro:"Gérez les réservations et les conditions de séjour.",
      booking:"Mode de réservation", request:"Sur demande avec approbation", instant:"Réservation instantanée",
      cancellation:"Politique d’annulation", flexible:"Flexible", moderate:"Modérée", strict:"Stricte",
      min:"Séjour minimum (nuits)", max:"Séjour maximum (nuits)",
      checkin:"Heure d’arrivée", checkout:"Heure de départ",
      notifications:"Notifications", bookingNotices:"Alertes de demandes de réservation", messageNotices:"Alertes de nouveaux messages",
      visibility:"Visibilité du profil public de l’hôte", save:"Enregistrer les paramètres", saving:"Enregistrement...",
      saved:"Paramètres de l’hôte enregistrés.", loadError:"Chargement impossible : ",
      saveError:"Enregistrement impossible : ", validation:"Le séjour maximum doit être supérieur ou égal au minimum.",
      loading:"Chargement..."
    },
    de: {
      title:"Gastgebereinstellungen", intro:"Legen Sie fest, wie Sie Buchungen erhalten und Aufenthalte verwalten.",
      booking:"Buchungsart", request:"Anfrage mit Gastgeberbestätigung", instant:"Sofortbuchung",
      cancellation:"Stornierungsbedingungen", flexible:"Flexibel", moderate:"Moderat", strict:"Streng",
      min:"Mindestaufenthalt (Nächte)", max:"Maximaler Aufenthalt (Nächte)",
      checkin:"Anreisezeit", checkout:"Abreisezeit",
      notifications:"Benachrichtigungen", bookingNotices:"Benachrichtigungen zu Buchungsanfragen", messageNotices:"Benachrichtigungen zu neuen Nachrichten",
      visibility:"Öffentliches Gastgeberprofil", save:"Einstellungen speichern", saving:"Wird gespeichert...",
      saved:"Gastgebereinstellungen gespeichert.", loadError:"Einstellungen konnten nicht geladen werden: ",
      saveError:"Einstellungen konnten nicht gespeichert werden: ", validation:"Der maximale Aufenthalt muss mindestens so lang wie der Mindestaufenthalt sein.",
      loading:"Wird geladen..."
    },
    es: {
      title:"Ajustes del anfitrión", intro:"Controla cómo recibes reservas y gestionas cada estancia.",
      booking:"Método de reserva", request:"Solicitud con aprobación del anfitrión", instant:"Reserva inmediata",
      cancellation:"Política de cancelación", flexible:"Flexible", moderate:"Moderada", strict:"Estricta",
      min:"Estancia mínima (noches)", max:"Estancia máxima (noches)",
      checkin:"Hora de entrada", checkout:"Hora de salida",
      notifications:"Notificaciones", bookingNotices:"Avisos de solicitudes de reserva", messageNotices:"Avisos de mensajes nuevos",
      visibility:"Visibilidad del perfil público del anfitrión", save:"Guardar ajustes", saving:"Guardando...",
      saved:"Se han guardado los ajustes del anfitrión.", loadError:"No se pudieron cargar los ajustes: ",
      saveError:"No se pudieron guardar los ajustes: ", validation:"La estancia máxima debe ser igual o superior a la mínima.",
      loading:"Cargando..."
    },
        it: {
      payoutsTitle:"Pagamenti e accrediti",
      payoutsIntro:"Spazio dedicato alla configurazione del conto su cui ricevere i guadagni come host.",
      payoutsStatus:"Configurazione del conto di accredito",
      payoutsPending:"Attivazione non ancora disponibile",
      payoutsSecure:"L'inserimento del RIB e la verifica del conto saranno gestiti tramite un fornitore di pagamenti sicuro dopo l'approvazione del marketplace LocaHome. Qui non chiederemo mai dati della carta o CVC.",
      payoutsNoForm:"Non inviare dati bancari tramite messaggi o profilo pubblico. Il modulo bancario non è ancora attivo.",
      title:"Impostazioni host", {
      title:"Impostazioni host", intro:"Gestisci le modalità di prenotazione e le condizioni del soggiorno.",
      booking:"Metodo di prenotazione", request:"Richiesta con approvazione dell’host", instant:"Prenotazione immediata",
      cancellation:"Politica di cancellazione", flexible:"Flessibile", moderate:"Moderata", strict:"Rigida",
      min:"Soggiorno minimo (notti)", max:"Soggiorno massimo (notti)",
      checkin:"Orario di check-in", checkout:"Orario di check-out",
      notifications:"Notifiche", bookingNotices:"Avvisi sulle richieste di prenotazione", messageNotices:"Avvisi sui nuovi messaggi",
      visibility:"Visibilità del profilo pubblico dell’host", save:"Salva impostazioni", saving:"Salvataggio...",
      saved:"Impostazioni host salvate.", loadError:"Impossibile caricare le impostazioni: ",
      saveError:"Impossibile salvare le impostazioni: ", validation:"Il soggiorno massimo deve essere uguale o superiore al minimo.",
      loading:"Caricamento..."
    }
  };
  const words = wordsByLanguage[lang] || wordsByLanguage.fr;
  const [settings, setSettings] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase || !user?.id) { setLoading(false); return; }
      const { data, error: queryError } = await supabase
        .from("host_settings").select("*").eq("user_id", user.id).maybeSingle();
      if (!active) return;
      if (queryError) setError(words.loadError + queryError.message);
      else if (data) setSettings({ ...defaults, ...data });
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [supabase, user?.id]);

  const change = (key, value) => setSettings((current) => ({ ...current, [key]: value }));
  async function save(event) {
    event.preventDefault();
    setNotice("");
    setError("");
    if (Number(settings.min_nights) > Number(settings.max_nights)) {
      setError(words.validation);
      return;
    }
    setSaving(true);
    const payload = {
      user_id: user.id,
      ...settings,
      min_nights: Number(settings.min_nights),
      max_nights: Number(settings.max_nights),
      updated_at: new Date().toISOString(),
    };
    const { error: saveError } = await supabase.from("host_settings").upsert(payload, { onConflict: "user_id" });
    if (saveError) setError(words.saveError + saveError.message);
    else setNotice(words.saved);
    setSaving(false);
  }

  return (
    <section className="dashboard-role-section host-settings-section" id="host-settings">
      <div className="dashboard-heading"><h3>{words.title}</h3></div>
      <p className="host-settings-intro">{words.intro}</p>
      <section className="host-payouts-card" aria-labelledby="host-payouts-title">
        <div className="host-payouts-heading">
          <span className="host-payouts-icon" aria-hidden="true">↗</span>
          <div>
            <h4 id="host-payouts-title">{words.payoutsTitle}</h4>
            <p>{words.payoutsIntro}</p>
          </div>
        </div>
        <div className="host-payouts-status">
          <span className="host-payouts-status-dot" aria-hidden="true" />
          <div>
            <strong>{words.payoutsStatus}</strong>
            <span>{words.payoutsPending}</span>
          </div>
        </div>
        <p className="host-payouts-secure">{words.payoutsSecure}</p>
        <p className="host-payouts-note">{words.payoutsNoForm}</p>
      </section>
      {loading ? <p role="status">{words.loading}</p> : (
        <form className="host-settings-card" onSubmit={save}>
          <label>{words.booking}
            <select value={settings.booking_mode} onChange={(e) => change("booking_mode", e.target.value)}>
              <option value="request">{words.request}</option>
              <option value="instant">{words.instant}</option>
            </select>
          </label>
          <label>{words.cancellation}
            <select value={settings.cancellation_policy} onChange={(e) => change("cancellation_policy", e.target.value)}>
              <option value="flexible">{words.flexible}</option>
              <option value="moderate">{words.moderate}</option>
              <option value="strict">{words.strict}</option>
            </select>
          </label>
          <div className="host-settings-fields">
            <label>{words.min}<input type="number" min="1" max="365" value={settings.min_nights} onChange={(e) => change("min_nights", e.target.value)} /></label>
            <label>{words.max}<input type="number" min="1" max="365" value={settings.max_nights} onChange={(e) => change("max_nights", e.target.value)} /></label>
            <label>{words.checkin}<input type="time" value={String(settings.check_in_time).slice(0,5)} onChange={(e) => change("check_in_time", e.target.value)} /></label>
            <label>{words.checkout}<input type="time" value={String(settings.check_out_time).slice(0,5)} onChange={(e) => change("check_out_time", e.target.value)} /></label>
          </div>
          <fieldset>
            <legend>{words.notifications}</legend>
            <label className="host-settings-toggle"><input type="checkbox" checked={settings.notify_bookings} onChange={(e) => change("notify_bookings", e.target.checked)} />{words.bookingNotices}</label>
            <label className="host-settings-toggle"><input type="checkbox" checked={settings.notify_messages} onChange={(e) => change("notify_messages", e.target.checked)} />{words.messageNotices}</label>
          </fieldset>
          <fieldset>
            <label className="host-settings-toggle"><input type="checkbox" checked={settings.public_profile} onChange={(e) => change("public_profile", e.target.checked)} />{words.visibility}</label>
          </fieldset>
          {error && <p className="host-settings-error" role="alert">{error}</p>}
          {notice && <p className="host-settings-success" role="status">{notice}</p>}
          <button className="primary" type="submit" disabled={saving}>{saving ? words.saving : words.save}</button>
        </form>
      )}
    </section>
  );
}
