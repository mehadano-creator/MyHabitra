import { useEffect, useState } from "react";
import "./AccountDashboard.css";
import { supabase } from "../supabase";
import MessagesCenter from "./MessagesCenter.jsx";
import NotificationCenter from "./NotificationCenter.jsx";
import HotelOwnerDashboard from "../HotelOwnerDashboard.jsx";
import FavoritesCenter from "./FavoritesCenter.jsx";
import TrustCenter from "./TrustCenter.jsx";
import { COUNTRY_MARKETS, getCurrencyForCountry } from "../marketConfig.js";
import HostSettings from "../HostSettings.jsx";
import PropertyAvailabilityManager from "../PropertyAvailabilityManager.jsx";
import PropertyReviewCenter from "../PropertyReviewCenter.jsx";
import HostAnalytics from "./HostAnalytics.jsx";
import TripsMarketplace from "./TripsMarketplace.jsx";
import MoroccoMapPicker from "../MoroccoMapPicker.jsx";
import { getMoroccanNeighborhoods, getMoroccanCityNames } from "../moroccoNeighborhoods.js";

export default function AccountDashboard({ user, onClose, onSignOut, language = "fr" }) {
  const copy = {
    fr: { space:"Mon espace", greeting:"Bonjour", overview:"Vue d'ensemble", listings:"Mes annonces", bookings:"Réservations", messages:"Messages", notifications:"Notifications", profile:"Mon profil", hotels:"Mes hôtels", favorites:"Favoris", trust:"Confiance et sécurité", profileTitle:"Votre profil", save:"Enregistrer le profil", saving:"Enregistrement…", fullName:"Nom complet", email:"E-mail", phone:"Téléphone", city:"Ville", country:"Pays", occupation:"Profession", languages:"Langues parlées", about:"À propos de vous", newListing:"Nouvelle annonce", create:"Créer une annonce", host:"Votre espace hôte", clientSpace:"Espace client", hostSpace:"Espace hôte", help:"Aide et assistance", helpTitle:"Comment pouvons-nous vous aider ?", helpText:"Notre équipe est disponible pour vous accompagner dans votre expérience LocaHome.", contactEmail:"Contacter par e-mail", contactWhatsApp:"Contacter sur WhatsApp", clientWelcome:"Votre espace voyageur" },
    en: { space:"My account", greeting:"Hello", overview:"Overview", listings:"My listings", bookings:"Bookings", messages:"Messages", notifications:"Notifications", profile:"My profile", hotels:"My hotels", favorites:"Favourites", trust:"Trust and safety", profileTitle:"Your profile", save:"Save profile", saving:"Saving…", fullName:"Full name", email:"Email", phone:"Phone", city:"City", country:"Country", occupation:"Occupation", languages:"Languages", about:"About you", newListing:"New listing", create:"Create listing", host:"Your host space", clientSpace:"My account", hostSpace:"Host space", help:"Help & support", helpTitle:"How can we help?", helpText:"Our team is here to support your LocaHome experience.", contactEmail:"Contact by email", contactWhatsApp:"Contact on WhatsApp", clientWelcome:"Your guest space" },
    ar: { space:"حسابي", greeting:"مرحباً", overview:"نظرة عامة", listings:"إعلاناتي", bookings:"الحجوزات", messages:"الرسائل", notifications:"الإشعارات", profile:"ملفي الشخصي", hotels:"فنادقي", favorites:"المفضلة", trust:"الثقة والأمان", profileTitle:"ملفك الشخصي", save:"حفظ الملف", saving:"جارٍ الحفظ…", fullName:"الاسم الكامل", email:"البريد الإلكتروني", phone:"الهاتف", city:"المدينة", country:"البلد", occupation:"المهنة", languages:"اللغات", about:"نبذة عنك", newListing:"إعلان جديد", create:"إنشاء إعلان", host:"مساحة المضيف", clientSpace:"حسابي", hostSpace:"فضاء المضيف", help:"المساعدة والدعم", helpTitle:"كيف يمكننا مساعدتك؟", helpText:"فريقنا هنا لمساعدتك في تجربتك على LocaHome.", contactEmail:"التواصل عبر البريد", contactWhatsApp:"التواصل عبر واتساب", clientWelcome:"مساحتك كزبون" },

    de: { space:"Mein Konto", greeting:"Hallo", overview:"Übersicht", listings:"Meine Angebote", bookings:"Buchungen", messages:"Nachrichten", notifications:"Benachrichtigungen", profile:"Mein Profil", hotels:"Meine Hotels", favorites:"Favoriten", trust:"Vertrauen und Sicherheit", profileTitle:"Ihr Profil", save:"Profil speichern", saving:"Speichern…", fullName:"Vollständiger Name", email:"E-Mail", phone:"Telefon", city:"Stadt", country:"Land", occupation:"Beruf", languages:"Sprachen", about:"Über Sie", newListing:"Neues Angebot", create:"Angebot erstellen", host:"Ihr LocaHome-Bereich" },
    es: { space:"Mi cuenta", greeting:"Hola", overview:"Resumen", listings:"Mis anuncios", bookings:"Reservas", messages:"Mensajes", notifications:"Notificaciones", profile:"Mi perfil", hotels:"Mis hoteles", favorites:"Favoritos", trust:"Confianza y seguridad", profileTitle:"Tu perfil", save:"Guardar perfil", saving:"Guardando…", fullName:"Nombre completo", email:"Correo electrónico", phone:"Teléfono", city:"Ciudad", country:"País", occupation:"Profesión", languages:"Idiomas", about:"Sobre ti", newListing:"Nuevo anuncio", create:"Crear anuncio", host:"Tu espacio LocaHome" },
    it: { space:"Il mio account", greeting:"Ciao", overview:"Panoramica", listings:"I miei annunci", bookings:"Prenotazioni", messages:"Messaggi", notifications:"Notifiche", profile:"Il mio profilo", hotels:"I miei hotel", favorites:"Preferiti", trust:"Fiducia e sicurezza", profileTitle:"Il tuo profilo", save:"Salva profilo", saving:"Salvataggio…", fullName:"Nome completo", email:"E-mail", phone:"Telefono", city:"Città", country:"Paese", occupation:"Professione", languages:"Lingue", about:"Su di te", newListing:"Nuovo annuncio", create:"Crea annuncio", host:"Il tuo spazio LocaHome" }
  };
  const t = copy[language] || copy.fr;
  const [profile,setProfile]=useState(null),[properties,setProperties]=useState([]),[bookings,setBookings]=useState([]),[tab,setTab]=useState("overview"),[audience,setAudience]=useState("customer"),[busy,setBusy]=useState(true),[error,setError]=useState("");
  const isApprovedHost = Boolean(profile?.verified_at && profile?.roles?.includes("owner"));
  const [profileSaving,setProfileSaving]=useState(false),[avatarSaving,setAvatarSaving]=useState(false),[coverSaving,setCoverSaving]=useState(false),[bookingRefreshing,setBookingRefreshing]=useState(false);
  const [showNew,setShowNew]=useState(false),[editingListingId,setEditingListingId]=useState(null),[newTitle,setNewTitle]=useState(""),[newCity,setNewCity]=useState(""),[newNeighborhood,setNewNeighborhood]=useState(""),[newCountry,setNewCountry]=useState("Morocco"),[newPrice,setNewPrice]=useState(""),[newDiscount,setNewDiscount]=useState(""),[newDiscountStart,setNewDiscountStart]=useState(""),[newDiscountEnd,setNewDiscountEnd]=useState(""),[newPeriod,setNewPeriod]=useState("monthly"),[newType,setNewType]=useState("Apartment"),[newDescription,setNewDescription]=useState(""),[newArea,setNewArea]=useState(""),[newBedrooms,setNewBedrooms]=useState(""),[newBathrooms,setNewBathrooms]=useState(""),[newGuests,setNewGuests]=useState(""),[newBeds,setNewBeds]=useState(""),[newFloor,setNewFloor]=useState(""),[newAddress,setNewAddress]=useState(""),[newCheckIn,setNewCheckIn]=useState("15:00"),[newCheckOut,setNewCheckOut]=useState("11:00"),[newCancellation,setNewCancellation]=useState("moderate"),[newDeposit,setNewDeposit]=useState(""),[newHouseRules,setNewHouseRules]=useState(""),[newAmenities,setNewAmenities]=useState([]),[newLocation,setNewLocation]=useState({latitude:null,longitude:null}),[newImage,setNewImage]=useState(""),[newImages,setNewImages]=useState([]),[imageUploading,setImageUploading]=useState(false),[saving,setSaving]=useState(false),[actionBusy,setActionBusy]=useState(""),[listingSearch,setListingSearch]=useState(""),[listingStatusFilter,setListingStatusFilter]=useState("all"),[listingTypeFilter,setListingTypeFilter]=useState("all");
  useEffect(()=>{let live=true;(async()=>{
    const [p,l,b,o]=await Promise.all([
      supabase.from("profiles").select("full_name,phone,country,city,avatar_url,roles,about_me,occupation,languages,cover_url,birth_date,gender,profile_visibility,verified_at,identity_verified_at").eq("id",user.id).maybeSingle(),
      supabase.from("properties").select("id,title,city,price,currency,discount_percent,discount_start,discount_end,moderation_status,created_at,property_type,rental_period,availability_status,image,images").eq("owner_id",user.id).is("owner_archived_at",null).order("created_at",{ascending:false}).limit(30),
      supabase.from("rental_bookings").select("id,property_id,tenant_id,check_in,check_out,status,total_price,currency,request_message,created_at").eq("tenant_id",user.id).order("created_at",{ascending:false}).limit(30),
      supabase.rpc("get_owner_rental_bookings")
    ]);
    if(!live)return;
    if(p.error)setError("Impossible de charger votre profil.");
    setProfile(p.data||{});setProperties(l.data||[]);
    const tenantRows=(b.data||[]).map(x=>({...x,asOwner:false}));
    const ownerRows=(o.data||[]).map(x=>({...x,id:x.booking_id,asOwner:true}));
    setBookings([...ownerRows,...tenantRows].filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i).sort((x,y)=>new Date(y.created_at)-new Date(x.created_at)));
    setBusy(false);
  })();return()=>{live=false}},[user.id]);

  async function refreshBookings(){
    setBookingRefreshing(true);
    setError("");
    const [tenantResult, ownerResult] = await Promise.all([
      supabase.from("rental_bookings").select("id,property_id,tenant_id,check_in,check_out,status,total_price,currency,request_message,created_at").eq("tenant_id",user.id).order("created_at",{ascending:false}).limit(50),
      supabase.rpc("get_owner_rental_bookings")
    ]);
    if(tenantResult.error || ownerResult.error){
      setError(language==="ar"?"تعذر تحديث الحجوزات. حاول مرة أخرى.":language==="en"?"Could not refresh bookings. Please try again.":"Impossible d’actualiser les réservations. Réessayez.");
    } else {
      const tenantRows=(tenantResult.data||[]).map(x=>({...x,asOwner:false}));
      const ownerRows=(ownerResult.data||[]).map(x=>({...x,id:x.booking_id,asOwner:true}));
      setBookings([...ownerRows,...tenantRows].filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i).sort((x,y)=>new Date(y.created_at)-new Date(x.created_at)));
    }
    setBookingRefreshing(false);
  }
  const bookingStatusLabel=(status)=>{
    const labels={
      pending:{fr:"En attente",en:"Pending",ar:"في الانتظار"},
      accepted:{fr:"Acceptée",en:"Accepted",ar:"مقبولة"},
      rejected:{fr:"Refusée",en:"Rejected",ar:"مرفوضة"},
      cancelled:{fr:"Annulée",en:"Cancelled",ar:"ملغاة"},
      completed:{fr:"Terminée",en:"Completed",ar:"مكتملة"}
    };
    return labels[status]?.[language]||labels[status]?.fr||status;
  };
  const publicProfileUrl = typeof window !== "undefined" ? window.location.origin + "/?profile=" + encodeURIComponent(user.id) : "";
  async function signOutOtherSessions(){
    setActionBusy("sessions");setError("");
    const {error:sessionError}=await supabase.auth.signOut({scope:"others"});
    if(sessionError)setError(sessionError.message);
    else setError("Les autres sessions ont été déconnectées. Cette session reste active.");
    setActionBusy("");
  }
  function exportAccountPdf(){
    const safe=value=>String(value??"—").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
    const rows=[["Nom",profile?.full_name],["E-mail",user.email],["Téléphone",profile?.phone],["Ville",profile?.city],["Pays",profile?.country],["Profession",profile?.occupation],["Date de naissance","Donnée privée"],["Langues",(profile?.languages||[]).join(", ")],["À propos",profile?.about_me]];
    const win=window.open("","_blank");
    if(!win){setError("Autorisez les fenêtres contextuelles pour exporter le PDF.");return;}
    win.document.write("<!doctype html><html lang='fr'><meta charset='utf-8'><title>LocaHome - Mes données</title><style>body{font:15px Arial,sans-serif;color:#101d2c;padding:36px}h1{color:#101d2c}p{padding:10px 0;border-bottom:1px solid #ddd}b{display:inline-block;min-width:150px}@media print{button{display:none}}</style><h1>LocaHome — Mes données personnelles</h1><p>Document exporté à votre demande.</p>"+rows.map(([k,v])=>"<p><b>"+safe(k)+"</b>"+safe(v)+"</p>").join("")+"<button onclick='window.print()'>Enregistrer en PDF</button></html>");
    win.document.close();win.focus();win.print();
  }
  async function requestLifecycle(type){
    const label=type==="delete"?"suppression définitive":"désactivation";
    if(!window.confirm("Envoyer une demande de "+label+" de votre compte ? Cette action ne supprime pas immédiatement vos données."))return;
    setActionBusy("lifecycle");setError("");
    const {error:requestError}=await supabase.rpc("submit_my_account_lifecycle_request",{p_request_type:type});
    if(requestError)setError(requestError.message);else setError("Votre demande de "+label+" a été enregistrée. L’équipe LocaHome doit la traiter après vérification.");
    setActionBusy("");
  }

  const label=profile?.full_name||user.user_metadata?.full_name||user.email;
  const acceptedBookingTotals=bookings.filter(x=>x.asOwner&&["accepted","completed"].includes(x.status)).reduce((totals,booking)=>{const currency=booking.currency||"—";totals[currency]=(totals[currency]||0)+Number(booking.total_price||0);return totals;},{});
  const hostPendingBookings=bookings.filter(x=>x.asOwner&&x.status==="pending").length;
  const customerPendingBookings=bookings.filter(x=>!x.asOwner&&x.status==="pending").length;
  const hostPublishedListings=properties.filter(x=>x.moderation_status==="published").length;
  const hostReviewListings=properties.filter(x=>x.moderation_status&&x.moderation_status!=="published").length;
  const hostRejectedListings=properties.filter(x=>String(x.moderation_status||"").toLowerCase().includes("reject")).length;
  const hostPendingListings=properties.filter(x=>{const status=String(x.moderation_status||"").toLowerCase();return status.includes("pending")||status.includes("review")||!status||status==="draft";}).length;
  const filteredListings=properties.filter(x=>{
    const q=listingSearch.trim().toLocaleLowerCase();
    const matchesSearch=!q||[x.title,x.city,x.property_type].some(v=>String(v||"").toLocaleLowerCase().includes(q));
    const status=String(x.moderation_status||"").toLowerCase();
    const matchesStatus=listingStatusFilter==="all"||(listingStatusFilter==="published"&&status==="published")||(listingStatusFilter==="pending"&&(status.includes("pending")||status.includes("review")||!status||status==="draft"||status==="hidden"))||(listingStatusFilter==="rejected"&&status.includes("reject"));
    const matchesType=listingTypeFilter==="all"||x.property_type===listingTypeFilter;
    return matchesSearch&&matchesStatus&&matchesType;
  });
  const listingBookingCounts=bookings.filter(x=>x.asOwner).reduce((acc,x)=>{if(x.property_id)acc[x.property_id]=(acc[x.property_id]||0)+1;return acc;},{});

  const customerUpcomingBookings=bookings.filter(x=>!x.asOwner&&x.status==="accepted"&&x.check_out>=new Date().toISOString().slice(0,10)).length;
  async function saveProfile(e){
    e.preventDefault();setProfileSaving(true);setError("");
    const payload={full_name:profile.full_name?.trim()||null,phone:profile.phone?.trim()||null,country:profile.country||"Morocco",city:profile.city?.trim()||null,about_me:profile.about_me?.trim()||null,occupation:profile.occupation?.trim()||null,languages:Array.isArray(profile.languages)?profile.languages:[],birth_date:profile.birth_date||null,gender:profile.gender||null,profile_visibility:profile.profile_visibility||{full_name:true,avatar_url:true,cover_url:true,city:true,occupation:true,about_me:true,birth_date:false,gender:false}};
    const {error:saveError}=await supabase.from("profiles").update(payload).eq("id",user.id);
    if(saveError)setError(saveError.message);else setProfile({...profile,...payload});
    setProfileSaving(false);
  }
  async function uploadAvatar(e){
    const file=e.target.files?.[0];if(!file)return;
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024){setError("Choisissez une image JPG, PNG ou WEBP de moins de 10 Mo.");return;}
    setAvatarSaving(true);setError("");
    const ext=file.name.split(".").pop()?.toLowerCase()||"jpg";
    const path=user.id+"/avatar-"+Date.now()+"."+ext;
    const {error:uploadError}=await supabase.storage.from("locahome-media").upload(path,file,{contentType:file.type,upsert:false});
    if(uploadError)setError(uploadError.message);else{
      const {data}=supabase.storage.from("locahome-media").getPublicUrl(path);
      const {error:saveError}=await supabase.from("profiles").update({avatar_url:data.publicUrl}).eq("id",user.id);
      if(saveError)setError(saveError.message);else setProfile({...profile,avatar_url:data.publicUrl});
    }
    setAvatarSaving(false);e.target.value="";
  }
  async function uploadCover(e){
    const file=e.target.files?.[0];if(!file)return;
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024){setError("Choisissez une image JPG, PNG ou WEBP de moins de 10 Mo.");return;}
    setCoverSaving(true);setError("");
    const ext=file.name.split(".").pop()?.toLowerCase()||"jpg";
    const path=user.id+"/cover-"+Date.now()+"."+ext;
    const {error:uploadError}=await supabase.storage.from("locahome-media").upload(path,file,{contentType:file.type,upsert:false});
    if(uploadError)setError(uploadError.message);else{
      const {data}=supabase.storage.from("locahome-media").getPublicUrl(path);
      const {error:saveError}=await supabase.from("profiles").update({cover_url:data.publicUrl}).eq("id",user.id);
      if(saveError)setError(saveError.message);else setProfile({...profile,cover_url:data.publicUrl});
    }
    setCoverSaving(false);e.target.value="";
  }
  async function uploadListingImage(e){
    const files=Array.from(e.target.files||[]);e.target.value="";if(!files.length)return;
    if(files.length>10||files.some(file=>!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024)){setError("Ajoutez jusqu’à 10 photos JPG, PNG ou WEBP de 10 Mo maximum chacune.");return;}
    setImageUploading(true);setError("");
    try{const urls=[];for(const file of files){const ext=file.name.split(".").pop()?.toLowerCase()||"jpg";const path=user.id+"/properties/"+crypto.randomUUID()+"."+ext;const {error:uploadError}=await supabase.storage.from("locahome-media").upload(path,file,{contentType:file.type,upsert:false});if(uploadError)throw uploadError;urls.push(supabase.storage.from("locahome-media").getPublicUrl(path).data.publicUrl);}setNewImages(old=>[...old,...urls]);setNewImage(old=>old||urls[0]||"");}
    catch(err){setError(err?.message||"Impossible d’envoyer les photos.");}finally{setImageUploading(false);}
  }
  function resetListingEditor(){
    setShowNew(false);setEditingListingId(null);setNewTitle("");setNewCity("");setNewNeighborhood("");setNewCountry("Morocco");setNewPrice("");setNewDiscount("");setNewDiscountStart("");setNewDiscountEnd("");setNewPeriod("monthly");setNewType("Apartment");setNewDescription("");setNewArea("");setNewBedrooms("");setNewBathrooms("");setNewGuests("");setNewBeds("");setNewFloor("");setNewAddress("");setNewCheckIn("15:00");setNewCheckOut("11:00");setNewCancellation("moderate");setNewDeposit("");setNewHouseRules("");setNewAmenities([]);setNewLocation({latitude:null,longitude:null});setNewImage("");setNewImages([]);
  }
  async function editListing(id){
    setError("");setActionBusy("edit-"+id);
    const {data,error:loadError}=await supabase.from("properties").select("id,title,description,property_type,city,neighborhood,country,latitude,longitude,price,discount_percent,discount_start,discount_end,rental_period,area,bedrooms,bathrooms,max_guests,beds,floor_number,address,check_in_time,check_out_time,cancellation_policy,security_deposit,house_rules,amenities,image,images").eq("id",id).eq("owner_id",user.id).maybeSingle();
    if(loadError||!data){setError(loadError?.message||"Impossible de charger cette annonce.");setActionBusy("");return;}
    setEditingListingId(data.id);setNewTitle(data.title||"");setNewCity(data.city||"");setNewNeighborhood(data.neighborhood||"");setNewCountry(data.country||"Morocco");setNewPrice(String(data.price??""));setNewDiscount(data.discount_percent==null?"":String(data.discount_percent));setNewDiscountStart(data.discount_start||"");setNewDiscountEnd(data.discount_end||"");setNewPeriod(data.rental_period||"monthly");setNewType(data.property_type||"Apartment");setNewDescription(data.description||"");setNewArea(data.area==null?"":String(data.area));setNewBedrooms(data.bedrooms==null?"":String(data.bedrooms));setNewBathrooms(data.bathrooms==null?"":String(data.bathrooms));setNewGuests(data.max_guests==null?"":String(data.max_guests));setNewBeds(data.beds==null?"":String(data.beds));setNewFloor(data.floor_number==null?"":String(data.floor_number));setNewAddress(data.address||"");setNewCheckIn(data.check_in_time||"15:00");setNewCheckOut(data.check_out_time||"11:00");setNewCancellation(data.cancellation_policy||"moderate");setNewDeposit(data.security_deposit==null?"":String(data.security_deposit));setNewHouseRules(data.house_rules||"");setNewAmenities(Array.isArray(data.amenities)?data.amenities:[]);setNewLocation({latitude:data.latitude??null,longitude:data.longitude??null});setNewImage(data.image||(Array.isArray(data.images)?data.images[0]:"")||"");setNewImages(Array.isArray(data.images)&&data.images.length?data.images:(data.image?[data.image]:[]));setShowNew(true);setActionBusy("");window.scrollTo({top:0,behavior:"smooth"});
  }
  async function createListing(e){
    e.preventDefault();setError("");
    if(newLocation.latitude===null||newLocation.longitude===null){setError(language==="ar"?"حدد الموقع الدقيق على الخريطة قبل نشر الإعلان.":language==="en"?"Please pin the exact location on the map before publishing.":"Veuillez indiquer l’emplacement exact sur la carte avant de publier.");return;}
    if(!newCity.trim()){setError(language==="ar"?"المدينة مطلوبة.":language==="en"?"City is required.":"La ville est obligatoire.");return;}
    if(!newImage){setError(language==="ar"?"صورة الإعلان إجبارية. أضف صورة قبل النشر.":language==="en"?"A listing photo is required. Add a photo before publishing.":"Une photo de l’annonce est obligatoire. Ajoutez une photo avant de publier.");return;}
    if(newDiscount && (!Number.isFinite(Number(newDiscount)) || Number(newDiscount)<1 || Number(newDiscount)>80)){setError(language==="ar"?"نسبة التخفيض يجب أن تكون بين 1 و80%.":language==="en"?"Discount must be between 1% and 80%.":"La réduction doit être comprise entre 1 % et 80 %.");return;}
    if(newDiscountStart && newDiscountEnd && newDiscountStart>newDiscountEnd){setError(language==="ar"?"تاريخ نهاية العرض يجب أن يأتي بعد بدايته.":language==="en"?"Offer end date must be after its start date.":"La fin de l’offre doit être après son début.");return;}
    setSaving(true);
    const payload={title:newTitle.trim(),description:newDescription.trim(),type:"Rent",property_type:newType,city:newCity.trim(),neighborhood:newNeighborhood.trim()||null,country:newCountry,latitude:newLocation.latitude,longitude:newLocation.longitude,price:Number(newPrice),discount_percent:newDiscount?Number(newDiscount):null,discount_start:newDiscountStart||null,discount_end:newDiscountEnd||null,currency:getCurrencyForCountry(newCountry),rental_period:newPeriod,area:newArea?Number(newArea):null,bedrooms:newBedrooms?Number(newBedrooms):null,bathrooms:newBathrooms?Number(newBathrooms):null,max_guests:newGuests?Number(newGuests):null,beds:newBeds?Number(newBeds):null,floor_number:newFloor?Number(newFloor):null,address:newAddress.trim()||null,check_in_time:newCheckIn,check_out_time:newCheckOut,cancellation_policy:newCancellation,security_deposit:newDeposit?Number(newDeposit):null,house_rules:newHouseRules.trim()||null,amenities:newAmenities,image:newImage||null,images:newImages.length?newImages:(newImage?[newImage]:[])};
    const query=editingListingId
      ? supabase.from("properties").update(payload).eq("id",editingListingId).eq("owner_id",user.id)
      : supabase.from("properties").insert({...payload,owner_id:user.id,availability_status:"available",moderation_status:"hidden"});
    const {data,error:err}=await query.select("id,title,city,price,currency,moderation_status,created_at").single();
    if(err)setError(err.message);else{setProperties(old=>editingListingId?old.map(item=>item.id===data.id?{...item,...data}:item):[data,...old]);resetListingEditor();}
    setSaving(false);
  }
  async function archiveListing(id){
    if(!window.confirm("Archiver cette annonce ? Elle ne sera plus visible dans les résultats."))return;
    const {error:archiveError}=await supabase.from("properties").update({owner_archived_at:new Date().toISOString()}).eq("id",id).eq("owner_id",user.id);
    if(archiveError)setError(archiveError.message);else setProperties(old=>old.filter(item=>item.id!==id));
  }
  async function manageBooking(id,action){
    setActionBusy(id);setError("");
    const {error:err}=await supabase.rpc("manage_rental_booking",{p_booking_id:id,p_action:action});
    if(err)setError(err.message);else setBookings(bookings.map(b=>b.id===id?{...b,status:action==="accept"?"accepted":action==="reject"?"rejected":action==="cancel"?"cancelled":"completed"}:b));
    setActionBusy("");
  }
  const listingQuality = [
    Boolean(newTitle.trim()), Boolean(newCity.trim()), Boolean(newPrice && Number(newPrice)>0),
    Boolean(newArea), Boolean(newBedrooms), Boolean(newBathrooms), Boolean(newGuests),
    Boolean(newDescription.trim()), Boolean(newImage), newLocation.latitude!==null && newLocation.longitude!==null,
    newAmenities.length>=3
  ];
  const listingScore = Math.round(listingQuality.filter(Boolean).length / listingQuality.length * 100);
  function generateListingCopy(){
    const ar=language==="ar", en=language==="en";
    const typeName = ({Apartment:ar?"شقة":en?"apartment":"appartement",House:ar?"منزل":en?"house":"maison",Villa:ar?"فيلا":en?"villa":"villa",Studio:ar?"استوديو":en?"studio":"studio", "Student accommodation":ar?"سكن طلابي":en?"student accommodation":"logement étudiant","Holiday rental":ar?"إقامة للعطلات":en?"holiday rental":"location de vacances","Serviced apartment":ar?"شقة مخدومة":en?"serviced apartment":"appartement avec services",Commercial:ar?"محل تجاري":en?"commercial space":"local commercial",Office:ar?"مكتب":en?"office":"bureau",Coworking:ar?"مساحة عمل مشتركة":en?"coworking space":"espace de coworking","Flexible space":ar?"مساحة مرنة":en?"flexible space":"espace flexible"})[newType]||newType;
    const city=newCity.trim()||(ar?"موقع مميز":en?"a convenient location":"un emplacement pratique");
    const price=newPrice?new Intl.NumberFormat(language==="ar"?"ar-MA":"fr-FR").format(Number(newPrice))+" "+getCurrencyForCountry(newCountry):"";
    const period=({daily:ar?"لليوم":en?"per day":"par jour",weekly:ar?"للأسبوع":en?"per week":"par semaine",monthly:ar?"للشهر":en?"per month":"par mois",yearly:ar?"للسنة":en?"per year":"par an"})[newPeriod];
    const features=[newArea&&(ar?newArea+" متر مربع":en?newArea+" m²":" "+newArea+" m²"),newBedrooms&&(ar?newBedrooms+" غرف نوم":en?newBedrooms+" bedrooms":newBedrooms+" chambres"),newBathrooms&&(ar?newBathrooms+" حمامات":en?newBathrooms+" bathrooms":newBathrooms+" salles de bain"),newGuests&&(ar?"حتى "+newGuests+" ضيوف":en?"up to "+newGuests+" guests":"jusqu’à "+newGuests+" voyageurs"),...newAmenities].filter(Boolean);
    const intro=ar?"اكتشفوا "+typeName+" في "+city+"، مناسبة لإقامة مريحة وعملية.":en?"Discover this "+typeName+" in "+city+", designed for a comfortable and convenient stay.":"Découvrez ce "+typeName+" à "+city+", pensé pour un séjour confortable et pratique.";
    const detail=features.length?(ar?"\n\nالمميزات: "+features.join("، "):en?"\n\nHighlights: "+features.join(", "):"\n\nAtouts : "+features.join(", ")):"";
    const pricing=price?(ar?"\n\nالسعر: "+price+" "+period+".":en?"\n\nPrice: "+price+" "+period+".":"\n\nTarif : "+price+" "+period+"."):"";
    const ending=ar?"تواصلوا مع المضيف عبر LocaHome للاستفسار عن التوفر والتفاصيل.":en?"Contact the host through LocaHome to ask about availability and details.":"Contactez l’hôte via LocaHome pour vérifier les disponibilités et obtenir plus d’informations.";
    setNewDescription(intro+detail+pricing+"\n\n"+ending);
    if(!newTitle.trim())setNewTitle((ar?typeName+" في "+city:en?typeName+" in "+city:typeName+" à "+city));
  }
  return <div className="account-overlay"><section className="account-panel">
    <header><div className="account-brand"><img src="/locahome-mark.svg" alt=""/> <strong>{audience==="customer"?t.clientSpace:t.hostSpace}</strong></div><div className="account-header-actions">{isApprovedHost&&<button className="account-mode-switch" onClick={()=>{setAudience(audience==="customer"?"host":"customer");setTab("overview");}}>{audience==="customer"?t.hostSpace:t.clientSpace}</button>}<button className="modal-close" onClick={onClose}>×</button></div></header>
    <div className="account-welcome"><span className="eyebrow">{(audience==="customer"?t.clientWelcome:t.host).toUpperCase()}</span><h2>{t.greeting}, {label?.split(" ")[0] || "welcome"}.</h2><p>{user.email}</p></div>
    <nav className="account-tabs"><button className={tab==="overview"?"on":""} onClick={()=>setTab("overview")}>{t.overview}</button>{audience==="host"&&<button className={tab==="listings"?"on":""} onClick={()=>setTab("listings")}>{t.listings}</button>}{audience==="host"&&<button className={tab==="analytics"?"on":""} onClick={()=>setTab("analytics")}>Statistiques</button>}<button className={tab==="bookings"?"on":""} onClick={()=>setTab("bookings")}>{t.bookings}</button><button className={tab==="messages"?"on":""} onClick={()=>setTab("messages")}>{t.messages}</button><button className={tab==="notifications"?"on":""} onClick={()=>setTab("notifications")}>{t.notifications}</button><button className={tab==="reviews"?"on":""} onClick={()=>setTab("reviews")}>Évaluations</button><button className={tab==="favorites"?"on":""} onClick={()=>setTab("favorites")}>{t.favorites}</button><button className={tab==="profile"?"on":""} onClick={()=>setTab("profile")}>{t.profile}</button>{audience==="host"&&<><button className={tab==="hotels"?"on":""} onClick={()=>setTab("hotels")}>{t.hotels}</button><button className={tab==="trips"?"on":""} onClick={()=>setTab("trips")}>Voyages organisés</button><button className={tab==="host-settings"?"on":""} onClick={()=>setTab("host-settings")}>Paramètres hôte</button><button className={tab==="availability"?"on":""} onClick={()=>setTab("availability")}>Calendrier</button></>}<button className={tab==="trust"?"on":""} onClick={()=>setTab("trust")}>{t.trust}</button>{audience==="customer"&&<button className={tab==="help"?"on":""} onClick={()=>setTab("help")}>{t.help}</button>}</nav>
    <div className="lh-account-content">
    {error&&<p className="account-error">{error}</p>}
    {busy?<p className="account-loading">Chargement de votre espace…</p>:<>
      {tab==="overview"&&<section className="lh-guest-profile-home"><h1>Profil</h1><article className="lh-guest-identity"><div className="lh-guest-avatar">{profile?.avatar_url?<img src={profile.avatar_url} alt="Photo de profil"/>:(profile?.full_name||"L").slice(0,1).toUpperCase()}</div><h2>{profile?.full_name||label||"Voyageur"}</h2><p>Voyageur</p><button type="button" onClick={()=>setTab("profile")}>Modifier le profil</button></article><div className="lh-guest-shortcuts"><button type="button" onClick={()=>setTab("bookings")}><span className="lh-guest-shortcut-icon">▣</span><strong>Voyages précédents</strong><small>Retrouvez vos réservations</small></button><button type="button" onClick={()=>setTab("profile")}><span className="lh-guest-shortcut-icon">♙</span><strong>Informations personnelles</strong><small>Coordonnées et préférences</small></button></div>{!isApprovedHost&&<button type="button" className="lh-guest-host-card" onClick={()=>setTab("trust")}><span className="lh-guest-host-illustration">✦</span><span><strong>Devenez hôte</strong><small>C’est facile de devenir hôte et de gagner des revenus supplémentaires.</small></span><span aria-hidden="true">→</span></button>}<button type="button" className="lh-guest-signout" onClick={onSignOut}>Se déconnecter</button></section>}{audience==="host"&&<><article><small>Mes annonces</small><strong>{properties.length}</strong></article><article><small>Demandes en attente</small><strong>{bookings.filter(x=>x.asOwner&&x.status==="pending").length}</strong></article><article><small>Réservations acceptées ou terminées</small><strong>{bookings.filter(x=>x.asOwner&&["accepted","completed"].includes(x.status)).length}</strong></article><article><small>Valeur indicative non encaissée, par devise</small><strong>{Object.entries(acceptedBookingTotals).map(([currency,total])=>new Intl.NumberFormat("fr-FR").format(total)+" "+currency).join(" · ")||"—"}</strong></article></>}<article><small>{audience==="customer"?"Mes séjours":"Mes réservations"}</small><strong>{audience==="customer"?bookings.filter(x=>!x.asOwner).length:bookings.length}</strong></article><article><small>Compte</small><strong className="account-status">Actif</strong></article><div className="account-profile"><h3>{audience==="customer"?"Votre espace voyageur":"Informations du profil"}</h3><p><b>Nom :</b> {profile?.full_name||"À compléter"}</p><p><b>Ville :</b> {profile?.city||"Non renseignée"}</p><p><b>Pays :</b> {profile?.country||"Maroc"}</p><p>{audience==="customer"?"Retrouvez ici vos demandes de réservation, vos favoris et vos échanges avec les hôtes.":"Gérez vos annonces, vos demandes et vos voyageurs depuis votre espace hôte."}</p></div></div><section className="account-smart-next"><div><span className="account-smart-eyebrow">LOCAHOME · VOTRE TABLEAU DE BORD</span><h3>{audience==="host"?"Les prochaines actions pour votre activité":"Le suivi de vos séjours"}</h3><p>{audience==="host"?(hostPendingBookings?`Vous avez ${hostPendingBookings} demande(s) à traiter.`:hostReviewListings?`${hostReviewListings} annonce(s) nécessitent une vérification.`:"Vos demandes sont à jour. Pensez à maintenir vos annonces complètes et disponibles."):(customerPendingBookings?`Vous avez ${customerPendingBookings} demande(s) en attente de réponse.`:customerUpcomingBookings?`Vous avez ${customerUpcomingBookings} séjour(s) confirmé(s) à venir.`:"Retrouvez ici l’évolution de vos demandes et vos prochains séjours.")}</p></div><div className="account-smart-metrics">{audience==="host"?<><button type="button" onClick={()=>setTab("bookings")}><strong>{hostPendingBookings}</strong><span>Demandes à traiter</span></button><button type="button" onClick={()=>setTab("listings")}><strong>{hostPublishedListings}</strong><span>Annonces publiées</span></button><button type="button" onClick={()=>setTab("listings")}><strong>{hostReviewListings}</strong><span>Annonces à vérifier</span></button></>:<><button type="button" onClick={()=>setTab("bookings")}><strong>{customerPendingBookings}</strong><span>Demandes en attente</span></button><button type="button" onClick={()=>setTab("bookings")}><strong>{customerUpcomingBookings}</strong><span>Séjours à venir</span></button><button type="button" onClick={()=>setTab("favorites")}><strong>♡</strong><span>Mes favoris</span></button></>}</div><div className="account-smart-actions"><button type="button" onClick={()=>setTab(audience==="host"?"listings":"bookings")}>{audience==="host"?"Gérer mes annonces":"Voir mes réservations"} →</button><button type="button" onClick={()=>setTab("messages")}>Ouvrir les messages →</button></div></section></>}
      {tab==="messages"&&<MessagesCenter user={user} language={language}/>}
      {tab==="notifications"&&<NotificationCenter user={user} language={language}/>}
      {audience==="host"&&tab==="hotels"&&<HotelOwnerDashboard supabase={supabase} user={user} lang={language}/>}
      {audience==="host"&&tab==="host-settings"&&<HostSettings supabase={supabase} user={user} lang={language}/>}
      {audience==="host"&&tab==="availability"&&<PropertyAvailabilityManager supabase={supabase} user={user} lang={language}/>}
      {audience==="host"&&tab==="analytics"&&<HostAnalytics user={user} lang={language}/>}
      {audience==="host"&&tab==="trips"&&<TripsMarketplace supabase={supabase} user={user} lang={language} onRequireLogin={()=>setError("Connectez-vous pour organiser un voyage.")}/>} 
      {tab==="help"&&audience==="customer"&&<section className="customer-help"><h3>{t.helpTitle}</h3><p>{t.helpText}</p><a href="mailto:locahome.app@gmail.com">{t.contactEmail} · locahome.app@gmail.com</a><a href="https://wa.me/212723223495" target="_blank" rel="noreferrer">{t.contactWhatsApp} · +212 723 223 495</a></section>}
      {tab==="reviews"&&<PropertyReviewCenter user={user} audience={audience} lang={language}/>}
      {tab==="favorites"&&<FavoritesCenter user={user} language={language}/>}
       {tab==="trust"&&<TrustCenter user={user} language={language}/>}
      {tab==="profile"&&<><form className="profile-edit-form" onSubmit={saveProfile}><div className="profile-cover-editor" style={profile?.cover_url?{backgroundImage:"url("+profile.cover_url+")"}:{}}><label>{coverSaving?"Envoi…":"Changer la couverture"}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadCover} disabled={coverSaving}/></label></div><div className="profile-edit-heading"><div>{profile?.avatar_url?<img src={profile.avatar_url} alt="Photo de profil"/>:<span className="profile-avatar-placeholder">{(profile?.full_name||"L").slice(0,1).toUpperCase()}</span>}<label className="avatar-upload">{avatarSaving?"Envoi…":"Changer la photo"}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadAvatar} disabled={avatarSaving}/></label></div><section><h3>{t.profileTitle}</h3><p>Ces informations vous aident à inspirer confiance aux autres membres.</p></section></div><label>{t.fullName}<input value={profile?.full_name||""} onChange={e=>setProfile({...profile,full_name:e.target.value})} maxLength="120"/></label><label>{t.email}<input value={user.email||""} disabled/></label><label>{t.phone}<input value={profile?.phone||""} onChange={e=>setProfile({...profile,phone:e.target.value})} maxLength="30"/></label><div className="profile-form-grid"><label>{t.city}<input value={profile?.city||""} onChange={e=>setProfile({...profile,city:e.target.value})}/></label><label>{t.country}<select value={profile?.country||"Morocco"} onChange={e=>setProfile({...profile,country:e.target.value})}>{COUNTRY_MARKETS.map(({country,currency})=><option key={country} value={country}>{country} · {currency}</option>)}</select></label></div><label>{t.occupation}<input value={profile?.occupation||""} onChange={e=>setProfile({...profile,occupation:e.target.value})} maxLength="100"/></label>
      <div className="profile-form-grid">
        <label>Date de naissance<input type="date" value={profile?.birth_date||""} onChange={e=>setProfile({...profile,birth_date:e.target.value})} max={new Date().toISOString().slice(0,10)}/></label>
        <label>Sexe<select value={profile?.gender||""} onChange={e=>setProfile({...profile,gender:e.target.value})}><option value="">Non renseigné</option><option value="male">Homme</option><option value="female">Femme</option><option value="other">Autre / préfère ne pas préciser</option></select></label>
      </div>
      <section className="profile-visibility-settings">
        <h4>Qui peut voir mes informations ?</h4>
        <p>Choisissez les informations visibles sur votre profil public. Les coordonnées bancaires et la date de naissance restent privées.</p>
        {[
          ["full_name","Nom complet"],["avatar_url","Photo de profil"],["cover_url","Photo de couverture"],
          ["city","Ville"],["occupation","Profession"],["about_me","À propos"],["gender","Sexe"]
        ].map(([key,label])=><label className="profile-visibility-row" key={key}><span>{label}</span><select value={profile?.profile_visibility?.[key]===false?"private":"public"} onChange={e=>setProfile({...profile,profile_visibility:{...(profile?.profile_visibility||{}),[key]:e.target.value==="public"}})}><option value="public">Visible publiquement</option><option value="private">Privé</option></select></label>)}
      </section><label>{t.languages}<input value={(profile?.languages||[]).join(", ")} onChange={e=>setProfile({...profile,languages:e.target.value.split(",").map(x=>x.trim()).filter(Boolean)})} placeholder="Français, Arabe, English"/></label><label>{t.about}<textarea rows="4" maxLength="500" value={profile?.about_me||""} onChange={e=>setProfile({...profile,about_me:e.target.value})} placeholder="Présentez-vous en quelques mots…"/></label><button disabled={profileSaving}>{profileSaving?t.saving:t.save}</button></form>
      <section className="account-security-tools">
        <h3>Partage et sécurité du compte</h3>
        <p>Votre lien public affiche uniquement les informations que vous avez autorisées dans les réglages de confidentialité.</p>
        <div className="account-security-actions">
          <button type="button" onClick={()=>{if(navigator.share)navigator.share({title:"Mon profil LocaHome",url:publicProfileUrl}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(publicProfileUrl).then(()=>setError("Lien du profil copié."));}}>Partager mon profil</button>
          <button type="button" onClick={()=>navigator.clipboard?.writeText(publicProfileUrl).then(()=>setError("Lien du profil copié."))}>Copier le lien</button>
          <button type="button" onClick={exportAccountPdf}>Exporter mes données en PDF</button>
        </div>
        <div className="account-qr-panel"><img src={"https://api.qrserver.com/v1/create-qr-code/?size=180x180&data="+encodeURIComponent(publicProfileUrl)} alt="QR code vers votre profil public"/><span>Scannez pour ouvrir votre profil LocaHome.</span></div>
        <h4>Sessions et appareils</h4>
        <p>Cette session reste active sur cet appareil. Vous pouvez fermer les autres sessions connectées à votre compte.</p>
        <button type="button" disabled={actionBusy==="sessions"} onClick={signOutOtherSessions}>{actionBusy==="sessions"?"Déconnexion…":"Déconnecter les autres appareils"}</button>
        <h4>Gestion du compte</h4>
        <p>Les demandes de désactivation ou de suppression sont transmises à l’équipe pour vérification. Aucune donnée n’est effacée automatiquement.</p>
        <div className="account-security-actions"><button type="button" disabled={actionBusy==="lifecycle"} onClick={()=>requestLifecycle("deactivate")}>Demander la désactivation</button><button type="button" className="account-danger-action" disabled={actionBusy==="lifecycle"} onClick={()=>requestLifecycle("delete")}>Demander la suppression du compte</button></div>
      </section><HostSettings supabase={supabase} user={user} lang={language} bankOnly/></>}
      {audience==="host"&&tab==="listings"&&<><header className="lh-listings-head">
  <div><span className="lh-listings-kicker">LOCAHOME · ESPACE HÔTE</span><h2>Mes annonces</h2><p>Pilotez vos locations, leur visibilité et les demandes reçues depuis un seul espace.</p></div>
  <button type="button" className="lh-primary-action" onClick={()=>{if(showNew)resetListingEditor();else{setEditingListingId(null);setShowNew(true);}}}>{showNew?"Fermer":"＋ Nouvelle annonce"}</button>
</header>
<section className="lh-listing-stats" aria-label="Statistiques des annonces">
  <article><span>Total des annonces</span><strong>{properties.length}</strong><small>Tous vos logements actifs</small></article>
  <article><span>En ligne</span><strong>{hostPublishedListings}</strong><small>Visibles sur LocaHome</small></article>
  <article><span>À vérifier</span><strong>{hostPendingListings}</strong><small>En attente ou brouillon</small></article>
  <article><span>Refusées</span><strong>{hostRejectedListings}</strong><small>À corriger si nécessaire</small></article>
</section>
<section className="lh-listing-tools">
  <label className="lh-listing-search"><span>⌕</span><input value={listingSearch} onChange={e=>setListingSearch(e.target.value)} placeholder="Rechercher par titre, ville ou type…"/></label>
  <select aria-label="Filtrer par statut" value={listingStatusFilter} onChange={e=>setListingStatusFilter(e.target.value)}><option value="all">Tous les statuts</option><option value="published">Publiées</option><option value="pending">En attente</option><option value="rejected">Refusées</option></select>
  <select aria-label="Filtrer par catégorie" value={listingTypeFilter} onChange={e=>setListingTypeFilter(e.target.value)}><option value="all">Toutes les catégories</option>{[...new Set(properties.map(x=>x.property_type).filter(Boolean))].sort().map(type=><option key={type} value={type}>{type}</option>)}</select>
</section>{showNew&&<form className="new-listing-form" onSubmit={createListing}>
  <input required maxLength="100" value={newTitle} onChange={e=>setNewTitle(e.target.value)} placeholder="Titre de l'annonce"/>
  <select value={newType} onChange={e=>setNewType(e.target.value)}>{["Apartment","House","Villa","Studio","Student accommodation","Holiday rental","Serviced apartment","Commercial","Office","Coworking","Flexible space","Other"].map(type=><option key={type} value={type}>{type}</option>)}</select>
  <MoroccoMapPicker value={newLocation} country={newCountry} lang={language} city={newCity} neighborhood={newNeighborhood} onNeighborhoodChange={setNewNeighborhood} onChange={point=>{setNewLocation({latitude:point.latitude,longitude:point.longitude});if(point.city){setNewCity(point.city);setNewNeighborhood("");}}}/>
  <label>Ville / المدينة<select required value={newCity} onChange={e=>{setNewCity(e.target.value);setNewNeighborhood("");}}><option value="">Choisir une ville / اختر المدينة</option>{getMoroccanCityNames().map(city=><option key={city} value={city}>{city}</option>)}</select></label>{getMoroccanNeighborhoods(newCity)?<label>Quartier / حي<select value={newNeighborhood} onChange={e=>setNewNeighborhood(e.target.value)}><option value="">Choisir un quartier</option>{getMoroccanNeighborhoods(newCity).map(n=><option key={n} value={n}>{n}</option>)}<option value="Autre">Autre quartier…</option></select></label>:<label>Quartier / حي (facultatif)<input value={newNeighborhood} onChange={e=>setNewNeighborhood(e.target.value)} placeholder="Nom du quartier"/></label>}<select value={newCountry} onChange={e=>setNewCountry(e.target.value)}>{COUNTRY_MARKETS.map(({country,currency})=><option key={country} value={country}>{country} · {currency}</option>)}</select>
  <section className="listing-ai-coach" style={{padding:"14px",margin:"12px 0",border:"1px solid #31c6a0",borderRadius:"14px",background:"rgba(49,198,160,.07)"}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:"12px",alignItems:"center",flexWrap:"wrap"}}><strong>✦ Assistant intelligent LocaHome</strong><b>{listingScore}%</b></div>
    <div style={{height:"7px",background:"#dce8e5",borderRadius:"9px",overflow:"hidden",margin:"9px 0"}}><div style={{height:"100%",width:listingScore+"%",background:"#31c6a0",transition:"width .2s"}}/></div>
    <small>{language==="ar"?"يقيم اكتمال إعلانك ويقترح وصفاً اعتماداً على المعلومات التي أدخلتها.":language==="en"?"Checks your listing and writes a description using only the details you entered.":"Évalue votre annonce et rédige une description à partir des informations saisies."}</small>
    <p style={{fontSize:"13px",margin:"8px 0"}}>{language==="ar"?"لتحسين الإعلان: أضف 3 تجهيزات على الأقل، المساحة، عدد الغرف، صورة وموقعاً دقيقاً.":language==="en"?"Improve it: add at least 3 amenities, area, bedrooms, a photo and an exact map pin.":"Pour l’améliorer : ajoutez au moins 3 équipements, la surface, les chambres, une photo et le point exact sur la carte."}</p>
    <button type="button" onClick={generateListingCopy} style={{background:"#101d2c",color:"#fff",border:0,borderRadius:"9px",padding:"10px 14px",cursor:"pointer"}}>✦ {language==="ar"?"إنشاء وصف ذكي":language==="en"?"Generate smart description":"Générer une description intelligente"}</button>
  </section>
  <textarea rows="3" maxLength="3000" value={newDescription} onChange={e=>setNewDescription(e.target.value)} placeholder="Description du logement"/>
  <div className="profile-form-grid"><input required type="number" min="1" step="0.01" value={newPrice} onChange={e=>setNewPrice(e.target.value)} placeholder={"Prix / "+getCurrencyForCountry(newCountry)}/><select value={newPeriod} onChange={e=>setNewPeriod(e.target.value)}><option value="daily">Par jour</option><option value="weekly">Par semaine</option><option value="monthly">Par mois</option><option value="yearly">Par an</option></select></div><fieldset className="listing-discount-editor"><legend>{language==="ar"?"عرض تخفيض (اختياري)":language==="en"?"Discount offer (optional)":"Promotion (facultative)"}</legend><label>{language==="ar"?"نسبة التخفيض %":language==="en"?"Discount %":"Réduction %"}<input type="number" min="1" max="80" step="0.5" value={newDiscount} onChange={e=>setNewDiscount(e.target.value)} placeholder="10"/></label><div className="profile-form-grid"><label>{language==="ar"?"من تاريخ":language==="en"?"Starts":"Début"}<input type="date" value={newDiscountStart} onChange={e=>setNewDiscountStart(e.target.value)}/></label><label>{language==="ar"?"إلى تاريخ":language==="en"?"Ends":"Fin"}<input type="date" value={newDiscountEnd} onChange={e=>setNewDiscountEnd(e.target.value)}/></label></div><small>{language==="ar"?"التخفيض يطبق على الحجوزات التي تقع تواريخها كاملة داخل مدة العرض. الحد الأقصى 80%.":language==="en"?"Applied only when the full stay falls within the offer dates. Maximum 80%.":"Appliquée uniquement si tout le séjour est compris dans les dates de l’offre. Maximum 80 %."}</small></fieldset>
  <label>Adresse précise (facultatif)<input value={newAddress} onChange={e=>setNewAddress(e.target.value)} placeholder="Rue, numéro, résidence…"/></label><div className="profile-form-grid"><input type="number" min="1" value={newArea} onChange={e=>setNewArea(e.target.value)} placeholder="Surface (m²)"/><input type="number" min="0" value={newBedrooms} onChange={e=>setNewBedrooms(e.target.value)} placeholder="Chambres"/></div>
  <div className="profile-form-grid"><input type="number" min="1" value={newBeds} onChange={e=>setNewBeds(e.target.value)} placeholder="Lits"/><input type="number" min="0" value={newFloor} onChange={e=>setNewFloor(e.target.value)} placeholder="Étage (facultatif)"/></div><div className="profile-form-grid"><input type="number" min="0" value={newBathrooms} onChange={e=>setNewBathrooms(e.target.value)} placeholder="Salles de bain"/><input type="number" min="1" value={newGuests} onChange={e=>setNewGuests(e.target.value)} placeholder="Voyageurs maximum"/></div><fieldset className="listing-amenities"><legend>Équipements et services</legend>{[["Wi-Fi","Wi-Fi"],["Climatisation","Climatisation"],["Chauffage","Chauffage"],["Télévision","Télévision"],["Cuisine équipée","Cuisine équipée"],["Réfrigérateur","Réfrigérateur"],["Lave-linge","Lave-linge"],["Parking gratuit","Parking gratuit"],["Ascenseur","Ascenseur"],["Balcon / terrasse","Balcon / terrasse"],["Piscine","Piscine"],["Jardin","Jardin"],["Vue sur mer","Vue sur mer"],["Vue sur montagne","Vue sur montagne"],["Espace de travail","Espace de travail"],["Détecteur de fumée","Détecteur de fumée"],["Animaux acceptés","Animaux acceptés"],["Adapté aux familles","Adapté aux familles"]].map(([value,label])=><label key={value}><input type="checkbox" checked={newAmenities.includes(value)} onChange={e=>setNewAmenities(old=>e.target.checked?[...old,value]:old.filter(x=>x!==value))}/>{label}</label>)}</fieldset><section className="listing-discount-editor"><legend>Arrivée, départ et conditions</legend><div className="profile-form-grid"><label>Heure d’arrivée<input type="time" value={newCheckIn} onChange={e=>setNewCheckIn(e.target.value)}/></label><label>Heure de départ<input type="time" value={newCheckOut} onChange={e=>setNewCheckOut(e.target.value)}/></label></div><label>Politique d’annulation<select value={newCancellation} onChange={e=>setNewCancellation(e.target.value)}><option value="flexible">Flexible</option><option value="moderate">Modérée</option><option value="strict">Stricte</option></select></label><label>Dépôt de garantie (facultatif)<input type="number" min="0" step="0.01" value={newDeposit} onChange={e=>setNewDeposit(e.target.value)} placeholder="0"/></label><label>Règles du logement<textarea rows="3" maxLength="1500" value={newHouseRules} onChange={e=>setNewHouseRules(e.target.value)} placeholder="Non-fumeur, animaux, fêtes…"/></label></section><div className="profile-form-grid"><label className="listing-image-upload">{imageUploading?"Envoi de la photo…":"Ajouter une photo *"}<input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={uploadListingImage} disabled={imageUploading}/><small>Jusqu’à 10 photos · JPG, PNG ou WEBP · 10 Mo maximum par photo</small></label></div>
  {(newImages.length?newImages:(newImage?[newImage]:[])).map((url,index)=><img key={url} className="listing-image-preview" src={url} alt={`Photo ${index+1} de l’annonce`}/>)}
  <div className="listing-editor-actions"><button type="submit" disabled={saving||imageUploading}>{saving?(editingListingId?"Enregistrement…":"Publication…"):(editingListingId?"Enregistrer les modifications":"Publier l’annonce")}</button>{editingListingId&&<button type="button" className="listing-editor-cancel" onClick={resetListingEditor}>Annuler la modification</button>}</div>
</form>}<section className="lh-listing-results">
  <div className="lh-listing-results-head"><strong>{filteredListings.length} annonce(s)</strong><span>Triées de la plus récente à la plus ancienne</span></div>
  {filteredListings.length?filteredListings.map(x=>{
    const status=String(x.moderation_status||"pending").toLowerCase();
    const rejected=status.includes("reject");
    const published=status==="published";
    const statusText=rejected?"Refusée":published?"En ligne":status.includes("review")?"En cours de vérification":"En attente";
    const cover=x.image||(Array.isArray(x.images)?x.images[0]:"");
    const completeness=[Boolean(x.title),Boolean(x.city),Number(x.price)>0,Boolean(cover),Boolean(x.property_type)].filter(Boolean).length*20;
    return <article className="lh-listing-card" key={x.id}>
      <div className="lh-listing-cover">{cover?<img src={cover} alt={x.title||"Photo du logement"}/>:<span>LOCAHOME</span>}<span className={published?"lh-status-live":rejected?"lh-status-rejected":"lh-status-pending"}>{statusText}</span></div>
      <div className="lh-listing-card-body">
        <div className="lh-listing-card-title"><div><span>{x.property_type||"Location"}{x.city?" · "+x.city:""}</span><h3>{x.title||"Annonce sans titre"}</h3></div><strong>{new Intl.NumberFormat("fr-FR").format(x.price||0)} {x.currency||"MAD"}<small>{({daily:"/ jour",weekly:"/ semaine",monthly:"/ mois",yearly:"/ an"})[x.rental_period]||""}</small></strong></div>
        <div className="lh-listing-card-meta"><span>◷ {listingBookingCounts[x.id]||0} demande(s) / réservation(s)</span><span>Complétude : {completeness}%</span></div>
        <div className="lh-listing-progress"><i style={{width:completeness+"%"}}/></div>
        <div className="lh-listing-card-actions"><button type="button" onClick={()=>editListing(x.id)} disabled={!!actionBusy}>{actionBusy==="edit-"+x.id?"Chargement…":"Modifier l’annonce"}</button><button type="button" className="lh-secondary-action" onClick={()=>setTab("availability")}>Disponibilités</button><button type="button" className="lh-danger-action" onClick={()=>archiveListing(x.id)}>Archiver</button></div>
      </div>
    </article>;
  }):<div className="lh-listings-empty"><strong>{properties.length?"Aucun résultat":"Votre espace commence ici"}</strong><p>{properties.length?"Modifiez les filtres ou la recherche pour retrouver une annonce.":"Publiez votre premier logement pour commencer à recevoir des demandes."}</p>{!properties.length&&<button type="button" className="lh-primary-action" onClick={()=>setShowNew(true)}>＋ Créer ma première annonce</button>}</div>}
