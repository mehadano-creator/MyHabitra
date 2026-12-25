import { useEffect, useState } from "react";
import { supabase } from "../supabase";

export default function AccountDashboard({ user, onClose, onSignOut }) {
  const [profile,setProfile]=useState(null),[properties,setProperties]=useState([]),[bookings,setBookings]=useState([]),[tab,setTab]=useState("overview"),[busy,setBusy]=useState(true),[error,setError]=useState("");
  useEffect(()=>{let live=true;(async()=>{
    const [p,l,b]=await Promise.all([
      supabase.from("profiles").select("full_name,phone,country,city,avatar_url,roles").eq("id",user.id).maybeSingle(),
      supabase.from("properties").select("id,title,city,price,currency,moderation_status,created_at").eq("owner_id",user.id).is("owner_archived_at",null).order("created_at",{ascending:false}).limit(30),
      supabase.from("rental_bookings").select("id,property_id,tenant_id,check_in,check_out,status,total_price,currency,created_at").or("tenant_id.eq."+user.id).order("created_at",{ascending:false}).limit(30)
    ]);
    if(!live)return;
    if(p.error)setError("Impossible de charger votre profil.");
    setProfile(p.data||{});
    setProperties(l.data||[]);
    setBookings(b.data||[]);
    setBusy(false);
  })();return()=>{live=false}},[user.id]);
  const label=profile?.full_name||user.user_metadata?.full_name||user.email;
  return <div className="account-overlay"><section className="account-panel">
    <header><div className="account-brand"><img src="/locahome-mark.svg" alt=""/> <strong>Mon espace</strong></div><button className="modal-close" onClick={onClose}>×</button></header>
    <div className="account-welcome"><span className="eyebrow">VOTRE ESPACE LOCAHOME</span><h2>Bonjour, {label?.split(" ")[0] || "bienvenue"}.</h2><p>{user.email}</p></div>
    <nav className="account-tabs"><button className={tab==="overview"?"on":""} onClick={()=>setTab("overview")}>Vue d'ensemble</button><button className={tab==="listings"?"on":""} onClick={()=>setTab("listings")}>Mes annonces</button><button className={tab==="bookings"?"on":""} onClick={()=>setTab("bookings")}>Mes réservations</button></nav>
    {error&&<p className="account-error">{error}</p>}
    {busy?<p className="account-loading">Chargement de votre espace…</p>:<>
      {tab==="overview"&&<div className="account-cards"><article><small>Mes annonces</small><strong>{properties.length}</strong></article><article><small>Mes réservations</small><strong>{bookings.length}</strong></article><article><small>Compte</small><strong className="account-status">Actif</strong></article><div className="account-profile"><h3>Informations du profil</h3><p><b>Nom :</b> {profile?.full_name||"À compléter"}</p><p><b>Ville :</b> {profile?.city||"Non renseignée"}</p><p><b>Pays :</b> {profile?.country||"Maroc"}</p></div></div>}
      {tab==="listings"&&<div className="account-list">{properties.length?properties.map(x=><article key={x.id}><div><strong>{x.title}</strong><small>{x.city||"Ville non précisée"} · {x.moderation_status||"En attente"}</small></div><b>{new Intl.NumberFormat("fr-FR").format(x.price||0)} {x.currency||"MAD"}</b></article>):<p>Vous n'avez pas encore publié d'annonce.</p>}</div>}
      {tab==="bookings"&&<div className="account-list">{bookings.length?bookings.map(x=><article key={x.id}><div><strong>Séjour du {x.check_in} au {x.check_out}</strong><small>Statut : {x.status}</small></div><b>{new Intl.NumberFormat("fr-FR").format(x.total_price||0)} {x.currency||"MAD"}</b></article>):<p>Aucune réservation pour le moment.</p>}</div>}
    </>}
    <button className="signout-button" onClick={onSignOut}>Se déconnecter</button>
  </section></div>;
}
