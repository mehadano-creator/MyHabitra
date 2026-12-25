import { useEffect, useState } from "react";
import { supabase } from "../supabase";

export default function AccountDashboard({ user, onClose, onSignOut }) {
  const [profile,setProfile]=useState(null),[properties,setProperties]=useState([]),[bookings,setBookings]=useState([]),[tab,setTab]=useState("overview"),[busy,setBusy]=useState(true),[error,setError]=useState("");
  const [showNew,setShowNew]=useState(false),[newTitle,setNewTitle]=useState(""),[newCity,setNewCity]=useState(""),[newPrice,setNewPrice]=useState(""),[newPeriod,setNewPeriod]=useState("monthly"),[saving,setSaving]=useState(false),[actionBusy,setActionBusy]=useState("");
  useEffect(()=>{let live=true;(async()=>{
    const [p,l,b,o]=await Promise.all([
      supabase.from("profiles").select("full_name,phone,country,city,avatar_url,roles").eq("id",user.id).maybeSingle(),
      supabase.from("properties").select("id,title,city,price,currency,moderation_status,created_at").eq("owner_id",user.id).is("owner_archived_at",null).order("created_at",{ascending:false}).limit(30),
      supabase.from("rental_bookings").select("id,property_id,tenant_id,check_in,check_out,status,total_price,currency,created_at").eq("tenant_id",user.id).order("created_at",{ascending:false}).limit(30),
      supabase.rpc("get_owner_rental_bookings")
    ]);
    if(!live)return;
    if(p.error)setError("Impossible de charger votre profil.");
    setProfile(p.data||{});setProperties(l.data||[]);
    const tenantRows=(b.data||[]).map(x=>({...x,asOwner:false}));
    const ownerRows=(o.data||[]).map(x=>({...x,id:x.booking_id,asOwner:true}));
    setBookings([...ownerRows,...tenantRows].filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i).sort((x,y)=>new Date(y.created_at)-new Date(x.created_at)));
    setBusy(false);
  })();return()=>{live=false}},[user.id]);
  const label=profile?.full_name||user.user_metadata?.full_name||user.email;
  async function createListing(e){
    e.preventDefault();setSaving(true);setError("");
    const {data,error:err}=await supabase.from("properties").insert({owner_id:user.id,title:newTitle.trim(),description:"",type:"Rent",property_type:"Apartment",city:newCity.trim(),country:"Morocco",price:Number(newPrice),currency:"MAD",rental_period:newPeriod,availability_status:"available",moderation_status:"published"}).select("id,title,city,price,currency,moderation_status,created_at").single();
    if(err)setError(err.message);else{setProperties([data,...properties]);setShowNew(false);setNewTitle("");setNewCity("");setNewPrice("");}
    setSaving(false);
  }
  async function manageBooking(id,action){
    setActionBusy(id);setError("");
    const {error:err}=await supabase.rpc("manage_rental_booking",{p_booking_id:id,p_action:action});
    if(err)setError(err.message);else setBookings(bookings.map(b=>b.id===id?{...b,status:action==="accept"?"accepted":"rejected"}:b));
    setActionBusy("");
  }
  return <div className="account-overlay"><section className="account-panel">
    <header><div className="account-brand"><img src="/locahome-mark.svg" alt=""/> <strong>Mon espace</strong></div><button className="modal-close" onClick={onClose}>×</button></header>
    <div className="account-welcome"><span className="eyebrow">VOTRE ESPACE LOCAHOME</span><h2>Bonjour, {label?.split(" ")[0] || "bienvenue"}.</h2><p>{user.email}</p></div>
    <nav className="account-tabs"><button className={tab==="overview"?"on":""} onClick={()=>setTab("overview")}>Vue d'ensemble</button><button className={tab==="listings"?"on":""} onClick={()=>setTab("listings")}>Mes annonces</button><button className={tab==="bookings"?"on":""} onClick={()=>setTab("bookings")}>Mes réservations</button></nav>
    {error&&<p className="account-error">{error}</p>}
    {busy?<p className="account-loading">Chargement de votre espace…</p>:<>
      {tab==="overview"&&<div className="account-cards"><article><small>Mes annonces</small><strong>{properties.length}</strong></article><article><small>Mes réservations</small><strong>{bookings.length}</strong></article><article><small>Compte</small><strong className="account-status">Actif</strong></article><div className="account-profile"><h3>Informations du profil</h3><p><b>Nom :</b> {profile?.full_name||"À compléter"}</p><p><b>Ville :</b> {profile?.city||"Non renseignée"}</p><p><b>Pays :</b> {profile?.country||"Maroc"}</p></div></div>}
      {tab==="listings"&&<><div className="account-toolbar"><strong>Vos espaces en location</strong><button onClick={()=>setShowNew(!showNew)}>+ Nouvelle annonce</button></div>{showNew&&<form className="new-listing-form" onSubmit={createListing}><input required maxLength="100" value={newTitle} onChange={e=>setNewTitle(e.target.value)} placeholder="Titre de l'annonce"/><input required value={newCity} onChange={e=>setNewCity(e.target.value)} placeholder="Ville"/><input required type="number" min="1" value={newPrice} onChange={e=>setNewPrice(e.target.value)} placeholder="Prix en MAD"/><select value={newPeriod} onChange={e=>setNewPeriod(e.target.value)}><option value="daily">Par jour</option><option value="weekly">Par semaine</option><option value="monthly">Par mois</option><option value="yearly">Par an</option></select><button disabled={saving}>{saving?"Publication…":"Publier l'annonce"}</button></form>}<div className="account-list">{properties.length?properties.map(x=><article key={x.id}><div><strong>{x.title}</strong><small>{x.city||"Ville non précisée"} · {x.moderation_status||"En attente"}</small></div><b>{new Intl.NumberFormat("fr-FR").format(x.price||0)} {x.currency||"MAD"}</b></article>):<p>Vous n'avez pas encore publié d'annonce.</p>}</div></>}
      {tab==="bookings"&&<div className="account-list">{bookings.length?bookings.map(x=><article key={x.id}><div><strong>{x.property_title||"Séjour réservé"} · {x.check_in} → {x.check_out}</strong><small>{x.asOwner?"Demande reçue":"Votre réservation"} · Statut : {x.status}</small></div><div className="booking-actions"><b>{new Intl.NumberFormat("fr-FR").format(x.total_price||0)} {x.currency||"MAD"}</b>{x.asOwner&&x.status==="pending"&&<><button disabled={!!actionBusy} onClick={()=>manageBooking(x.id,"accept")}>Accepter</button><button className="reject-booking" disabled={!!actionBusy} onClick={()=>manageBooking(x.id,"reject")}>Refuser</button></>}</div></article>):<p>Aucune réservation pour le moment.</p>}</div>}
    </>}
    <button className="signout-button" onClick={onSignOut}>Se déconnecter</button>
  </section></div>;
}
