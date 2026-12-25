import { useState } from "react";
import { supabase } from "../supabase";

export default function AuthModal({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (!supabase) return setMessage("Service indisponible pour le moment.");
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
        else setMessage("Vérifiez votre boîte e-mail pour confirmer votre inscription.");
      }
    } catch (error) { setMessage(error.message || "Une erreur est survenue."); }
    finally { setBusy(false); }
  }
  return <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button className="modal-close" onClick={onClose} aria-label="Fermer">×</button>
      <img src="/locahome-mark.svg" alt="" />
      <span className="eyebrow">BIENVENUE CHEZ LOCAHOME</span>
      <h2 id="auth-title">{mode === "login" ? "Ravi de vous revoir." : "Créez votre espace."}</h2>
      <p>Connectez-vous pour gérer vos séjours et vos locations.</p>
      <form onSubmit={submit}>
        {mode === "signup" && <label>Nom complet<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Votre nom" /></label>}
        <label>Adresse e-mail<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.com" /></label>
        <label>Mot de passe<input type="password" required minLength={6} autoComplete={mode==="login"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="6 caractères minimum" /></label>
        {message && <div className="auth-message">{message}</div>}
        <button className="auth-submit" disabled={busy}>{busy ? "Patientez…" : mode==="login" ? "Se connecter" : "Créer mon compte"}</button>
      </form>
      <div className="auth-switch">{mode==="login"?"Pas encore de compte ?":"Vous avez déjà un compte ?"} <button onClick={()=>{setMode(mode==="login"?"signup":"login");setMessage("");}}>{mode==="login"?"S'inscrire":"Se connecter"}</button></div>
    </section>
  </div>;
}
