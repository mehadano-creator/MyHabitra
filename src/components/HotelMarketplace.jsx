import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";

const dateToday=()=>new Date().toISOString().slice(0,10);
const fmt=(v)=>new Intl.NumberFormat("fr-FR").format(Number(v||0));
export default function HotelMarketplace({user,onLogin,language="fr"}){
 const sectionCopy={fr:{eyebrow:"LOCAHOME HOTELS",title:"Des adresses pour vous accueillir",intro:"Hôtels, riads et maisons d’hôtes vérifiés.",destination:"Destination",placeholder:"Ville, hôtel ou adresse",view:"Voir les chambres",empty:"Aucun hôtel vérifié ne correspond à cette recherche.",verified:"ÉTABLISSEMENT VÉRIFIÉ"},en:{eyebrow:"LOCAHOME HOTELS",title:"Places ready to welcome you",intro:"Verified hotels, riads and guest houses.",destination:"Destination",placeholder:"City, hotel or address",view:"View rooms",empty:"No verified hotels match this search.",verified:"VERIFIED PROPERTY"},ar:{eyebrow:"فنادق لوكا هوم",title:"أماكن ترحب بك",intro:"فنادق ورياض ودور ضيافة موثّقة.",destination:"الوجهة",placeholder:"المدينة أو الفندق أو العنوان",view:"عرض الغرف",empty:"لا توجد فنادق موثّقة تطابق البحث.",verified:"مؤسسة موثّقة"},
de:{eyebrow:"LOCAHOME HOTELS",title:"Unterkünfte, die Sie willkommen heißen",intro:"Geprüfte Hotels, Riads und Gästehäuser.",destination:"Reiseziel",placeholder:"Stadt, Hotel oder Adresse",view:"Zimmer ansehen",empty:"Keine geprüften Hotels für diese Suche.",verified:"GEPRÜFTE UNTERKUNFT"},
 es:{eyebrow:"LOCAHOME HOTELES",title:"Lugares listos para recibirte",intro:"Hoteles, riads y casas de huéspedes verificados.",destination:"Destino",placeholder:"Ciudad, hotel o dirección",view:"Ver habitaciones",empty:"No hay hoteles verificados para esta búsqueda.",verified:"ALOJAMIENTO VERIFICADO"},
 it:{eyebrow:"LOCAHOME HOTEL",title:"Alloggi pronti ad accoglierti",intro:"Hotel, riad e pensioni verificati.",destination:"Destinazione",placeholder:"Città, hotel o indirizzo",view:"Vedi camere",empty:"Nessun hotel verificato corrisponde alla ricerca.",verified:"STRUTTURA VERIFICATA"}};
 const t=sectionCopy[language]||sectionCopy.fr;
 const [hotels,setHotels]=useState([]),[favoriteHotelIds,setFavoriteHotelIds]=useState([]),[roomTypes,setRoomTypes]=useState([]),[rooms,setRooms]=useState([]),[search,setSearch]=useState(""),[selected,setSelected]=useState(null),[checkIn,setCheckIn]=useState(""),[checkOut,setCheckOut]=useState(""),[adults,setAdults]=useState(2),[children,setChildren]=useState(0),[numRooms,setNumRooms]=useState(1),[roomTypeId,setRoomTypeId]=useState(""),[roomIds,setRoomIds]=useState([]),[mode,setMode]=useState("request_to_book"),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 useEffect(()=>{let live=true;(async()=>{
  if(!supabase){setNotice("Le service est momentanément indisponible.");return;}
  const {data,error}=await supabase.from("hotels").select("id,owner_id,name,description,address,city,category,currency,verification_status,room_management_mode,booking_mode,metadata").eq("verification_status","verified").order("created_at",{ascending:false}).limit(60);
  if(!live)return;if(error){setNotice("Les hôtels ne sont pas disponibles pour le moment.");return;}
  const list=data||[];setHotels(list);
  const typeIds=list.filter(x=>x.room_management_mode==="room_types").map(x=>x.id);
  const roomHotelIds=list.filter(x=>x.room_management_mode==="individual_rooms").map(x=>x.id);
  const [typesResult,roomsResult]=await Promise.all([
   typeIds.length?supabase.from("hotel_room_types").select("id,hotel_id,name,description,capacity,beds,price_per_night,currency,total_rooms,amenities,photos").in("hotel_id",typeIds):Promise.resolve({data:[]}),
   roomHotelIds.length?supabase.from("hotel_rooms").select("id,hotel_id,description,capacity,beds,price_per_night,currency,status,amenities,photos").in("hotel_id",roomHotelIds).eq("status","available"):Promise.resolve({data:[]})
  ]);
  if(!live)return;setRoomTypes(typesResult.data||[]);setRooms(roomsResult.data||[]);
 })();return()=>{live=false}},[]);
 useEffect(()=>{let live=true;if(!user||!supabase){setFavoriteHotelIds([]);return()=>{live=false;};}supabase.from("user_favorites").select("entity_id").eq("user_id",user.id).eq("entity_type","hotel").then(({data})=>{if(live)setFavoriteHotelIds((data||[]).map(x=>String(x.entity_id)));});return()=>{live=false;}},[user?.id]);
 async function toggleHotelFavorite(h){
  if(!user){onLogin();return;}
  const id=String(h.id),exists=favoriteHotelIds.includes(id);
  if(exists){const {error}=await supabase.from("user_favorites").delete().eq("user_id",user.id).eq("entity_type","hotel").eq("entity_id",id);if(!error)setFavoriteHotelIds(old=>old.filter(x=>x!==id));}
  else{const {error}=await supabase.from("user_favorites").insert({user_id:user.id,entity_type:"hotel",entity_id:id});if(!error)setFavoriteHotelIds(old=>[...old,id]);}
 }
 const visible=useMemo(()=>hotels.filter(h=>[h.name,h.city,h.address,h.category].join(" ").toLowerCase().includes(search.trim().toLowerCase())),[hotels,search]);
 const hotelTypes=selected?roomTypes.filter(x=>x.hotel_id===selected.id):[];
 const hotelRooms=selected?rooms.filter(x=>x.hotel_id===selected.id):[];
 const selectedType=hotelTypes.find(x=>x.id===roomTypeId)||hotelTypes[0];
 const selectedRooms=hotelRooms.filter(x=>roomIds.includes(x.id));
 const nights=checkIn&&checkOut?Math.ceil((new Date(checkOut+"T00:00:00")-new Date(checkIn+"T00:00:00"))/86400000):0;
 const pricePerNight=selected?.room_management_mode==="room_types"?Number(selectedType?.price_per_night||0)*numRooms:selectedRooms.reduce((sum,r)=>sum+Number(r.price_per_night||0),0);
 const total=pricePerNight*Math.max(0,nights);
 function openHotel(h){setSelected(h);setCheckIn("");setCheckOut("");setAdults(2);setChildren(0);setNumRooms(1);setRoomTypeId(roomTypes.find(x=>x.hotel_id===h.id)?.id||"");setRoomIds([]);setMode(h.booking_mode==="instant"?"instant":"request_to_book");setNotice("");}
 async function book(event){
  event.preventDefault();if(!user){onLogin();return;}if(!selected||!nights||nights>365){setNotice("Choisissez des dates valides (maximum 365 nuits).");return;}
  if(selected.owner_id===user.id){setNotice("Vous ne pouvez pas réserver votre propre hôtel.");return;}
  const typeMode=selected.room_management_mode==="room_types";
  if(typeMode&&!selectedType){setNotice("Aucun type de chambre disponible.");return;}
  if(!typeMode&&roomIds.length!==numRooms){setNotice("Sélectionnez exactement le nombre de chambres demandé.");return;}
  setBusy(true);setNotice("");
  const {data,error}=await supabase.rpc("create_hotel_booking",{p_hotel_id:selected.id,p_check_in:checkIn,p_check_out:checkOut,p_num_adults:Number(adults),p_num_children:Number(children),p_num_rooms:Number(numRooms),p_booking_mode:mode,p_room_type_id:typeMode?selectedType.id:null,p_room_ids:typeMode?null:roomIds});
  if(error)setNotice(error.message||"La réservation n'a pas pu être envoyée.");else setNotice("Demande envoyée. Référence : "+data);
  setBusy(false);
 }
 return <section className="hotel-section" id="hotels"><div className="section-top"><div><span className="eyebrow">LOCAHOME HOTELS</span><h2>Des adresses pour vous accueillir</h2><p>Hôtels, riads et maisons d'hôtes vérifiés.</p></div><label className="hotel-search">{t.destination}<input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t.placeholder}/></label></div>
 {notice&&!selected&&<p className="hotel-notice" role="status">{notice}</p>}
 <div className="hotel-grid">{visible.map(h=>{const types=roomTypes.filter(x=>x.hotel_id===h.id);const individual=rooms.filter(x=>x.hotel_id===h.id);const cover=h.metadata?.main_image_url||h.metadata?.photos?.[0]||types.find(x=>x.photos?.length)?.photos?.[0]||individual.find(x=>x.photos?.length)?.photos?.[0];const price=types.length?Math.min(...types.map(x=>Number(x.price_per_night))):individual.length?Math.min(...individual.map(x=>Number(x.price_per_night))):null;return <article className="hotel-card" key={h.id}><div className="hotel-card-art">{cover&&<img className="hotel-card-cover" src={cover} alt={h.name} loading="lazy" onError={event=>{event.currentTarget.style.display="none";}}/>}<span>LOCAHOME HOTELS</span><b>{h.category?.replaceAll("_"," ")}</b><button className={favoriteHotelIds.includes(String(h.id))?"favorite-button active":"favorite-button"} aria-label="Ajouter ou retirer des favoris" onClick={()=>toggleHotelFavorite(h)}>{favoriteHotelIds.includes(String(h.id))?"♥":"♡"}</button></div><div className="hotel-card-body"><h3>{h.name}</h3><p>⌖ {h.city} · {h.address}</p><p>{h.description||"Un établissement vérifié pour votre prochain séjour."}</p><div className="hotel-card-bottom"><strong>{price===null?"Prix sur demande":fmt(price)+" "+(h.currency||"MAD")} <small>/ nuit</small></strong><button onClick={()=>openHotel(h)}>{t.view}</button></div></div></article>})}</div>
 {!visible.length&&<div className="hotel-empty">{t.empty}</div>}
 {selected&&<div className="hotel-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><section className="hotel-booking-panel" role="dialog" aria-modal="true" aria-labelledby="hotel-title"><button className="modal-close" onClick={()=>setSelected(null)}>×</button><span className="eyebrow">{t.verified}</span><h2 id="hotel-title">{selected.name}</h2><p>{selected.city} · {selected.address}</p><form onSubmit={book} className="hotel-booking-form"><div className="hotel-date-grid"><label>Arrivée<input type="date" min={dateToday()} required value={checkIn} onChange={e=>setCheckIn(e.target.value)}/></label><label>Départ<input type="date" min={checkIn||dateToday()} required value={checkOut} onChange={e=>setCheckOut(e.target.value)}/></label></div><div className="hotel-date-grid"><label>Adultes<input type="number" min="1" max="100" value={adults} onChange={e=>setAdults(e.target.value)}/></label><label>Enfants<input type="number" min="0" max="100" value={children} onChange={e=>setChildren(e.target.value)}/></label></div><label>Nombre de chambres<input type="number" min="1" max="50" value={numRooms} onChange={e=>{setNumRooms(Number(e.target.value));setRoomIds([])}}/></label>{selected.room_management_mode==="room_types"?<label>Type de chambre<select required value={roomTypeId||selectedType?.id||""} onChange={e=>setRoomTypeId(e.target.value)}>{hotelTypes.map(r=><option key={r.id} value={r.id}>{r.name} · {r.capacity} pers. · {fmt(r.price_per_night)} {r.currency||"MAD"}/nuit · {r.total_rooms} chambres</option>)}</select></label>:<fieldset className="hotel-room-picker"><legend>Choisissez vos chambres ({roomIds.length}/{numRooms})</legend>{hotelRooms.map(r=><label key={r.id}><input type="checkbox" checked={roomIds.includes(r.id)} disabled={!roomIds.includes(r.id)&&roomIds.length>=numRooms} onChange={e=>setRoomIds(old=>e.target.checked?[...old,r.id]:old.filter(x=>x!==r.id))}/><span>Chambre disponible · {r.capacity} pers. · {fmt(r.price_per_night)} {r.currency||selected.currency||"MAD"}/nuit</span></label>)}</fieldset>}{selected.booking_mode==="both"&&<label>Mode de réservation<select value={mode} onChange={e=>setMode(e.target.value)}><option value="request_to_book">Demande à confirmer</option><option value="instant">Réservation instantanée</option></select></label>}<div className="hotel-price-total"><span>{nights>0?(nights+" nuit(s) · "+fmt(pricePerNight)+" "+(selected?.currency||"MAD")+"/nuit"):"Sélectionnez vos dates"}</span><strong>{nights>0?fmt(total)+" "+(selected?.currency||"MAD"):"—"}</strong></div>{notice&&<p className="hotel-notice" role="status">{notice}</p>}<button disabled={busy||!nights}>{busy?"Envoi…":mode==="instant"?"Réserver maintenant":"Envoyer une demande"}</button><small>La disponibilité est revérifiée par le serveur. Aucun paiement n'est collecté dans cette étape.</small></form></section></div>}
 </section>;
}
