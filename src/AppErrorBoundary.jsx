import { Component } from "react";

const errorMessages = {
  fr: {
    title: "LocaHome rencontre un problème",
    description: "Une erreur inattendue a interrompu l’affichage. Rechargez la page pour réessayer.",
    retry: "Recharger l’application"
  },
  en: {
    title: "LocaHome ran into a problem",
    description: "An unexpected error interrupted the page. Reload to try again.",
    retry: "Reload the app"
  },
  ar: {
    title: "حدثت مشكلة في LocaHome",
    description: "أوقف خطأ غير متوقع عرض الصفحة. أعد تحميلها للمحاولة مجدداً.",
    retry: "إعادة تحميل التطبيق"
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

    if (import.meta.env.DEV) {
      console.error("LocaHome development diagnostics:", {
        message: error?.message ?? String(error),
        stack: error?.stack,
        componentStack: info.componentStack
      });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    const lang = document.documentElement.lang;
    const messages = errorMessages[lang] || errorMessages.fr;

    return (
      <main
        className="app-error-boundary"
        lang={lang}
        dir={lang === "ar" ? "rtl" : "ltr"}
      >
        <section className="app-error-boundary__card" role="alert">
          <h1>{messages.title}</h1>
          <p>{messages.description}</p>
          {import.meta.env.DEV && (
            <details className="app-error-boundary__diagnostics">
              <summary>Diagnostic technique</summary>
              <pre>{this.state.errorMessage}</pre>
              <pre>{this.state.componentStack}</pre>
            </details>
          )}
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
