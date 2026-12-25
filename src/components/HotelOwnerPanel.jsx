import { useEffect, useState } from "react";
import { supabase } from "../supabase";

const initial={name:"",address:"",city:"",country:"Morocco",description:"",category:"hotel",booking_mode:"request_to_book"};
export default function HotelOwnerPanel({user}){
 const [hotels,setHotels]=useState([]),[bookings,setBookings]=useState([]),[form,setForm]=useState(initial),[roomForm,setRoomForm]=useState({hotel_id:"",name:"",capacity:2,beds:1,price_per_night:"",total_rooms:1}),[showHotel,setShowHotel]=useState(false),[showRoom,setShowRoom]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 async function load(){
  const [{data:hotelData,error:hotelError},{data:bookingData,error:bookingError}]=await Promise.all([
   supabase.rpc("get_my_hotel_dashboard"),
   supabase.from("hotel_bookings").select("id,hotel_id,guest_id,check_in,check_out,num_adults,num_children,num_rooms,status,total_price,currency,created_at").order("created_at",{ascending:false}).limit(100)
  ]);
  if(hotelError)setNotice("Impossible de charger vos établissements.");
  if(bookingError)setNotice("Impossible de charger les réservations hôtelières.");
  setHotels(Array.isArray(hotelData)?hotelData:[]);setBookings(bookingData||[]);
 }
 useEffect(()=>{if(supabase)load();else setNotice("Service indisponible.");},[user.id]);
 async function createHotel(e){
  e.preventDefault();setBusy(true);setNotice("");
  const {error}=await supabase.from("hotels").insert({owner_id:user.id,name:form.name.trim(),address:form.address.trim(),city:form.city.trim(),description:form.description.trim(),country:form.country,category:form.category,room_management_mode:"room_types",booking_mode:form.booking_mode,currency:form.country==="France"?"EUR":"MAD"}).select("id").single();
  if(error)setNotice(error.message);else{setNotice("Établissement créé. Il sera visible après validation par LocaHome.");setForm(initial);setShowHotel(false);await load();}
  setBusy(false);
 }
 async function createRoomType(e){
  e.preventDefault();setBusy(true);setNotice("");
  const {error}=await supabase.from("hotel_room_types").insert({hotel_id:roomForm.hotel_id,name:roomForm.name.trim(),capacity:Number(roomForm.capacity),beds:Number(roomForm.beds),price_per_night:Number(roomForm.price_per_night),total_rooms:Number(roomForm.total_rooms),currency:hotels.find(h=>h.id===roomForm.hotel_id)?.currency||"MAD"});
  if(error)setNotice(error.message);else{setNotice("Type de chambre ajouté.");setRoomForm({hotel_id:roomForm.hotel_id,name:"",capacity:2,beds:1,price_per_night:"",total_rooms:1});setShowRoom(false);await load();}
  setBusy(false);
 }
 async function decide(id,decision){
  setBusy(true);setNotice("");
  const {data,error}=await supabase.rpc("respond_to_hotel_booking",{p_booking_id:id,p_decision:decision});
  if(error)setNotice(error.message);else{setNotice(data?"Réservation mise à jour.":"La demande a expiré.");await load();}
  setBusy(false);
 }
 return <section className="hotel-owner-panel"><div className="account-toolbar"><strong>Vos établissements</strong><button onClick={()=>setShowHotel(!showHotel)}>+ Ajouter un hôtel</button></div>{notice&&<p className="account-error">{notice}</p>}
 {showHotel&&<form className="new-listing-form" onSubmit={createHotel}><h3>Créer un établissement</h3><input required maxLength="140" placeholder="Nom de l'hôtel / riad" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/><input required placeholder="Adresse complète" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/><input required placeholder="Ville" value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/><select value={form.country} onChange={e=>setForm({...form,country:e.target.value})}><option value="Morocco">Maroc · MAD</option><option value="France">France · EUR</option></select><select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{["hotel","riad","guesthouse","resort","boutique_hotel","serviced_apartment"].map(x=><option key={x} value={x}>{x.replaceAll("_"," ")}</option>)}</select><select value={form.booking_mode} onChange={e=>setForm({...form,booking_mode:e.target.value})}><option value="request_to_book">Demande à confirmer</option><option value="instant">Réservation instantanée</option><option value="both">Les deux modes</option></select><textarea rows="3" placeholder="Description" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/><button disabled={busy}>{busy?"Création…":"Créer l'établissement"}</button><small>Votre établissement doit être vérifié avant d'apparaître dans les résultats publics.</small></form>}
 {hotels.map(h=><article className="owner-hotel-card" key={h.id}><div><strong>{h.name}</strong><small>{h.city} · {h.verification_status} · {h.room_management_mode}</small><small>{(h.hotel_room_types||[]).length} types de chambres</small></div><button onClick={()=>{setRoomForm({...roomForm,hotel_id:h.id});setShowRoom(true);}}>+ Ajouter une chambre</button></article>)}
 {showRoom&&<form className="new-listing-form" onSubmit={createRoomType}><h3>Ajouter un type de chambre</h3><select value={roomForm.hotel_id} onChange={e=>setRoomForm({...roomForm,hotel_id:e.target.value})} required>{hotels.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}</select><input required placeholder="Nom (Standard, Deluxe…)" value={roomForm.name} onChange={e=>setRoomForm({...roomForm,name:e.target.value})}/><div className="profile-form-grid"><input type="number" min="1" value={roomForm.capacity} onChange={e=>setRoomForm({...roomForm,capacity:e.target.value})} placeholder="Capacité"/><input type="number" min="1" value={roomForm.beds} onChange={e=>setRoomForm({...roomForm,beds:e.target.value})} placeholder="Lits"/></div><div className="profile-form-grid"><input type="number" min="1" value={roomForm.price_per_night} onChange={e=>setRoomForm({...roomForm,price_per_night:e.target.value})} placeholder="Prix par nuit (MAD)" required/><input type="number" min="1" value={roomForm.total_rooms} onChange={e=>setRoomForm({...roomForm,total_rooms:e.target.value})} placeholder="Nombre de chambres"/></div><button disabled={busy}>Enregistrer les chambres</button></form>}
 <h3 className="hotel-owner-bookings-title">Demandes de réservation</h3><div className="account-list">{bookings.length?bookings.map(b=><article key={b.id}><div><strong>{hotels.find(h=>h.id===b.hotel_id)?.name||"Hôtel"} · {b.check_in} → {b.check_out}</strong><small>{b.num_rooms} chambre(s) · {b.num_adults} adulte(s) · {b.num_children} enfant(s) · {b.status}</small></div><div className="booking-actions"><b>{new Intl.NumberFormat("fr-FR").format(b.total_price)} {b.currency}</b>{b.status==="pending"&&<><button disabled={busy} onClick={()=>decide(b.id,"accept")}>Accepter</button><button className="reject-booking" disabled={busy} onClick={()=>decide(b.id,"reject")}>Refuser</button></>}</div></article>):<p>Aucune demande hôtelière pour le moment.</p>}</div>
 </section>;
}
