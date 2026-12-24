import { Component } from "react";

const errorMessages = {
  fr: {
    title: "LocaHome rencontre un problème",
    description: "Une erreur inattendue a interrompu l’affichage. Rechargez la page pour réessayer.",
    retry: "Recharger l’application",
    diagnostic: "Diagnostic technique"
  },
  en: {
    title: "LocaHome ran into a problem",
    description: "An unexpected error interrupted the page. Reload to try again.",
    retry: "Reload the app",
    diagnostic: "Technical diagnostics"
  },
  ar: {
    title: "حدثت مشكلة في LocaHome",
    description: "أوقف خطأ غير متوقع عرض الصفحة. أعد تحميلها للمحاولة مجدداً.",
    retry: "إعادة تحميل التطبيق",
    diagnostic: "التشخيص التقني"
  },
  de: {
    title: "LocaHome hat ein Problem festgestellt",
    description: "Ein unerwarteter Fehler hat die Seite unterbrochen. Laden Sie die Seite erneut.",
    retry: "App neu laden",
    diagnostic: "Technische Diagnose"
  },
  es: {
    title: "LocaHome ha encontrado un problema",
    description: "Un error inesperado ha interrumpido la página. Vuelve a cargarla para intentarlo de nuevo.",
    retry: "Volver a cargar la aplicación",
    diagnostic: "Diagnóstico técnico"
  },
  it: {
    title: "LocaHome ha riscontrato un problema",
    description: "Un errore imprevisto ha interrotto la pagina. Ricaricala per riprovare.",
    retry: "Ricarica l’app",
    diagnostic: "Diagnostica tecnica"
  }
};

export default class AppErrorBoundary extends Component {
  state = { hasError: false, errorMessage: "", componentStack: "" };

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message ?? String(error)
    };
  }

  componentDidCatch(error, info) {
    console.error("LocaHome render failure:", error, info.componentStack);
    this.setState({
      errorMessage: error?.message ?? String(error),
      componentStack: info.componentStack ?? ""
    });
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    const documentLanguage = document.documentElement.lang || "fr";
    const lang = documentLanguage.split("-")[0].toLowerCase();
    const messages = errorMessages[lang] || errorMessages.fr;

    return (
      <main
        className="app-error-boundary"
        lang={documentLanguage}
        dir={lang === "ar" ? "rtl" : "ltr"}
      >
        <section className="app-error-boundary__card" role="alert">
          <h1>{messages.title}</h1>
          <p>{messages.description}</p>
          <details className="app-error-boundary__diagnostics">
            <summary>{messages.diagnostic}</summary>
            <pre>{this.state.errorMessage}</pre>
            <pre>{this.state.componentStack}</pre>
          </details>
          <button
            className="app-error-boundary__button"
            type="button"
            onClick={() => window.location.reload()}
          >
            {messages.retry}
          </button>
        </section>
      </main>
    );
  }
}