</section></>}
      {tab==="bookings"&&<section className="lh-bookings-panel">
        <div className="lh-bookings-heading"><div><h3>{t.bookings}</h3><p>{audience==="host"?"Suivez les demandes reçues et les séjours confirmés.":"Retrouvez vos demandes et l’état de chaque réservation."}</p></div><button type="button" onClick={refreshBookings} disabled={bookingRefreshing}>{bookingRefreshing?"Actualisation…":"↻ Actualiser"}</button></div>
        <div className="account-list">{bookings.filter(x=>audience==="host"||!x.asOwner).length?bookings.filter(x=>audience==="host"||!x.asOwner).map(x=><article key={x.id}><div><strong>{x.property_title||"Séjour réservé"} · {x.check_in} → {x.check_out}</strong><small>{x.asOwner?"Demande reçue":"Votre réservation"} · <span className={"lh-booking-status "+(x.status||"")}>{bookingStatusLabel(x.status)}</span></small>{x.request_message&&<p className="booking-request-details">{x.request_message}</p>}</div><div className="booking-actions"><b>{new Intl.NumberFormat("fr-FR").format(x.total_price||0)} {x.currency||"MAD"}</b>{x.asOwner&&x.status==="pending"&&<><button disabled={!!actionBusy} onClick={()=>manageBooking(x.id,"accept")}>Accepter</button><button className="reject-booking" disabled={!!actionBusy} onClick={()=>manageBooking(x.id,"reject")}>Refuser</button></>}{!x.asOwner&&x.status==="pending"&&<button className="reject-booking" disabled={!!actionBusy} onClick={()=>{if(window.confirm("Annuler cette demande de réservation ?"))manageBooking(x.id,"cancel")}}>Annuler la demande</button>}{x.asOwner&&x.status==="accepted"&&<><button className="reject-booking" disabled={!!actionBusy} onClick={()=>{if(window.confirm("Annuler cette réservation acceptée ?"))manageBooking(x.id,"cancel")}}>Annuler la réservation</button>{x.check_out<=new Date().toISOString().slice(0,10)&&<button disabled={!!actionBusy} onClick={()=>manageBooking(x.id,"complete")}>Marquer comme terminée</button>}</>}</div></article>):<p>Aucune réservation pour le moment.</p>}</div>
      </section>}
    </>}
    </div>
<nav className="lh-mobile-account-nav" aria-label="Navigation principale"><button type="button" onClick={onClose}><span>⌕</span><small>Parcourir</small></button><button type="button" className={tab==="favorites"?"active":""} onClick={()=>setTab("favorites")}><span>♡</span><small>Favoris</small></button><button type="button" className={tab==="bookings"?"active":""} onClick={()=>setTab("bookings")}><span>♧</span><small>Voyages</small></button><button type="button" className={tab==="messages"?"active":""} onClick={()=>setTab("messages")}><span>▢</span><small>Messages</small></button><button type="button" className={["overview","profile"].includes(tab)?"active":""} onClick={()=>setTab("overview")}><span>◎</span><small>Profil</small></button></nav>
  </section></div>;
}
