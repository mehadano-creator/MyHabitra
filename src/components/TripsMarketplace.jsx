import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";

const empty={title:"",destination:"",country:"Morocco",category:"Nature",description:"",itinerary:"",start_date:"",end_date:"",duration_hours:"4",price:"",capacity:"10",meeting_point:""};
const tripDate=(value)=>value?new Date(value+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"}):"Date à confirmer";
const money=(value,currency)=>new Intl.NumberFormat("fr-FR").format(Number(value||0))+" "+(currency||"MAD");

export default function TripsMarketplace({user,onLogin,language="fr"}){
 const sectionCopy={fr:{eyebrow:"LOCAHOME TRIPS",title:"Vivez plus que le séjour",intro:"Découvrez des excursions et des expériences organisées près de votre destination.",organize:"+ Organiser une sortie",login:"Se connecter pour organiser",empty:"Aucune expérience publiée pour le moment. Revenez bientôt pour découvrir les premières sorties."},en:{eyebrow:"LOCAHOME TRIPS",title:"Make more of your stay",intro:"Discover excursions and experiences organised near your destination.",organize:"+ Organise an experience",login:"Log in to organise",empty:"No experiences have been published yet. Check back soon."},ar:{eyebrow:"رحلات لوكا هوم",title:"عِش أكثر من مجرد إقامة",intro:"اكتشف الرحلات والتجارب المنظمة بالقرب من وجهتك.",organize:"+ نظّم رحلة",login:"سجّل الدخول للتنظيم",empty:"لا توجد تجارب منشورة حالياً. عد لاحقاً لاكتشاف أولى الرحلات."},
de:{eyebrow:"LOCAHOME ERLEBNISSE",title:"Mehr als nur ein Aufenthalt",intro:"Entdecken Sie Ausflüge und Erlebnisse in der Nähe Ihres Reiseziels.",organize:"+ Erlebnis organisieren",login:"Zum Organisieren anmelden",empty:"Noch keine Erlebnisse veröffentlicht. Schauen Sie bald wieder vorbei."},
 es:{eyebrow:"EXPERIENCIAS LOCAHOME",title:"Vive mucho más que una estancia",intro:"Descubre excursiones y experiencias cerca de tu destino.",organize:"+ Organizar una experiencia",login:"Inicia sesión para organizar",empty:"Todavía no hay experiencias publicadas. Vuelve pronto."},
 it:{eyebrow:"ESPERIENZE LOCAHOME",title:"Vivi più di un semplice soggiorno",intro:"Scopri escursioni ed esperienze vicino alla tua destinazione.",organize:"+ Organizza un'esperienza",login:"Accedi per organizzare",empty:"Nessuna esperienza pubblicata al momento. Torna presto."}};
 const t=sectionCopy[language]||sectionCopy.fr;
 const [trips,setTrips]=useState([]),[bookings,setBookings]=useState([]),[showForm,setShowForm]=useState(false),[form,setForm]=useState(empty),[participants,setParticipants]=useState({}),[messages,setMessages]=useState({}),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const myBookings=useMemo(()=>new Set(bookings.filter(b=>b.user_id===user?.id).map(b=>b.trip_id)),[bookings,user?.id]);
 async function load(){
  if(!supabase){setNotice("Le service est momentanément indisponible.");return;}
  const [{data:tripRows,error:tripError},{data:bookingRows}]=await Promise.all([
   supabase.from("trips").select("id,organizer_id,title,destination,country,category,description,itinerary,start_date,end_date,duration_hours,price,currency,capacity,booked_spots,meeting_point,cover_image,status,created_at").eq("status","published").gte("start_date",new Date().toISOString().slice(0,10)).order("start_date",{ascending:true}).limit(30),
   user?supabase.from("trip_bookings").select("id,trip_id,user_id,participants,message,status,created_at").order("created_at",{ascending:false}).limit(100):Promise.resolve({data:[]})
  ]);
  if(tripError)setNotice("Impossible de charger les sorties.");
  setTrips(tripRows||[]);setBookings(bookingRows||[]);
 }
 useEffect(()=>{load()},[user?.id]);
 async function createTrip(e){
  e.preventDefault();if(!supabase){setNotice("Le service est momentanément indisponible.");return;}if(!user){onLogin();return;}setBusy(true);setNotice("");
  const payload={organizer_id:user.id,title:form.title.trim(),destination:form.destination.trim(),country:form.country,category:form.category,description:form.description.trim(),itinerary:form.itinerary.trim(),start_date:form.start_date,end_date:form.end_date||null,duration_hours:Number(form.duration_hours),price:Number(form.price),currency:form.country==="France"?"EUR":"MAD",capacity:Number(form.capacity),meeting_point:form.meeting_point.trim(),status:"published"};
  const {error}=await supabase.from("trips").insert(payload);
  if(error)setNotice(error.message);else{setNotice("Votre sortie est publiée.");setShowForm(false);setForm(empty);await load();}
  setBusy(false);
 }
 async function bookTrip(trip){
  if(!supabase){setNotice("Le service est momentanément indisponible.");return;}
  if(!user){onLogin();return;}
  const count=Math.max(1,Math.min(20,Number(participants[trip.id]||1)));
  const {error}=await supabase.from("trip_bookings").insert({trip_id:trip.id,user_id:user.id,participants:count,message:messages[trip.id]?.trim()||null,status:"pending"});
  if(error)setNotice(error.code==="23505"?"Vous avez déjà envoyé une demande pour cette sortie.":error.message);
  else{setNotice("Votre demande de participation a été envoyée.");await load();}
 }
 async function decideBooking(id,status){
  if(!supabase){setNotice("Le service est momentanément indisponible.");return;}
  const {error}=await supabase.from("trip_bookings").update({status}).eq("id",id);
  if(error)setNotice(error.message);else{setNotice(status==="accepted"?"Participant accepté.":"Demande refusée.");await load();}
 }
 return <section className="trips-section" id="trips">
  <div className="section-top"><div><span className="eyebrow">{t.eyebrow}</span><h2>{t.title}</h2><p>{t.intro}</p></div><button className="trip-create-trigger" onClick={()=>user?setShowForm(!showForm):onLogin()}>{user?t.organize:t.login}</button></div>
  {notice&&<p className="trip-notice" role="status">{notice}</p>}
  {showForm&&<form className="trip-create-form" onSubmit={createTrip}><h3>Publier une expérience</h3><div className="trip-form-grid"><label>Nom de la sortie<input required minLength="3" maxLength="140" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><label>Destination<input required value={form.destination} onChange={e=>setForm({...form,destination:e.target.value})}/></label><label>Pays<select value={form.country} onChange={e=>setForm({...form,country:e.target.value})}><option>Morocco</option><option>France</option></select></label><label>Catégorie<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{["Nature","Adventure","Sea","Culture","Excursion","Family","Other"].map(x=><option key={x}>{x}</option>)}</select></label><label>Date de départ<input type="date" min={new Date().toISOString().slice(0,10)} required value={form.start_date} onChange={e=>setForm({...form,start_date:e.target.value})}/></label><label>Date de fin<input type="date" min={form.start_date||new Date().toISOString().slice(0,10)} value={form.end_date} onChange={e=>setForm({...form,end_date:e.target.value})}/></label><label>Durée (heures)<input type="number" min="0.5" step="0.5" required value={form.duration_hours} onChange={e=>setForm({...form,duration_hours:e.target.value})}/></label><label>Prix par personne (MAD)<input type="number" min="0" step="0.01" required value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label><label>Places disponibles<input type="number" min="1" max="500" required value={form.capacity} onChange={e=>setForm({...form,capacity:e.target.value})}/></label><label>Point de rencontre<input value={form.meeting_point} onChange={e=>setForm({...form,meeting_point:e.target.value})}/></label></div><label>Description<textarea rows="3" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><label>Programme<textarea rows="3" value={form.itinerary} onChange={e=>setForm({...form,itinerary:e.target.value})}/></label><button disabled={busy}>{busy?"Publication…":"Publier la sortie"}</button><small>Les participations sont des demandes à confirmer. Aucun paiement n'est collecté dans cette version.</small></form>}
  <div className="trip-grid">{trips.map(t=>{const own=t.organizer_id===user?.id;const remaining=Math.max(0,t.capacity-t.booked_spots);const tripRequests=bookings.filter(b=>b.trip_id===t.id);return <article className="trip-card" key={t.id}>{t.cover_image&&<img className="trip-cover" src={t.cover_image} alt={t.title}/>}<div className="trip-card-top"><span>{t.category}</span><span>{remaining} places</span></div><h3>{t.title}</h3><p className="trip-destination">⌖ {t.destination}, {t.country}</p><p>{t.description||"Une expérience à découvrir avec LocaHome."}</p><div className="trip-meta"><span>{tripDate(t.start_date)}</span><span>{t.duration_hours} h</span></div><strong>{money(t.price,t.currency)} <small>/ personne</small></strong>{own?<div className="trip-owner-requests"><b>Demandes reçues</b>{tripRequests.length?tripRequests.map(b=><div key={b.id}><span>{b.participants} participant(s) · {b.status}</span>{b.status==="pending"&&<span><button onClick={()=>decideBooking(b.id,"accepted")}>Accepter</button><button onClick={()=>decideBooking(b.id,"rejected")}>Refuser</button></span>}</div>):<small>Aucune demande pour le moment.</small>}</div>:<div className="trip-book-form">{myBookings.has(t.id)?<span>Demande déjà envoyée</span>:<><label>Participants<input type="number" min="1" max={Math.min(20,remaining||1)} value={participants[t.id]||1} onChange={e=>setParticipants({...participants,[t.id]:e.target.value})}/></label><input placeholder="Message (facultatif)" value={messages[t.id]||""} onChange={e=>setMessages({...messages,[t.id]:e.target.value})}/><button disabled={!remaining} onClick={()=>bookTrip(t)}>{remaining?"Demander une place":"Complet"}</button></>}</div>}</article>})}</div>
  {!trips.length&&<div className="trip-empty">{t.empty}</div>}
 </section>;
}
