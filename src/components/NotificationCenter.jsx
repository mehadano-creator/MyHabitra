import { useEffect, useState } from "react";
import { supabase } from "../supabase";

const labels={booking_request:"Nouvelle demande de réservation",booking_accepted:"Votre réservation a été acceptée",booking_rejected:"Votre réservation a été refusée",booking_cancelled:"Une réservation a été annulée",booking_completed:"Votre séjour est terminé",hotel_booking_request:"Nouvelle demande de réservation hôtelière",hotel_booking_accepted:"Votre réservation hôtelière est acceptée",hotel_booking_rejected:"Votre réservation hôtelière a été refusée",hotel_booking_cancelled:"Une réservation hôtelière a été annulée"};
export default function NotificationCenter({user}){
 const [items,setItems]=useState([]),[error,setError]=useState(""),[preferences,setPreferences]=useState({in_app_messages:true,in_app_bookings:true}),[saving,setSaving]=useState(false);
 useEffect(()=>{let live=true;(async()=>{
  const [{data,error:loadError},{data:prefs}]=await Promise.all([
   supabase.from("notifications").select("id,notification_type,created_at,read_at,booking_id,hotel_booking_id,conversation_id,message_id").eq("recipient_id",user.id).order("created_at",{ascending:false}).limit(50),
   supabase.from("user_notification_preferences").select("in_app_messages,in_app_bookings").eq("user_id",user.id).maybeSingle()
  ]);
  if(!live)return;if(loadError)setError("Impossible de charger les notifications.");else setItems(data||[]);
  if(prefs)setPreferences({in_app_messages:prefs.in_app_messages,in_app_bookings:prefs.in_app_bookings});
 })();return()=>{live=false}},[user.id]);
 async function markRead(id){const {error:saveError}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("id",id).is("read_at",null);if(saveError){setError("Impossible de marquer la notification comme lue.");return;}setItems(old=>old.map(x=>x.id===id?{...x,read_at:new Date().toISOString()}:x));}
 async function savePreferences(next){setSaving(true);setError("");const {error:saveError}=await supabase.from("user_notification_preferences").upsert({user_id:user.id,...next},{onConflict:"user_id"});if(saveError)setError(saveError.message);else setPreferences(next);setSaving(false);}
 return <section className="notification-center"><div className="notification-preferences"><strong>Préférences</strong><label><input type="checkbox" checked={preferences.in_app_messages} disabled={saving} onChange={e=>savePreferences({...preferences,in_app_messages:e.target.checked})}/> Notifications de messages</label><label><input type="checkbox" checked={preferences.in_app_bookings} disabled={saving} onChange={e=>savePreferences({...preferences,in_app_bookings: e.target.checked})}/> Notifications de réservations</label></div><div className="account-toolbar"><strong>Vos notifications</strong><span>{items.filter(x=>!x.read_at).length} non lues</span></div>{error&&<p className="account-error">{error}</p>}{items.length?items.map(n=><article key={n.id} className={n.read_at?"notification-item":"notification-item unread"}><div><strong>{labels[n.notification_type]|| (n.message_id?"Nouveau message":"Mise à jour LocaHome")}</strong><small>{new Date(n.created_at).toLocaleString("fr-FR",{dateStyle:"medium",timeStyle:"short"})}</small></div>{!n.read_at&&<button onClick={()=>markRead(n.id)}>Marquer comme lu</button>}</article>):<p>Aucune notification pour le moment.</p>}</section>;
}
