import { useEffect, useState } from "react";
import { supabase } from "../supabase";

const copy={
 fr:{title:"Vos favoris",error:"Impossible de charger vos favoris.",remove:"Retirer",none:"Vous n'avez pas encore enregistré de favoris.",hotel:"Hôtel",rental:"Location"},
 en:{title:"Your favourites",error:"Unable to load your favourites.",remove:"Remove",none:"You have not saved any favourites yet.",hotel:"Hotel",rental:"Rental"},
 ar:{title:"المفضلة",error:"تعذر تحميل المفضلة.",remove:"إزالة",none:"لم تحفظ أي عناصر في المفضلة بعد.",hotel:"فندق",rental:"سكن"},
 de:{title:"Ihre Favoriten",error:"Favoriten konnten nicht geladen werden.",remove:"Entfernen",none:"Sie haben noch keine Favoriten gespeichert.",hotel:"Hotel",rental:"Unterkunft"},
 es:{title:"Tus favoritos",error:"No se pudieron cargar tus favoritos.",remove:"Quitar",none:"Aún no has guardado favoritos.",hotel:"Hotel",rental:"Alojamiento"},
 it:{title:"I tuoi preferiti",error:"Impossibile caricare i preferiti.",remove:"Rimuovi",none:"Non hai ancora salvato preferiti.",hotel:"Hotel",rental:"Alloggio"}
};
export default function FavoritesCenter({user,language="fr"}){
 const t=copy[language]||copy.fr;
 const [items,setItems]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function load(){
  const {data:refs,error:refError}=await supabase.from("user_favorites").select("id,entity_type,entity_id,created_at").eq("user_id",user.id).order("created_at",{ascending:false});
  if(refError){setError(t.error);return;}
  const propertyIds=(refs||[]).filter(x=>x.entity_type==="property").map(x=>x.entity_id);
  const hotelIds=(refs||[]).filter(x=>x.entity_type==="hotel").map(x=>x.entity_id);
  const [p,h]=await Promise.all([
   propertyIds.length?supabase.from("properties").select("id,title,city,price,currency,image,images").in("id",propertyIds):Promise.resolve({data:[]}),
   hotelIds.length?supabase.from("hotels").select("id,name,city,address,currency,category,verification_status").in("id",hotelIds).eq("verification_status","verified"):Promise.resolve({data:[]})
  ]);
  const properties=(p.data||[]).map(x=>({...x,entity_type:"property"}));
  const hotels=(h.data||[]).map(x=>({...x,entity_type:"hotel"}));
  setItems((refs||[]).map(ref=>{const entity=[...properties,...hotels].find(x=>String(x.id)===ref.entity_id&&x.entity_type===ref.entity_type);return entity?{...entity,favorite_id:ref.id}:null;}).filter(Boolean));
 }
 useEffect(()=>{load()},[user.id]);
 async function remove(id){setBusy(true);const {error:removeError}=await supabase.from("user_favorites").delete().eq("id",id).eq("user_id",user.id);if(removeError)setError(removeError.message);else setItems(old=>old.filter(x=>x.favorite_id!==id));setBusy(false);}
 return <section className="favorites-center"><h3>{t.title}</h3>{error&&<p className="account-error">{error}</p>}{items.length?items.map(x=><article key={x.favorite_id}><div>{x.image||x.images?.[0]?<img src={x.image||x.images?.[0]} alt=""/>:<span className="favorite-placeholder">{x.entity_type==="hotel"?"H":"L"}</span>}<span><strong>{x.title||x.name}</strong><small>{x.city||x.address||"LocaHome"} · {x.entity_type==="hotel"?t.hotel:t.rental}</small></span></div><button disabled={busy} onClick={()=>remove(x.favorite_id)}>{t.remove}</button></article>):<p>{t.none}</p>}</section>;
}
