import { useEffect, useState } from "react";
import { supabase } from "../supabase";

const labels={booking_request:"Nouvelle demande de réservation",booking_accepted:"Votre réservation a été acceptée",booking_rejected:"Votre réservation a été refusée",booking_cancelled:"Une réservation a été annulée",booking_completed:"Votre séjour est terminé"};
export default function NotificationCenter({user}){
 const [items,setItems]=useState([]),[error,setError]=useState("");
 useEffect(()=>{let live=true;(async()=>{const {data,error:loadError}=await supabase.from("notifications").select("id,notification_type,created_at,read_at,booking_id,conversation_id,message_id").eq("recipient_id",user.id).order("created_at",{ascending:false}).limit(50);if(!live)return;if(loadError)setError("Impossible de charger les notifications.");else setItems(data||[]);})();return()=>{live=false}},[user.id]);
 async function markRead(id){const {error:saveError}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("id",id).is("read_at",null);if(saveError){setError("Impossible de marquer la notification comme lue.");return;}setItems(old=>old.map(x=>x.id===id?{...x,read_at:new Date().toISOString()}:x));}
 return <section className="notification-center"><div className="account-toolbar"><strong>Vos notifications</strong><span>{items.filter(x=>!x.read_at).length} non lues</span></div>{error&&<p className="account-error">{error}</p>}{items.length?items.map(n=><article key={n.id} className={n.read_at?"notification-item":"notification-item unread"}><div><strong>{labels[n.notification_type]|| (n.message_id?"Nouveau message":"Mise à jour LocaHome")}</strong><small>{new Date(n.created_at).toLocaleString("fr-FR",{dateStyle:"medium",timeStyle:"short"})}</small></div>{!n.read_at&&<button onClick={()=>markRead(n.id)}>Marquer comme lu</button>}</article>):<p>Aucune notification pour le moment.</p>}</section>;
}
