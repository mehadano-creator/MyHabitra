import { useEffect, useState } from "react";
import { supabase } from "../supabase";

export default function FavoritesCenter({user}){
 const [items,setItems]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function load(){
  const {data:refs,error:refError}=await supabase.from("user_favorites").select("id,entity_type,entity_id,created_at").eq("user_id",user.id).order("created_at",{ascending:false});
  if(refError){setError("Impossible de charger vos favoris.");return;}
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
 return <section className="favorites-center"><h3>Vos favoris</h3>{error&&<p className="account-error">{error}</p>}{items.length?items.map(x=><article key={x.favorite_id}><div>{x.image||x.images?.[0]?<img src={x.image||x.images?.[0]} alt=""/>:<span className="favorite-placeholder">{x.entity_type==="hotel"?"H":"L"}</span>}<span><strong>{x.title||x.name}</strong><small>{x.city||x.address||"LocaHome"} · {x.entity_type==="hotel"?"Hôtel":"Location"}</small></span></div><button disabled={busy} onClick={()=>remove(x.favorite_id)}>Retirer</button></article>):<p>Vous n'avez pas encore enregistré de favoris.</p>}</section>;
}
