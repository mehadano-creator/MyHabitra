import { useCallback, useEffect, useState } from "react";
import { supabase } from "../supabase";
import "./TrustCenter.css";

const words = {
  fr: {title:"Confiance et sécurité",intro:"Vérifiez votre identité et suivez vos demandes.",identity:"Identité",host:"Statut hôte",property:"Logement",documents:"Documents justificatifs",files:"PDF, JPG, PNG ou WebP · 20 Mo maximum · 1 à 5 fichiers (2 minimum pour un hôte).",propertyId:"Identifiant du logement",submit:"Envoyer la demande",sending:"Envoi…",success:"Demande envoyée.",private:"Les documents restent privés et accessibles uniquement aux administrateurs autorisés.",pending:"En attente",approved:"Approuvé",rejected:"Refusé",none:"Aucune demande",reports:"Mes signalements",noReports:"Aucun signalement.",admin:"Modération LocaHome",adminHint:"Espace réservé aux administrateurs.",refresh:"Actualiser",verifications:"Vérifications",reportsTab:"Signalements",users:"Comptes",properties:"Annonces",hotels:"Hôtels",approve:"Approuver",reject:"Refuser",openDoc:"Ouvrir le document privé",review:"En cours d’examen",resolve:"Résoudre",dismiss:"Classer",suspend:"Suspendre",restore:"Réactiver",hide:"Masquer",publish:"Publier",remove:"Retirer",empty:"Aucun élément.",note:"Note de modération (facultative)",reason:"Motif de suspension",confirm:"Suspendre ce compte ?",error:"Erreur : ",loading:"Chargement…"},
  en: {title:"Trust and safety",intro:"Verify your identity and track your requests.",identity:"Identity",host:"Host status",property:"Rental",documents:"Supporting documents",files:"PDF, JPG, PNG or WebP · 20 MB max · 1–5 files (at least 2 for host applications).",propertyId:"Rental ID",submit:"Submit request",sending:"Submitting…",success:"Request submitted.",private:"Documents stay private and are accessible only to authorised administrators.",pending:"Pending",approved:"Approved",rejected:"Rejected",none:"No requests",reports:"My reports",noReports:"No reports submitted.",admin:"LocaHome moderation",adminHint:"Restricted to authorised administrators.",refresh:"Refresh",verifications:"Verifications",reportsTab:"Reports",users:"Accounts",properties:"Listings",hotels:"Hotels",approve:"Approve",reject:"Reject",openDoc:"Open private document",review:"Mark reviewing",resolve:"Resolve",dismiss:"Dismiss",suspend:"Suspend",restore:"Reactivate",hide:"Hide",publish:"Publish",remove:"Remove",empty:"Nothing to review.",note:"Moderation note (optional)",reason:"Suspension reason",confirm:"Suspend this account?",error:"Error: ",loading:"Loading…"},
  ar: {title:"الثقة والأمان",intro:"وثّق هويتك وتابع طلباتك.",identity:"الهوية",host:"صفة المضيف",property:"السكن",documents:"الوثائق المطلوبة",files:"PDF أو JPG أو PNG أو WebP · 20 ميغابايت كحد أقصى · من ملف إلى 5 (ملفان للمضيف).",propertyId:"رقم السكن",submit:"إرسال الطلب",sending:"جارٍ الإرسال…",success:"تم إرسال الطلب.",private:"تبقى الوثائق خاصة ولا يطلع عليها إلا المسؤولون المخوّلون.",pending:"قيد المراجعة",approved:"مقبول",rejected:"مرفوض",none:"لا توجد طلبات",reports:"بلاغاتي",noReports:"لا توجد بلاغات.",admin:"إدارة الثقة في LocaHome",adminHint:"قسم مخصص للمسؤولين المخوّلين.",refresh:"تحديث",verifications:"التوثيق",reportsTab:"البلاغات",users:"الحسابات",properties:"الإعلانات",hotels:"الفنادق",approve:"قبول",reject:"رفض",openDoc:"فتح الوثيقة الخاصة",review:"قيد المراجعة",resolve:"حلّ",dismiss:"إغلاق",suspend:"تعليق",restore:"إعادة التفعيل",hide:"إخفاء",publish:"نشر",remove:"إزالة",empty:"لا توجد عناصر.",note:"ملاحظة إدارية (اختيارية)",reason:"سبب التعليق",confirm:"هل تريد تعليق هذا الحساب؟",error:"خطأ: ",loading:"جارٍ التحميل…"}
,

 de:{title:"Vertrauen und Sicherheit",intro:"Bestätigen Sie Ihre Identität und verfolgen Sie Ihre Anfragen.",identity:"Identität",host:"Gastgeberstatus",property:"Unterkunft",documents:"Nachweisdokumente",files:"PDF, JPG, PNG oder WebP · maximal 20 MB · 1–5 Dateien (mindestens 2 für Gastgeber).",propertyId:"Unterkunfts-ID",submit:"Anfrage senden",sending:"Wird gesendet…",success:"Anfrage gesendet.",private:"Dokumente bleiben privat und sind nur für autorisierte Administratoren zugänglich.",pending:"Ausstehend",approved:"Genehmigt",rejected:"Abgelehnt",none:"Keine Anfragen",reports:"Meine Meldungen",noReports:"Keine Meldungen.",admin:"LocaHome Moderation",adminHint:"Nur für autorisierte Administratoren.",refresh:"Aktualisieren",verifications:"Prüfungen",reportsTab:"Meldungen",users:"Konten",properties:"Angebote",approve:"Genehmigen",reject:"Ablehnen",openDoc:"Privates Dokument öffnen",review:"In Prüfung",resolve:"Lösen",dismiss:"Schließen",suspend:"Sperren",restore:"Reaktivieren",hide:"Ausblenden",publish:"Veröffentlichen",remove:"Entfernen",empty:"Keine Einträge.",note:"Moderationsnotiz (optional)",reason:"Grund der Sperrung",confirm:"Dieses Konto sperren?",error:"Fehler: ",loading:"Wird geladen…"},
 es:{title:"Confianza y seguridad",intro:"Verifica tu identidad y sigue tus solicitudes.",identity:"Identidad",host:"Estado de anfitrión",property:"Alojamiento",documents:"Documentos justificativos",files:"PDF, JPG, PNG o WebP · máximo 20 MB · 1–5 archivos (al menos 2 para anfitriones).",propertyId:"ID del alojamiento",submit:"Enviar solicitud",sending:"Enviando…",success:"Solicitud enviada.",private:"Los documentos son privados y solo accesibles para administradores autorizados.",pending:"Pendiente",approved:"Aprobado",rejected:"Rechazado",none:"Sin solicitudes",reports:"Mis denuncias",noReports:"No has enviado denuncias.",admin:"Moderación de LocaHome",adminHint:"Solo para administradores autorizados.",refresh:"Actualizar",verifications:"Verificaciones",reportsTab:"Denuncias",users:"Cuentas",properties:"Anuncios",approve:"Aprobar",reject:"Rechazar",openDoc:"Abrir documento privado",review:"En revisión",resolve:"Resolver",dismiss:"Descartar",suspend:"Suspender",restore:"Reactivar",hide:"Ocultar",publish:"Publicar",remove:"Retirar",empty:"No hay elementos.",note:"Nota de moderación (opcional)",reason:"Motivo de suspensión",confirm:"¿Suspender esta cuenta?",error:"Error: ",loading:"Cargando…"},
 it:{title:"Fiducia e sicurezza",intro:"Verifica la tua identità e segui le richieste.",identity:"Identità",host:"Stato host",property:"Alloggio",documents:"Documenti di supporto",files:"PDF, JPG, PNG o WebP · massimo 20 MB · 1–5 file (almeno 2 per gli host).",propertyId:"ID alloggio",submit:"Invia richiesta",sending:"Invio…",success:"Richiesta inviata.",private:"I documenti restano privati e accessibili solo agli amministratori autorizzati.",pending:"In attesa",approved:"Approvato",rejected:"Rifiutato",none:"Nessuna richiesta",reports:"Le mie segnalazioni",noReports:"Nessuna segnalazione.",admin:"Moderazione LocaHome",adminHint:"Solo per amministratori autorizzati.",refresh:"Aggiorna",verifications:"Verifiche",reportsTab:"Segnalazioni",users:"Account",properties:"Annunci",approve:"Approva",reject:"Rifiuta",openDoc:"Apri documento privato",review:"In revisione",resolve:"Risolvi",dismiss:"Archivia",suspend:"Sospendi",restore:"Riattiva",hide:"Nascondi",publish:"Pubblica",remove:"Rimuovi",empty:"Nessun elemento.",note:"Nota di moderazione (facoltativa)",reason:"Motivo della sospensione",confirm:"Sospendere questo account?",error:"Errore: ",loading:"Caricamento…"}

};
const types=["application/pdf","image/jpeg","image/png","image/webp"];
export default function TrustCenter({user,language="fr"}) {
 const t=words[language]||words.fr;
 const [profile,setProfile]=useState({});
 const [requests,setRequests]=useState([]);
 const [myReports,setMyReports]=useState([]);
 const [admin,setAdmin]=useState(false);
 const [data,setData]=useState({verifications:[],reports:[],users:[],properties:[],hotels:[]});
 const [kind,setKind]=useState("identity"),[propertyId,setPropertyId]=useState(""),[files,setFiles]=useState([]);
 const [tab,setTab]=useState("verifications"),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const load=useCallback(async()=>{
  if(!user?.id||!supabase)return;
  setLoading(true);setError("");
  try{
   const [v,p,a,r]=await Promise.all([
    supabase.rpc("get_my_verification_requests"),
    supabase.from("profiles").select("identity_verified_at,verified_at,roles").eq("id",user.id).maybeSingle(),
    supabase.rpc("is_platform_admin"),
    supabase.rpc("get_my_marketplace_reports")
   ]);
   for(const x of [v,p,a,r])if(x.error)throw x.error;
   setRequests(v.data||[]);setProfile(p.data||{});setAdmin(Boolean(a.data));setMyReports(r.data||[]);
   if(a.data){
    const [verifications,reports,users,properties,hotels]=await Promise.all(["admin_list_verification_requests","admin_list_reports","admin_list_users","admin_list_properties","admin_list_hotels"].map(async rpc=>{const x=await supabase.rpc(rpc);if(x.error)throw x.error;return x.data||[];}));
    setData({verifications,reports,users,properties,hotels});
   }else setData({verifications:[],reports:[],users:[],properties:[],hotels:[]});
  }catch(e){setError(t.error+(e?.message||""))}finally{setLoading(false)}
 },[user?.id,t.error]);
 useEffect(()=>{load()},[load]);
 useEffect(()=>{if(profile.identity_verified_at&&!profile.verified_at&&!profile.roles?.includes("owner"))setKind("host")},[profile.identity_verified_at,profile.verified_at,profile.roles]);
 const identity=Boolean(profile.identity_verified_at),host=Boolean(profile.verified_at&&profile.roles?.includes("owner"));
 const pendingHost=requests.some(x=>x.verification_type==="host"&&x.status==="pending");
 async function submit(e){
  e.preventDefault();setBusy(true);setError("");setNotice("");const uploaded=[];
  try{
   if(files.length<(kind==="host"?2:1)||files.length>5||files.some(f=>!types.includes(f.type)||!f.size||f.size>20*1024*1024))throw new Error(t.files);
   if(kind==="host"&&!identity)throw new Error(t.identity);
   if(kind==="property"&&!propertyId.trim())throw new Error(t.propertyId);
   if(kind==="host"){
    const [priv,prof]=await Promise.all([supabase.from("profile_private_details").select("age,national_id_number").eq("user_id",user.id).maybeSingle(),supabase.from("profiles").select("full_name,phone,city").eq("id",user.id).maybeSingle()]);
    if(priv.error)throw priv.error;if(prof.error)throw prof.error;
    if(!prof.data?.full_name?.trim()||!prof.data?.phone?.trim()||!prof.data?.city?.trim()||!priv.data?.national_id_number?.trim()||Number(priv.data?.age)<18)throw new Error("Complete your profile and identity details first.");
   }
   for(const f of files){const path=user.id+"/verification/"+crypto.randomUUID()+"-"+f.name.replace(/[^a-zA-Z0-9._-]/g,"_");const x=await supabase.storage.from("locahome-verification").upload(path,f,{contentType:f.type,upsert:false});if(x.error)throw x.error;uploaded.push(path)}
   const result=await supabase.rpc("submit_verification_request",{p_verification_type:kind,p_property_id:kind==="property"?propertyId.trim():null,p_document_paths:uploaded});if(result.error)throw result.error;
   setFiles([]);setPropertyId("");setNotice(t.success);await load();
  }catch(e){if(uploaded.length)await supabase.storage.from("locahome-verification").remove(uploaded);setError(t.error+(e?.message||""))}finally{setBusy(false)}
 }
 async function action(rpc,args){setBusy(true);setError("");try{const x=await supabase.rpc(rpc,args);if(x.error)throw x.error;await load()}catch(e){setError(t.error+(e?.message||""))}finally{setBusy(false)}}
 async function openDoc(path){try{const x=await supabase.storage.from("locahome-verification").createSignedUrl(path,60);if(x.error)throw x.error;window.open(x.data.signedUrl,"_blank","noopener,noreferrer")}catch(e){setError(t.error+(e?.message||""))}}
 const note=()=>window.prompt(t.note,"");
 return <section className="trust-center">
  <header className="trust-center-heading"><div><h3>{t.title}</h3><p>{t.intro}</p></div><button onClick={load} disabled={loading||busy}>{t.refresh}</button></header>
  {error&&<p className="trust-message error" role="alert">{error}</p>}{notice&&<p className="trust-message success" role="status">{notice}</p>}
  <div className="trust-grid">
   <article className="trust-card"><h4>{t.identity}</h4><p>{t.private}</p>
    <p>{t.identity}: <b>{identity?t.approved:(requests.find(x=>x.verification_type==="identity")?.status==="rejected"?t.rejected:requests.some(x=>x.verification_type==="identity")?t.pending:t.none)}</b></p>
    <p>{t.host}: <b>{host?t.approved:pendingHost?t.pending:t.none}</b></p>
    <form className="trust-form" onSubmit={submit}>{kind==="host"&&<p className="trust-document-guidance">Demande pour devenir Hôte : joignez votre pièce d’identité et un justificatif de propriété ou une autorisation écrite du propriétaire. Votre identité doit être vérifiée avant l’envoi.</p>}
     <label>{t.title}<select value={kind} onChange={e=>setKind(e.target.value)}><option value="identity">{t.identity}</option>{identity&&!host&&!pendingHost&&<option value="host">{t.host}</option>}{host&&<option value="property">{t.property}</option>}</select></label>
     {kind==="property"&&<label>{t.propertyId}<input value={propertyId} onChange={e=>setPropertyId(e.target.value)} required/></label>}
     <label>{t.documents}<input type="file" multiple required accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={e=>setFiles(Array.from(e.target.files||[]))}/></label>
     <small>{t.files}</small><button disabled={busy||loading}>{busy?t.sending:t.submit}</button>
    </form>
    {requests.length>0&&<ul className="trust-list">{requests.map(x=><li key={x.id}>{x.verification_type} · {x.status}</li>)}</ul>}
   </article>
   <article className="trust-card"><h4>{t.reports}</h4>{myReports.length?myReports.map(x=><p key={x.id}>{x.target_type} · {x.reason} · {x.status}</p>):<p>{t.noReports}</p>}</article>
  </div>
  {admin&&<section className="trust-admin"><header><div><h3>{t.admin}</h3><p>{t.adminHint}</p></div></header>
   <nav className="trust-admin-tabs">{["verifications","reports","users","properties","hotels"].map(x=><button key={x} className={tab===x?"active":""} onClick={()=>setTab(x)}>{t[x==="reports"?"reportsTab":x]}</button>)}</nav>
   {loading?<p>{t.loading}</p>:tab==="verifications"?<div className="trust-admin-list">{data.verifications.map(x=><article key={x.id}><div><b>{x.verification_type} · {x.user_email}</b><small>{x.status}</small>{(x.document_paths||[]).map(p=><button key={p} onClick={()=>openDoc(p)}>{t.openDoc}</button>)}</div>{x.status==="pending"&&<div><button disabled={busy} onClick={()=>{const n=note();if(n!==null)action("admin_review_verification_request",{p_request_id:x.id,p_status:"approved",p_review_note:n})}}>{t.approve}</button><button disabled={busy} onClick={()=>{const n=note();if(n!==null)action("admin_review_verification_request",{p_request_id:x.id,p_status:"rejected",p_review_note:n})}}>{t.reject}</button></div>}</article>)}</div>
   :tab==="reports"?<div className="trust-admin-list">{data.reports.map(x=><article key={x.id}><div><b>{x.target_type} · {x.reason}</b><small>{x.reporter_email} · {x.status}</small><p>{x.description}</p></div>{["open","reviewing"].includes(x.status)&&<div><button disabled={busy} onClick={()=>action("admin_update_marketplace_report",{p_report_id:x.id,p_status:"reviewing",p_review_note:""})}>{t.review}</button><button disabled={busy} onClick={()=>{const n=note();if(n!==null)action("admin_update_marketplace_report",{p_report_id:x.id,p_status:"resolved",p_review_note:n})}}>{t.resolve}</button><button disabled={busy} onClick={()=>{const n=note();if(n!==null)action("admin_update_marketplace_report",{p_report_id:x.id,p_status:"dismissed",p_review_note:n})}}>{t.dismiss}</button></div>}</article>)}</div>
   :tab==="users"?<div className="trust-admin-list">{data.users.map(x=><article key={x.user_id}><div><b>{x.full_name||x.email}</b><small>{x.email} · {x.suspended_at?"Suspended":"Active"}</small></div>{x.suspended_at?<button disabled={busy} onClick={()=>action("admin_set_user_suspension",{p_user_id:x.user_id,p_suspended:false,p_reason:null})}>{t.restore}</button>:<button disabled={busy||x.user_id===user.id} onClick={()=>{if(!window.confirm(t.confirm))return;const n=window.prompt(t.reason,"");if(n?.trim())action("admin_set_user_suspension",{p_user_id:x.user_id,p_suspended:true,p_reason:n.trim()})}}>{t.suspend}</button>}</article>)}</div>
   :tab==="hotels"?<div className="trust-admin-list">{data.hotels.map(x=><article key={x.hotel_id}><div><b>{x.name||x.hotel_id}</b><small>{[x.city,x.country,x.category].filter(Boolean).join(" · ")} · {x.verification_status} · {x.booking_mode||"—"}</small></div><div>{x.verification_status!=="verified"&&<button disabled={busy} onClick={()=>{const n=note();if(n!==null)action("admin_review_hotel",{p_hotel_id:x.hotel_id,p_status:"verified",p_review_note:n})}}>{t.approve}</button>}{x.verification_status!=="rejected"&&<button disabled={busy} onClick={()=>{const n=note();if(n!==null)action("admin_review_hotel",{p_hotel_id:x.hotel_id,p_status:"rejected",p_review_note:n})}}>{t.reject}</button>}{x.verification_status!=="suspended"&&<button disabled={busy} onClick={()=>{const n=note();if(n!==null)action("admin_review_hotel",{p_hotel_id:x.hotel_id,p_status:"suspended",p_review_note:n})}}>{t.suspend}</button>}</div></article>)}</div>
   :<div className="trust-admin-list">{data.properties.map(x=><article key={x.property_id}><div><b>{x.title||x.property_id}</b><small>{x.city} · {x.owner_name||x.owner_id} · {x.moderation_status}</small></div><div>{x.moderation_status!=="published"&&<button disabled={busy} onClick={()=>action("admin_set_property_moderation",{p_property_id:x.property_id,p_status:"published"})}>{t.publish}</button>}{x.moderation_status!=="hidden"&&<button disabled={busy} onClick={()=>action("admin_set_property_moderation",{p_property_id:x.property_id,p_status:"hidden"})}>{t.hide}</button>}{x.moderation_status!=="removed"&&<button disabled={busy} onClick={()=>action("admin_set_property_moderation",{p_property_id:x.property_id,p_status:"removed"})}>{t.remove}</button>}</div></article>)}</div>}
   {!loading&&data[tab]?.length===0&&<p>{t.empty}</p>}
  </section>}
 </section>
}
