import { useEffect, useState } from "react";
import "./HostSettings.css";

const defaults = {
  booking_mode: "request",
  cancellation_policy: "moderate",
  min_nights: 1,
  max_nights: 365,
  check_in_time: "15:00",
  check_out_time: "11:00",
  notify_bookings: true,
  notify_messages: true,
  public_profile: true,
};

export default function HostSettings({ supabase, user, lang = "fr", bankOnly = false }) {
  const ar = lang === "ar";
  const wordsByLanguage = {
    ar: {
      payoutsTitle:"المعلومات البنكية",
      accountHolder:"اسم صاحب الحساب",
      bankName:"اسم البنك",
      rib:"RIB (24 رقماً)",
      iban:"IBAN",
      swift:"SWIFT / BIC (اختياري)",
      country:"بلد الحساب",
      currency:"العملة",
      saveBank:"حفظ المعلومات البنكية",
      savingBank:"جارٍ الحفظ...",
      bankSaved:"تم حفظ المعلومات البنكية.",
      bankLoadError:"تعذر تحميل المعلومات البنكية: ",
      bankSaveError:"تعذر حفظ المعلومات البنكية: ",
      bankPrivacy:"هذه المعلومات خاصة بك ولا تظهر في ملفك العام.",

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
      payoutsTitle:"Bank details",
      accountHolder:"Account holder name",
      bankName:"Bank name",
      rib:"RIB (24 digits)",
      iban:"IBAN",
      swift:"SWIFT / BIC (optional)",
      country:"Account country",
      currency:"Currency",
      saveBank:"Save bank details",
      savingBank:"Saving...",
      bankSaved:"Bank details saved.",
      bankLoadError:"Could not load bank details: ",
      bankSaveError:"Could not save bank details: ",
      bankPrivacy:"These details are private and never appear on your public profile.",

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
      payoutsTitle:"Coordonnées bancaires",
      accountHolder:"Nom du titulaire du compte",
      bankName:"Nom de la banque",
      rib:"RIB (24 chiffres)",
      iban:"IBAN",
      swift:"SWIFT / BIC (facultatif)",
      country:"Pays du compte",
      currency:"Devise",
      saveBank:"Enregistrer les coordonnées bancaires",
      savingBank:"Enregistrement...",
      bankSaved:"Coordonnées bancaires enregistrées.",
      bankLoadError:"Chargement des coordonnées impossible : ",
      bankSaveError:"Enregistrement des coordonnées impossible : ",
      bankPrivacy:"Ces informations restent privées et n’apparaissent jamais sur votre profil public.",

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
  const [bankDetails, setBankDetails] = useState({ bank_account_holder:"", bank_name:"", bank_country:"Maroc", bank_rib:"", bank_iban:"", bank_swift:"" });
  const [bankLoading, setBankLoading] = useState(true);
  const [bankSaving, setBankSaving] = useState(false);
  const [bankNotice, setBankNotice] = useState("");
  const [bankError, setBankError] = useState("");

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

  useEffect(() => {
    let active = true;
    async function loadBankDetails() {
      if (!supabase || !user?.id) { setBankLoading(false); return; }
      const { data, error: queryError } = await supabase
        .from("profile_private_details")
        .select("bank_account_holder,bank_name,bank_country,bank_rib,bank_iban,bank_swift")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!active) return;
      if (queryError) setBankError(words.bankLoadError + queryError.message);
      else if (data) setBankDetails((current) => ({ ...current, ...data }));
      setBankLoading(false);
    }
    loadBankDetails();
    return () => { active = false; };
  }, [supabase, user?.id]);

  async function saveBankDetails(event) {
    event.preventDefault();
    setBankNotice("");
    setBankError("");
    if (!supabase || !user?.id) return;
    setBankSaving(true);
    const normalizedRib = bankDetails.bank_rib.replace(/\s/g, "");
    const normalizedIban = bankDetails.bank_iban.replace(/\s/g, "").toUpperCase();
    if (!normalizedRib && !normalizedIban) {
      setBankError(words.bankSaveError + (lang === "ar" ? "أدخل RIB أو IBAN." : lang === "en" ? "Enter a RIB or IBAN." : "Saisissez un RIB ou un IBAN."));
      setBankSaving(false);
      return;
    }
    if (normalizedRib && !/^\d{24}$/.test(normalizedRib)) {
      setBankError(words.bankSaveError + (lang === "ar" ? "RIB يجب أن يتكون من 24 رقماً." : lang === "en" ? "RIB must contain exactly 24 digits." : "Le RIB doit contenir exactement 24 chiffres."));
      setBankSaving(false);
      return;
    }
    const payload = {
      user_id:user.id,
      bank_account_holder:bankDetails.bank_account_holder.trim(),
      bank_name:bankDetails.bank_name.trim(),
      bank_country:bankDetails.bank_country,
      bank_rib:normalizedRib || null,
      bank_iban:normalizedIban || null,
      bank_swift:bankDetails.bank_swift.trim().toUpperCase() || null,
      updated_at:new Date().toISOString()
    };
    const { error: saveError } = await supabase.from("profile_private_details").upsert(payload, { onConflict:"user_id" });
    if (saveError) setBankError(words.bankSaveError + saveError.message);
    else setBankNotice(words.bankSaved);
    setBankSaving(false);
  }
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
      {!bankOnly && <><div className="dashboard-heading"><h3>{words.title}</h3></div>
      <p className="host-settings-intro">{words.intro}</p></>}
      <form className="host-bank-card" onSubmit={saveBankDetails}>
        <div className="host-bank-heading">
          <h4>{words.payoutsTitle}</h4>
          <p>{words.bankPrivacy}</p>
        </div>
        {bankLoading ? <p>{words.loading}</p> : (
          <div className="host-bank-grid">
            <label>{words.accountHolder}<input autoComplete="name" value={bankDetails.bank_account_holder} onChange={(e) => setBankDetails((v) => ({ ...v, bank_account_holder:e.target.value }))} required /></label>
            <label>{words.bankName}<input value={bankDetails.bank_name} onChange={(e) => setBankDetails((v) => ({ ...v, bank_name:e.target.value }))} required /></label>
            <label>{words.rib}<input inputMode="numeric" autoComplete="off" maxLength={24} value={bankDetails.bank_rib} onChange={(e) => setBankDetails((v) => ({ ...v, bank_rib:e.target.value.replace(/\D/g, "").slice(0,24) }))} /></label>
            <label>{words.iban}<input autoComplete="off" value={bankDetails.bank_iban} onChange={(e) => setBankDetails((v) => ({ ...v, bank_iban:e.target.value.toUpperCase() }))} /></label>
            <label>{words.swift}<input autoComplete="off" value={bankDetails.bank_swift} onChange={(e) => setBankDetails((v) => ({ ...v, bank_swift:e.target.value.toUpperCase() }))} /></label>
            <label>{words.country}<select value={bankDetails.bank_country} onChange={(e) => setBankDetails((v) => ({ ...v, bank_country:e.target.value }))}><option value="Maroc">Maroc</option><option value="France">France</option><option value="Espagne">Espagne</option><option value="Belgique">Belgique</option><option value="Autre">Autre</option></select></label>
          </div>
        )}
        {bankError && <p className="host-settings-error" role="alert">{bankError}</p>}
        {bankNotice && <p className="host-settings-success" role="status">{bankNotice}</p>}
        <button className="primary" type="submit" disabled={bankSaving || bankLoading}>{bankSaving ? words.savingBank : words.saveBank}</button>
      </form>
      {!bankOnly && (loading ? <p role="status">{words.loading}</p> : (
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
      ))}
    </section>
  );
}
