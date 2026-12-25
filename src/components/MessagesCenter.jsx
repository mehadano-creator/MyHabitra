import { useEffect, useState } from "react";
import { supabase } from "../supabase";

const copy = {
  fr:{conversations:"Conversations",contact:"Contact LocaHome",none:"Aucune conversation pour le moment.",errorConversations:"Impossible de charger les conversations.",errorMessages:"Impossible de charger les messages.",sendError:"Message non envoyé.",conversation:"Conversation",private:"Échange privé LocaHome",placeholder:"Écrire un message…",sending:"Envoi…",send:"Envoyer",choose:"Choisissez une conversation pour commencer."},
  en:{conversations:"Conversations",contact:"LocaHome contact",none:"No conversations yet.",errorConversations:"Unable to load conversations.",errorMessages:"Unable to load messages.",sendError:"Message not sent.",conversation:"Conversation",private:"Private LocaHome conversation",placeholder:"Write a message…",sending:"Sending…",send:"Send",choose:"Choose a conversation to get started."},
  ar:{conversations:"المحادثات",contact:"فريق لوكا هوم",none:"لا توجد محادثات حالياً.",errorConversations:"تعذر تحميل المحادثات.",errorMessages:"تعذر تحميل الرسائل.",sendError:"لم يتم إرسال الرسالة.",conversation:"محادثة",private:"محادثة خاصة عبر لوكا هوم",placeholder:"اكتب رسالة…",sending:"جارٍ الإرسال…",send:"إرسال",choose:"اختر محادثة للبدء."},
  de:{conversations:"Unterhaltungen",contact:"LocaHome-Kontakt",none:"Noch keine Unterhaltungen.",errorConversations:"Unterhaltungen konnten nicht geladen werden.",errorMessages:"Nachrichten konnten nicht geladen werden.",sendError:"Nachricht nicht gesendet.",conversation:"Unterhaltung",private:"Private LocaHome-Unterhaltung",placeholder:"Nachricht schreiben…",sending:"Senden…",send:"Senden",choose:"Wählen Sie eine Unterhaltung aus."},
  es:{conversations:"Conversaciones",contact:"Contacto de LocaHome",none:"Aún no hay conversaciones.",errorConversations:"No se pudieron cargar las conversaciones.",errorMessages:"No se pudieron cargar los mensajes.",sendError:"No se ha enviado el mensaje.",conversation:"Conversación",private:"Conversación privada de LocaHome",placeholder:"Escribe un mensaje…",sending:"Enviando…",send:"Enviar",choose:"Elige una conversación para empezar."},
  it:{conversations:"Conversazioni",contact:"Contatto LocaHome",none:"Nessuna conversazione per ora.",errorConversations:"Impossibile caricare le conversazioni.",errorMessages:"Impossibile caricare i messaggi.",sendError:"Messaggio non inviato.",conversation:"Conversazione",private:"Conversazione privata LocaHome",placeholder:"Scrivi un messaggio…",sending:"Invio…",send:"Invia",choose:"Scegli una conversazione per iniziare."}
};
const locales={fr:"fr-FR",en:"en-US",ar:"ar-MA",de:"de-DE",es:"es-ES",it:"it-IT"};

export default function MessagesCenter({ user, language = "fr" }) {
  const t=copy[language]||copy.fr;
  const locale=locales[language]||"fr-FR";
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
    if(convError){setError(t.errorConversations);return;}
    const map={};(people||[]).filter(p=>p.user_id!==user.id).forEach(p=>{map[p.conversation_id]=p;});
    setProfiles(map);setConversations(rows||[]);
    if(rows?.length)setSelected(rows[0].id);
  })();return()=>{live=false}},[user.id,t.errorConversations]);

  useEffect(()=>{if(!selected)return;let live=true;(async()=>{
    const {data,error:loadError}=await supabase.from("messages").select("id,conversation_id,sender_id,body,created_at,read_at").eq("conversation_id",selected).order("created_at",{ascending:true}).limit(100);
    if(!live)return;
    if(loadError){setError(t.errorMessages);return;}
    setMessages(data||[]);
    const unread=(data||[]).filter(m=>m.sender_id!==user.id&&!m.read_at).map(m=>m.id);
    if(unread.length)await supabase.from("messages").update({read_at:new Date().toISOString()}).in("id",unread);
  })();return()=>{live=false}},[selected,user.id,t.errorMessages]);

  async function send(event){
    event.preventDefault();const body=draft.trim();if(!body||!selected||busy)return;
    setBusy(true);setError("");
    const {data,error:sendError}=await supabase.from("messages").insert({conversation_id:selected,sender_id:user.id,body}).select("id,conversation_id,sender_id,body,created_at,read_at").single();
    if(sendError)setError(sendError.message||t.sendError);
    else{setMessages(old=>[...old,data]);setDraft("");}
    setBusy(false);
  }

  return <div className="messages-center">
    <div className="messages-sidebar"><h3>{t.conversations}</h3>{conversations.length?conversations.map(c=><button key={c.id} className={selected===c.id?"active":""} onClick={()=>setSelected(c.id)}><strong>{profiles[c.id]?.full_name||t.contact}</strong><small>{c.updated_at?new Date(c.updated_at).toLocaleDateString(locale):t.conversation}</small></button>):<p>{t.none}</p>}</div>
    <section className="messages-thread">
      {selected?<><div className="messages-thread-head"><strong>{profiles[selected]?.full_name||t.conversation}</strong><small>{t.private}</small></div><div className="messages-list">{messages.map(m=><div key={m.id} className={m.sender_id===user.id?"message-bubble mine":"message-bubble"}><p>{m.body}</p><time>{new Date(m.created_at).toLocaleString(locale,{dateStyle:"short",timeStyle:"short"})}</time></div>)}</div><form className="message-compose" onSubmit={send}><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength="10000" placeholder={t.placeholder}/><button disabled={busy||!draft.trim()}>{busy?t.sending:t.send}</button></form></>:<div className="messages-empty">{t.choose}</div>}
      {error&&<p className="account-error">{error}</p>}
    </section>
  </div>;
}
