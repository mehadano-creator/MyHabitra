import { useState } from "react";
import { supabase } from "../supabase";

export default function AuthModal({ onClose, onAuthenticated, language = "fr" }) {
  const copy = {
    fr: { welcome:"BIENVENUE CHEZ LOCAHOME", loginTitle:"Ravi de vous revoir.", signupTitle:"Créez votre espace.", intro:"Connectez-vous pour gérer vos séjours et vos locations.", name:"Nom complet", email:"Adresse e-mail", password:"Mot de passe", namePlaceholder:"Votre nom", passwordPlaceholder:"6 caractères minimum", wait:"Patientez…", login:"Se connecter", signup:"Créer mon compte", noAccount:"Pas encore de compte ?", hasAccount:"Vous avez déjà un compte ?", switchSignup:"S'inscrire", service:"Service indisponible pour le moment.", verify:"Vérifiez votre boîte e-mail pour confirmer votre inscription." },
    en: { welcome:"WELCOME TO LOCAHOME", loginTitle:"Welcome back.", signupTitle:"Create your account.", intro:"Sign in to manage your stays and rentals.", name:"Full name", email:"Email address", password:"Password", namePlaceholder:"Your name", passwordPlaceholder:"At least 6 characters", wait:"Please wait…", login:"Log in", signup:"Create my account", noAccount:"New to LocaHome?", hasAccount:"Already have an account?", switchSignup:"Sign up", service:"Service is temporarily unavailable.", verify:"Check your email to confirm your registration." },
    ar: { welcome:"مرحباً بك في لوكا هوم", loginTitle:"سعداء بعودتك.", signupTitle:"أنشئ حسابك.", intro:"سجّل الدخول لإدارة إقاماتك وإيجاراتك.", name:"الاسم الكامل", email:"البريد الإلكتروني", password:"كلمة المرور", namePlaceholder:"اسمك", passwordPlaceholder:"6 أحرف على الأقل", wait:"يرجى الانتظار…", login:"تسجيل الدخول", signup:"إنشاء حسابي", noAccount:"ليس لديك حساب بعد؟", hasAccount:"لديك حساب بالفعل؟", switchSignup:"إنشاء حساب", service:"الخدمة غير متاحة مؤقتاً.", verify:"تحقق من بريدك الإلكتروني لتأكيد التسجيل." },
  de: { welcome:"WILLKOMMEN BEI LOCAHOME", loginTitle:"Schön, dass Sie wieder da sind.", signupTitle:"Konto erstellen.", intro:"Melden Sie sich an, um Ihre Aufenthalte und Mietangebote zu verwalten.", name:"Vollständiger Name", email:"E-Mail-Adresse", password:"Passwort", namePlaceholder:"Ihr Name", passwordPlaceholder:"Mindestens 6 Zeichen", wait:"Bitte warten…", login:"Anmelden", signup:"Konto erstellen", noAccount:"Neu bei LocaHome?", hasAccount:"Sie haben bereits ein Konto?", switchSignup:"Registrieren", service:"Dienst vorübergehend nicht verfügbar.", verify:"Bitte bestätigen Sie Ihre Registrierung per E-Mail." },
  es: { welcome:"TE DAMOS LA BIENVENIDA A LOCAHOME", loginTitle:"Qué bueno verte de nuevo.", signupTitle:"Crea tu cuenta.", intro:"Inicia sesión para gestionar tus estancias y alquileres.", name:"Nombre completo", email:"Correo electrónico", password:"Contraseña", namePlaceholder:"Tu nombre", passwordPlaceholder:"Mínimo 6 caracteres", wait:"Espera…", login:"Iniciar sesión", signup:"Crear cuenta", noAccount:"¿Aún no tienes cuenta?", hasAccount:"¿Ya tienes una cuenta?", switchSignup:"Registrarse", service:"Servicio no disponible temporalmente.", verify:"Revisa tu correo para confirmar el registro." },
  it: { welcome:"BENVENUTO SU LOCAHOME", loginTitle:"Bentornato.", signupTitle:"Crea il tuo account.", intro:"Accedi per gestire soggiorni e affitti.", name:"Nome completo", email:"Indirizzo e-mail", password:"Password", namePlaceholder:"Il tuo nome", passwordPlaceholder:"Almeno 6 caratteri", wait:"Attendi…", login:"Accedi", signup:"Crea account", noAccount:"Non hai ancora un account?", hasAccount:"Hai già un account?", switchSignup:"Registrati", service:"Servizio temporaneamente non disponibile.", verify:"Controlla la tua e-mail per confermare la registrazione." }
  };
  const t = copy[language] || copy.fr;
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (!supabase) return setMessage(t.service);
    setBusy(true); setMessage("");
    try {
      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        onAuthenticated?.(data.user);
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: name.trim(), country: "Morocco" } }
        });
        if (error) throw error;
        if (data.session) onAuthenticated?.(data.user);
        else setMessage(t.verify);
      }
    } catch (error) { setMessage(error.message || "Une erreur est survenue."); }
    finally { setBusy(false); }
  }
  return <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button className="modal-close" onClick={onClose} aria-label="Fermer">×</button>
      <img src="/locahome-mark.svg" alt="" />
      <span className="eyebrow">{t.welcome}</span>
      <h2 id="auth-title">{mode === "login" ? t.loginTitle : t.signupTitle}</h2>
      <p>{t.intro}</p>
      <form onSubmit={submit}>
        {mode === "signup" && <label>{t.name}<input required value={name} onChange={e=>setName(e.target.value)} placeholder={t.namePlaceholder} /></label>}
        <label>{t.email}<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.com" /></label>
        <label>{t.password}<input type="password" required minLength={6} autoComplete={mode==="login"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder={t.passwordPlaceholder} /></label>
        {message && <div className="auth-message">{message}</div>}
        <button className="auth-submit" disabled={busy}>{busy ? t.wait : mode==="login" ? t.login : t.signup}</button>
      </form>
      <div className="auth-switch">{mode==="login"?t.noAccount:t.hasAccount} <button onClick={()=>{setMode(mode==="login"?"signup":"login");setMessage("");}}>{mode==="login"?t.switchSignup:t.login}</button></div>
    </section>
  </div>;
}
