import { useEffect, useState } from "react";
import { supabase } from "../supabase";

export default function MessagesCenter({ user }) {
  const [conversations,setConversations]=useState([]);
  const [profiles,setProfiles]=useState({});
  const [selected,setSelected]=useState("");
  const [messages,setMessages]=useState([]);
  const [draft,setDraft]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");

  useEffect(()=>{let live=true;(async()=>{
    const [{data:rows,error:convError},{data:people}] = await Promise.all([
      supabase.from("conversations").select("id,property_id,participant_one_id,participant_two_id,updated_at").order("updated_at",{ascending:false}).limit(50),
      supabase.rpc("get_my_conversation_participant_profiles")
    ]);
    if(!live)return;
    if(convError){setError("Impossible de charger les conversations.");return;}
    const map={};(people||[]).filter(p=>p.user_id!==user.id).forEach(p=>{map[p.conversation_id]=p;});
    setProfiles(map);setConversations(rows||[]);
    if(rows?.length)setSelected(rows[0].id);
  })();return()=>{live=false}},[user.id]);

  useEffect(()=>{if(!selected)return;let live=true;(async()=>{
    const {data,error:loadError}=await supabase.from("messages").select("id,conversation_id,sender_id,body,created_at,read_at").eq("conversation_id",selected).order("created_at",{ascending:true}).limit(100);
    if(!live)return;
    if(loadError){setError("Impossible de charger les messages.");return;}
    setMessages(data||[]);
    const unread=(data||[]).filter(m=>m.sender_id!==user.id&&!m.read_at).map(m=>m.id);
    if(unread.length)await supabase.from("messages").update({read_at:new Date().toISOString()}).in("id",unread);
  })();return()=>{live=false}},[selected,user.id]);

  async function send(event){
    event.preventDefault();const body=draft.trim();if(!body||!selected||busy)return;
    setBusy(true);setError("");
    const {data,error:sendError}=await supabase.from("messages").insert({conversation_id:selected,sender_id:user.id,body}).select("id,conversation_id,sender_id,body,created_at,read_at").single();
    if(sendError)setError(sendError.message||"Message non envoyé.");
    else{setMessages(old=>[...old,data]);setDraft("");}
    setBusy(false);
  }

  return <div className="messages-center">
    <div className="messages-sidebar"><h3>Conversations</h3>{conversations.length?conversations.map(c=><button key={c.id} className={selected===c.id?"active":""} onClick={()=>setSelected(c.id)}><strong>{profiles[c.id]?.full_name||"Contact LocaHome"}</strong><small>{c.updated_at?new Date(c.updated_at).toLocaleDateString("fr-FR"):"Conversation"}</small></button>):<p>Aucune conversation pour le moment.</p>}</div>
    <section className="messages-thread">
      {selected?<><div className="messages-thread-head"><strong>{profiles[selected]?.full_name||"Votre conversation"}</strong><small>Échange privé LocaHome</small></div><div className="messages-list">{messages.map(m=><div key={m.id} className={m.sender_id===user.id?"message-bubble mine":"message-bubble"}><p>{m.body}</p><time>{new Date(m.created_at).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})}</time></div>)}</div><form className="message-compose" onSubmit={send}><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength="10000" placeholder="Écrire un message…" /><button disabled={busy||!draft.trim()}>{busy?"Envoi…":"Envoyer"}</button></form></>:<div className="messages-empty">Choisissez une conversation pour commencer.</div>}
      {error&&<p className="account-error">{error}</p>}
    </section>
  </div>;
}
