import { useEffect, useState } from "react";
import { supabase } from "../supabase";

const bounds={west:-17.5,east:-0.5,south:20.5,north:36.5};
function price(value,currency){return new Intl.NumberFormat("fr-FR",{maximumFractionDigits:0}).format(Number(value||0))+" "+(currency||"MAD");}
export default function PropertyMap({properties,onSelect}){
 const [points,setPoints]=useState([]),[error,setError]=useState("");
 useEffect(()=>{let live=true;(async()=>{
  if(!supabase||!properties.length){setPoints([]);return;}
  const ids=properties.map(x=>Number(x.id)).filter(Number.isSafeInteger);
  if(!ids.length){setPoints([]);return;}
  const {data,error:mapError}=await supabase.rpc("get_public_property_map_points",{p_property_ids:ids});
  if(!live)return;
  if(mapError){setError("La carte des emplacements vérifiés est indisponible.");return;}
  const byId=new Map(properties.map(p=>[String(p.id),p]));
  setPoints((data||[]).map(point=>({...point,property:byId.get(String(point.property_id))})).filter(p=>p.property));
 })();return()=>{live=false}},[properties]);
 return <section className="property-map-section"><div className="section-top"><div><span className="eyebrow">EXPLOREZ LA CARTE</span><h2>Les locations, en un coup d’œil</h2><p>Les marqueurs affichent uniquement les emplacements validés, avec une précision réduite pour protéger la vie privée.</p></div><span className="map-count">{points.length} emplacements vérifiés</span></div><div className="property-map"><iframe title="Carte des locations LocaHome au Maroc" src="https://www.openstreetmap.org/export/embed.html?bbox=-17.5%2C20.5%2C-0.5%2C36.5&layer=mapnik" loading="lazy" referrerPolicy="no-referrer" /><div className="map-markers">{points.map(point=>{const x=(point.longitude-bounds.west)/(bounds.east-bounds.west)*100;const y=(bounds.north-point.latitude)/(bounds.north-bounds.south)*100;return <button key={point.property_id} className="map-price-marker" style={{left:x+"%",top:y+"%"}} onClick={()=>onSelect(point.property)}>{price(point.property.price,point.property.currency)}</button>})}</div>{!points.length&&<div className="map-empty-note">Les logements avec emplacement vérifié apparaîtront ici.</div>}</div>{error&&<p className="map-error">{error}</p>}</section>;
}
