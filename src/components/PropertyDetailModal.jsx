import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";

function countUnits(start, end, period) {
  const days = Math.ceil((new Date(end + "T00:00:00") - new Date(start + "T00:00:00")) / 86400000);
  if (!Number.isFinite(days) || days <= 0) return 0;
  if (period === "daily") return days;
  if (period === "weekly") return Math.ceil(days / 7);
  if (period === "monthly") return Math.ceil(days / 30);
  if (period === "yearly") return Math.ceil(days / 365);
  return 0;
}

const today = new Date().toISOString().slice(0, 10);
const offerCopy = {
  fr:{toggle:"Proposer mon prix",label:"Votre prix proposé",hint:"Le propriétaire peut accepter ou refuser. Votre proposition n'est pas une réservation confirmée.",invalid:"Veuillez saisir un prix proposé valide.",prefix:"Proposition de prix"},
  en:{toggle:"Make a price offer",label:"Your proposed price",hint:"The host can accept or decline. Your offer is not a confirmed booking.",invalid:"Enter a valid proposed price.",prefix:"Price offer"},
  ar:{toggle:"اقترح الثمن ديالي",label:"الثمن المقترح",hint:"يمكن للمضيف قبول اقتراحك أو رفضه. الاقتراح لا يعني تأكيد الحجز.",invalid:"يرجى إدخال ثمن مقترح صحيح.",prefix:"اقتراح الثمن"},
  de:{toggle:"Eigenen Preis vorschlagen",label:"Ihr Preisvorschlag",hint:"Der Gastgeber kann zustimmen oder ablehnen. Dies ist keine bestätigte Buchung.",invalid:"Bitte einen gültigen Preis eingeben.",prefix:"Preisvorschlag"},
  es:{toggle:"Proponer mi precio",label:"Tu precio propuesto",hint:"El anfitrión puede aceptar o rechazar. No es una reserva confirmada.",invalid:"Introduce un precio válido.",prefix:"Oferta de precio"},
  it:{toggle:"Proponi il mio prezzo",label:"Il prezzo proposto",hint:"L'host può accettare o rifiutare. Non è una prenotazione confermata.",invalid:"Inserisci un prezzo valido.",prefix:"Proposta di prezzo"}
};


const priceInsightCopy = {
  fr:{title:"Repère de prix LocaHome",based:"Comparaison avec des annonces similaires dans cette ville, sur LocaHome.",low:"Prix inférieur aux annonces comparables",mid:"Prix proche des annonces comparables",high:"Prix supérieur aux annonces comparables",few:"Pas encore assez d'annonces similaires pour établir un repère fiable.",sample:"annonces comparables"},
  en:{title:"LocaHome price insight",based:"Compared with similar listings in this city on LocaHome.",low:"Priced below comparable listings",mid:"Price is close to comparable listings",high:"Priced above comparable listings",few:"Not enough similar listings yet to provide a reliable reference.",sample:"comparable listings"},
  ar:{title:"مؤشر الثمن من LocaHome",based:"مقارنة بإعلانات مشابهة في نفس المدينة على LocaHome.",low:"الثمن أقل من الإعلانات المشابهة",mid:"الثمن قريب من الإعلانات المشابهة",high:"الثمن أعلى من الإعلانات المشابهة",few:"مازال ما كايناش إعلانات مشابهة كافية لمؤشر موثوق.",sample:"إعلانات مشابهة"},
  de:{title:"LocaHome-Preisindikator",based:"Vergleich mit ähnlichen Angeboten in dieser Stadt auf LocaHome.",low:"Günstiger als vergleichbare Angebote",mid:"Preis ähnlich wie bei vergleichbaren Angeboten",high:"Teurer als vergleichbare Angebote",few:"Noch nicht genügend ähnliche Angebote für einen verlässlichen Vergleich.",sample:"vergleichbare Angebote"},
  es:{title:"Indicador de precio LocaHome",based:"Comparación con anuncios similares de esta ciudad en LocaHome.",low:"Precio inferior a anuncios comparables",mid:"Precio similar a anuncios comparables",high:"Precio superior a anuncios comparables",few:"Aún no hay suficientes anuncios similares para una referencia fiable.",sample:"anuncios comparables"},
  it:{title:"Indicatore prezzo LocaHome",based:"Confronto con annunci simili in questa città su LocaHome.",low:"Prezzo inferiore agli annunci comparabili",mid:"Prezzo vicino agli annunci comparabili",high:"Prezzo superiore agli annunci comparabili",few:"Non ci sono ancora abbastanza annunci simili per un confronto affidabile.",sample:"annunci comparabili"}
};

export default function PropertyDetailModal({ property, priceComparables = [], user, onClose, onLogin, language = "fr" }) {
  const copy = {
    fr: { fallback:"Contactez le propriétaire pour obtenir davantage d'informations sur ce logement.", bedrooms:"chambres", bathrooms:"salles de bain", verified:"Annonce vérifiée", book:"Demander une réservation", arrival:"Arrivée", departure:"Départ", ownerMessage:"Message au propriétaire", directMessage:"Contacter l’hôte", directMessagePlaceholder:"Écrivez votre message au propriétaire…", directMessageSent:"Votre message a été envoyé. Retrouvez la conversation dans Messages.", directMessageError:"Impossible d’envoyer le message.", placeholder:"Présentez brièvement votre demande (facultatif).", invalid:"Veuillez choisir des dates de séjour valides.", sent:"Votre demande a été envoyée au propriétaire. Vous pouvez suivre son statut dans Mon espace.", sending:"Envoi…", send:"Envoyer la demande", login:"Connectez-vous pour réserver", pending:"Votre demande reste en attente jusqu’à la réponse du propriétaire. Aucun paiement n’est prélevé ici.", report:"Signaler cette annonce", reportReason:"Motif", reportDescription:"Décrivez le problème (10 caractères minimum)", reportSend:"Envoyer le signalement", reportSent:"Merci. Votre signalement a été transmis à notre équipe.", fraud:"Fraude", misleading:"Informations trompeuses", safety:"Sécurité", harassment:"Harcèlement", other:"Autre" },
    en: { fallback:"Contact the host for more information about this rental.", bedrooms:"bedrooms", bathrooms:"bathrooms", verified:"Verified listing", book:"Request a booking", arrival:"Check-in", departure:"Check-out", ownerMessage:"Message to the host", directMessage:"Contact the host", directMessagePlaceholder:"Write a message to the host…", directMessageSent:"Your message was sent. Find the conversation in Messages.", directMessageError:"Unable to send the message.", placeholder:"Briefly introduce your request (optional).", invalid:"Please choose valid stay dates.", sent:"Your request has been sent to the host. Track its status in My account.", sending:"Sending…", send:"Send request", login:"Log in to book", pending:"Your booking stays pending until the host responds. No payment is collected here.", report:"Report this listing", reportReason:"Reason", reportDescription:"Describe the issue (at least 10 characters)", reportSend:"Submit report", reportSent:"Thank you. Your report was sent to our team.", fraud:"Fraud", misleading:"Misleading information", safety:"Safety", harassment:"Harassment", other:"Other" },
    ar: { fallback:"تواصل مع المضيف للحصول على مزيد من المعلومات حول هذا السكن.", bedrooms:"غرف نوم", bathrooms:"حمامات", verified:"إعلان موثّق", book:"طلب حجز", arrival:"تاريخ الوصول", departure:"تاريخ المغادرة", ownerMessage:"رسالة إلى المضيف", directMessage:"تواصل مع المضيف", directMessagePlaceholder:"كتب رسالتك للمالك…", directMessageSent:"تصيفطات الرسالة بنجاح. غادي تلقى المحادثة فقسم الرسائل.", directMessageError:"ما قدرناش نصيفطو الرسالة.", placeholder:"اكتب طلبك باختصار (اختياري).", invalid:"يرجى اختيار تواريخ إقامة صحيحة.", sent:"تم إرسال طلبك إلى المضيف. يمكنك متابعة الحالة من حسابي.", sending:"جارٍ الإرسال…", send:"إرسال الطلب", login:"سجّل الدخول للحجز", pending:"يبقى طلب الحجز قيد الانتظار حتى يجيب المضيف. لا يتم تحصيل أي مبلغ هنا.", report:"الإبلاغ عن هذا الإعلان", reportReason:"سبب البلاغ", reportDescription:"اشرح المشكلة (10 أحرف على الأقل)", reportSend:"إرسال البلاغ", reportSent:"شكراً لك، تم إرسال البلاغ إلى فريقنا.", fraud:"احتيال", misleading:"معلومات مضللة", safety:"السلامة", harassment:"مضايقة", other:"أخرى" },
    de: { fallback:"Kontaktieren Sie den Gastgeber für weitere Informationen.", bedrooms:"Schlafzimmer", bathrooms:"Badezimmer", verified:"Verifiziertes Angebot", book:"Buchung anfragen", arrival:"Anreise", departure:"Abreise", ownerMessage:"Nachricht an den Gastgeber", directMessage:"Gastgeber kontaktieren", directMessagePlaceholder:"Nachricht an den Gastgeber schreiben…", directMessageSent:"Nachricht gesendet. Sie finden den Chat unter Nachrichten.", directMessageError:"Nachricht konnte nicht gesendet werden.", placeholder:"Ihre Anfrage (optional).", invalid:"Bitte gültige Aufenthaltsdaten wählen.", sent:"Ihre Anfrage wurde gesendet.", sending:"Wird gesendet…", send:"Anfrage senden", login:"Zum Buchen anmelden", pending:"Die Buchung bleibt bis zur Antwort des Gastgebers offen.", report:"Anzeige melden", reportReason:"Grund", reportDescription:"Problem beschreiben (mindestens 10 Zeichen)", reportSend:"Meldung senden", reportSent:"Vielen Dank. Ihre Meldung wurde gesendet.", fraud:"Betrug", misleading:"Irreführende Angaben", safety:"Sicherheit", harassment:"Belästigung", other:"Sonstiges" },
    es: { fallback:"Contacta con el anfitrión para obtener más información.", bedrooms:"dormitorios", bathrooms:"baños", verified:"Anuncio verificado", book:"Solicitar reserva", arrival:"Llegada", departure:"Salida", ownerMessage:"Mensaje al anfitrión", directMessage:"Contactar con el anfitrión", directMessagePlaceholder:"Escribe al anfitrión…", directMessageSent:"Mensaje enviado. Encontrarás la conversación en Mensajes.", directMessageError:"No se pudo enviar el mensaje.", placeholder:"Describe brevemente tu solicitud (opcional).", invalid:"Elige fechas válidas.", sent:"Tu solicitud se ha enviado.", sending:"Enviando…", send:"Enviar solicitud", login:"Inicia sesión para reservar", pending:"La reserva queda pendiente de la respuesta del anfitrión.", report:"Denunciar este anuncio", reportReason:"Motivo", reportDescription:"Describe el problema (mínimo 10 caracteres)", reportSend:"Enviar denuncia", reportSent:"Gracias. Hemos recibido tu denuncia.", fraud:"Fraude", misleading:"Información engañosa", safety:"Seguridad", harassment:"Acoso", other:"Otro" },
    it: { fallback:"Contatta l'host per maggiori informazioni.", bedrooms:"camere", bathrooms:"bagni", verified:"Annuncio verificato", book:"Richiedi prenotazione", arrival:"Arrivo", departure:"Partenza", ownerMessage:"Messaggio all'host", directMessage:"Contatta l’host", directMessagePlaceholder:"Scrivi un messaggio all'host…", directMessageSent:"Messaggio inviato. Trovi la conversazione in Messaggi.", directMessageError:"Impossibile inviare il messaggio.", placeholder:"Descrivi brevemente la richiesta (facoltativo).", invalid:"Seleziona date valide.", sent:"La richiesta è stata inviata.", sending:"Invio…", send:"Invia richiesta", login:"Accedi per prenotare", pending:"La prenotazione resta in attesa della risposta dell'host.", report:"Segnala questo annuncio", reportReason:"Motivo", reportDescription:"Descrivi il problema (almeno 10 caratteri)", reportSend:"Invia segnalazione", reportSent:"Grazie. La segnalazione è stata inviata.", fraud:"Frode", misleading:"Informazioni fuorvianti", safety:"Sicurezza", harassment:"Molestie", other:"Altro" }
  };
  const t = copy[language] || copy.fr;
  useEffect(() => {
    if (!user?.id || !property?.id || property.owner_id === user.id) return;
    // One count per signed-in visitor, listing and calendar day; duplicate
    // modal mounts (including React StrictMode) are safely deduplicated by SQL.
    supabase.from("property_listing_views").insert({
      property_id: Number(property.id),
      viewer_id: user.id
    }).then(() => {});
  }, [property?.id, property?.owner_id, user?.id]);
  const offer = offerCopy[language] || offerCopy.fr;
  const guestLabels = {fr:"Nombre de voyageurs",en:"Number of guests",ar:"عدد المسافرين",de:"Anzahl der Gäste",es:"Número de huéspedes",it:"Numero di ospiti"};
  const guestLabel = guestLabels[language] || guestLabels.fr;
  const maxGuests = Math.max(1, Math.min(20, Number(property.max_guests) || 20));
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [message, setMessage] = useState("");
  const [messageOpen, setMessageOpen] = useState(false);
  const [directMessage, setDirectMessage] = useState("");
  const [directMessageBusy, setDirectMessageBusy] = useState(false);
  const [guestCount, setGuestCount] = useState(1);
  const [offerOpen, setOfferOpen] = useState(false);
  const [offerPrice, setOfferPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [shareNotice, setShareNotice] = useState("");
  const [reportOpen,setReportOpen]=useState(false);
  const [reportReason,setReportReason]=useState("other");
  const [reportDescription,setReportDescription]=useState("");
  const [reportBusy,setReportBusy]=useState(false);
  const units = useMemo(() => countUnits(checkIn, checkOut, property.rental_period), [checkIn, checkOut, property.rental_period]);
  const offerApplies = Number(property.discount_percent)>0 && Number(property.discount_percent)<=80 && !!checkIn && !!checkOut && (!property.discount_start || checkIn>=property.discount_start) && (!property.discount_end || new Date(new Date(checkOut+"T00:00:00").getTime()-86400000).toISOString().slice(0,10)<=property.discount_end);
  const effectiveUnitPrice = offerApplies ? Math.round(Number(property.price||0)*(1-Number(property.discount_percent)/100)*100)/100 : Number(property.price||0);
  const total = units * effectiveUnitPrice;
  const images = property.images?.length ? property.images : property.image ? [property.image] : [];
  const currency = property.currency || "MAD";
  const priceInsight = useMemo(() => {
    const values = priceComparables.map(item => Number(item.price)).filter(value => Number.isFinite(value) && value > 0).sort((a,b)=>a-b);
    if (values.length < 3) return null;
    const middle = Math.floor(values.length / 2);
    const median = values.length % 2 ? values[middle] : (values[middle-1] + values[middle]) / 2;
    const difference = (Number(property.price || 0) - median) / median;
    const copy = priceInsightCopy[language] || priceInsightCopy.fr;
    return { median, count: values.length, difference, label: difference <= -0.1 ? copy.low : difference >= 0.1 ? copy.high : copy.mid, tone: difference <= -0.1 ? "low" : difference >= 0.1 ? "high" : "mid" };
  }, [priceComparables, property.price, language]);


  async function shareListing() {
    const url = new URL(window.location.href);
    url.searchParams.set("rental", String(property.id));
    const shareData = { title: property.title || "LocaHome", text: [property.title, property.city].filter(Boolean).join(" · "), url: url.toString() };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url.toString()); setShareNotice(({fr:"Lien copié.",en:"Link copied.",ar:"تم نسخ الرابط.",de:"Link kopiert.",es:"Enlace copiado.",it:"Link copiato."})[language] || "Link copied."); }
      else setShareNotice(url.toString());
    } catch (error) {
      if (error?.name !== "AbortError") setShareNotice(({fr:"Impossible de partager ce lien.",en:"Could not share this link.",ar:"تعذرت مشاركة الرابط.",de:"Link konnte nicht geteilt werden.",es:"No se pudo compartir el enlace.",it:"Impossibile condividere il link."})[language] || "Could not share this link.");
    }
  }

  async function submitReport(event) {
    event.preventDefault();
    if(!user){onLogin();return;}
    if(reportDescription.trim().length<10)return;
    setReportBusy(true);setNotice("");
    const {error}=await supabase.rpc("submit_marketplace_report",{p_target_type:"property",p_property_id:String(property.id),p_target_user_id:null,p_reason:reportReason,p_description:reportDescription.trim()});
    setNotice(error?(error.message||"Report failed"):t.reportSent);
    if(!error){setReportOpen(false);setReportDescription("");}
    setReportBusy(false);
  }

  async function startDirectMessage(event) {
    event.preventDefault();
    const body = directMessage.trim();
    if (!user) { onLogin(); return; }
    if (!body || directMessageBusy || !property?.owner_id || property.owner_id === user.id) return;
    setDirectMessageBusy(true);
    setNotice("");
    try {
      const [participantOne, participantTwo] = [user.id, property.owner_id].sort();
      let { data: conversation, error: conversationError } = await supabase
        .from("conversations")
        .select("id")
        .eq("property_id", property.id)
        .eq("participant_one_id", participantOne)
        .eq("participant_two_id", participantTwo)
        .maybeSingle();
      if (conversationError) throw conversationError;
      if (!conversation) {
        const created = await supabase.from("conversations").insert({
          property_id: property.id,
          participant_one_id: participantOne,
          participant_two_id: participantTwo
        }).select("id").single();
        if (created.error) throw created.error;
        conversation = created.data;
      }
      const sent = await supabase.from("messages").insert({
        conversation_id: conversation.id,
        sender_id: user.id,
        body
      });
      if (sent.error) throw sent.error;
      setDirectMessage("");
      setMessageOpen(false);
      setNotice(t.directMessageSent);
    } catch (error) {
      setNotice(error?.message || t.directMessageError);
    } finally {
      setDirectMessageBusy(false);
    }
  }

  async function requestBooking(event) {
    event.preventDefault();
    setNotice("");
    if (!user) { onLogin(); return; }
    if (!units) { setNotice(t.invalid); return; }
    if (!Number.isInteger(Number(guestCount)) || Number(guestCount) < 1 || Number(guestCount) > maxGuests) { setNotice(guestLabel + ": 1–" + maxGuests); return; }
    if (offerOpen && (!Number.isFinite(Number(offerPrice)) || Number(offerPrice) <= 0)) { setNotice(offer.invalid); return; }
    setBusy(true);
    const requestMessage = [guestLabel + ": " + guestCount, message.trim(), offerOpen ? offer.prefix + ": " + new Intl.NumberFormat("fr-FR").format(Number(offerPrice)) + " " + currency + " / " + (property.rental_period || "période") : ""].filter(Boolean).join("\n\n");
    const { error } = await supabase.rpc("request_rental_booking", {
      p_property_id: property.id,
      p_check_in: checkIn,
      p_check_out: checkOut,
      p_message: requestMessage || null,
    });
    if (error) setNotice(error.message || "La demande n'a pas pu être envoyée.");
    else setNotice(t.sent);
    setBusy(false);
  }

  return <div className="detail-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="detail-panel" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <button className="modal-close detail-close" onClick={onClose} aria-label="Fermer">×</button>
      {images.length ? <div className={images.length===1?"detail-gallery single":"detail-gallery"}>{images.slice(0,5).map((url,index)=><img key={url+index} className={index===0?"detail-cover":"detail-gallery-thumb"} src={url} alt={property.title+" "+(index+1)} />)}</div> : <div className="detail-cover detail-empty">LocaHome</div>}
      <div className="detail-content">
        <span className="eyebrow">{property.property_type || "Location"} · {property.city || "Maroc"}</span>
        <h2 id="detail-title">{property.title}</h2>
        <div className="detail-share-row"><button type="button" className="detail-share-button" onClick={shareListing}>{({fr:"Partager le logement",en:"Share this rental",ar:"مشاركة السكن",de:"Unterkunft teilen",es:"Compartir alojamiento",it:"Condividi alloggio"})[language] || "Share this rental"}</button>{shareNotice && <span role="status">{shareNotice}</span>}</div>
        <p className="detail-description">{property.description || t.fallback}</p>
        <div className="detail-facts">
          {property.bedrooms != null && <span>{property.bedrooms} {t.bedrooms}</span>}
          {property.bathrooms != null && <span>{property.bathrooms} {t.bathrooms}</span>}
          {property.area != null && <span>{property.area} m²</span>}
          {property.max_guests != null && <span>{property.max_guests} voyageurs</span>}
          {property.amenities?.length > 0 && <span>{property.amenities.slice(0,4).join(" · ")}</span>}
          {property.is_verified && <span>✓ {t.verified}</span>}
        </div>
        <div className="detail-report"><button type="button" onClick={()=>setReportOpen(v=>!v)}>{t.report}</button>{reportOpen&&<form onSubmit={submitReport}><label>{t.reportReason}<select value={reportReason} onChange={e=>setReportReason(e.target.value)}>{["fraud","misleading","safety","harassment","other"].map(x=><option key={x} value={x}>{t[x]}</option>)}</select></label><label>{t.reportDescription}<textarea value={reportDescription} onChange={e=>setReportDescription(e.target.value)} minLength={10} maxLength={2000} required/></label><button disabled={reportBusy}>{reportBusy?t.sending:t.reportSend}</button></form>}</div>
        <div className="detail-price-insight">
          <div className="price-insight-heading"><span>✦</span><strong>{(priceInsightCopy[language] || priceInsightCopy.fr).title}</strong></div>
          {priceInsight ? <><span className={"price-insight-status "+priceInsight.tone}>{priceInsight.label}</span><p>{(priceInsightCopy[language] || priceInsightCopy.fr).based}</p><div className="price-insight-median"><span>{language==="ar"?"الوسيط التقريبي":language==="en"?"Comparable median":language==="de"?"Vergleichsmedian":language==="es"?"Mediana comparable":language==="it"?"Mediana comparabile":"Médiane comparable"}</span><strong>{new Intl.NumberFormat(language==="ar"?"ar-MA":"fr-FR",{maximumFractionDigits:0}).format(priceInsight.median)} {currency}</strong><small>{priceInsight.count} {(priceInsightCopy[language] || priceInsightCopy.fr).sample}</small></div></> : <p>{(priceInsightCopy[language] || priceInsightCopy.fr).few}</p>}
        </div>
        {property.owner_id !== user?.id && <section className="direct-message-card">
          <button type="button" className="detail-message-button" onClick={() => { if (!user) { onLogin(); return; } setMessageOpen(value => !value); }}>
            {t.directMessage}
          </button>
          {messageOpen && <form className="direct-message-form" onSubmit={startDirectMessage}>
            <textarea rows="3" maxLength="5000" required value={directMessage} onChange={event => setDirectMessage(event.target.value)} placeholder={t.directMessagePlaceholder} />
            <button type="submit" disabled={directMessageBusy || !directMessage.trim()}>{directMessageBusy ? t.sending : t.send}</button>
          </form>}
        </section>}
        <div className="detail-price"><strong>{offerApplies?<><del className="property-old-price">{new Intl.NumberFormat("fr-FR").format(property.price||0)} {currency}</del> {new Intl.NumberFormat("fr-FR").format(effectiveUnitPrice)} {currency} <span className="property-discount-tag">-{Number(property.discount_percent)}%</span></>:<>{new Intl.NumberFormat("fr-FR").format(property.price || 0)} {currency}</>}</strong><span>/ {property.rental_period || "période"}</span></div>
        <form className="booking-form" onSubmit={requestBooking}>
          <h3>{t.book}</h3>
          <div className="booking-date-grid">
            <label>{t.arrival}<input type="date" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} required /></label>
            <label>{t.departure}<input type="date" min={checkIn || today} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} required /></label>
          </div>
          <label className="booking-guest-count">{guestLabel}<select value={guestCount} onChange={event=>setGuestCount(Number(event.target.value))}>{Array.from({length:maxGuests},(_,index)=>index+1).map(count=><option key={count} value={count}>{count}</option>)}</select></label>
          <div className="rental-offer-box">
            <button type="button" className={offerOpen?"rental-offer-toggle active":"rental-offer-toggle"} onClick={()=>{setOfferOpen(value=>!value);setNotice("");}}>{offerOpen?"− ":"＋ "}{offer.toggle}</button>
            {offerOpen && <div className="rental-offer-fields"><label>{offer.label} ({currency} / {property.rental_period || "période"})<input type="number" min="1" step="0.01" value={offerPrice} onChange={event=>setOfferPrice(event.target.value)} placeholder={String(property.price||"")} required /></label><small>{offer.hint}</small></div>}
          </div>
          <label>{t.ownerMessage}<textarea rows="3" maxLength="1500" value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t.placeholder} /></label>
          {units > 0 && <div className="booking-total"><span>{units} × {new Intl.NumberFormat("fr-FR").format(effectiveUnitPrice)} {currency}</span><strong>{new Intl.NumberFormat("fr-FR").format(total)} {currency}</strong></div>}
          {notice && <p className="booking-notice" role="status">{notice}</p>}
          <button className="booking-submit" disabled={busy}>{busy ? t.sending : user ? t.send : t.login}</button>
          <small>{t.pending}</small>
        </form>
      </div>
    </section>
  </div>;
}
