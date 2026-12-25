import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "./supabase";
import de from "./translations/de.js";
import es from "./translations/es.js";
import it from "./translations/it.js";
import HotelMarketplace from "./HotelMarketplace.jsx";
import TripsMarketplace from "./TripsMarketplace.jsx";
import HostSettings from "./HostSettings.jsx";
import HotelOwnerDashboard from "./HotelOwnerDashboard.jsx";
import HotelGuestBookings from "./HotelGuestBookings.jsx";
import BookingPaymentButton from "./BookingPaymentButton.jsx";
import PaymentReturnNotice from "./PaymentReturnNotice.jsx";
import { BookingSummaryButton, OwnerEarningsPanel } from "./BookingFinanceTools.jsx";
import PublicProfilePage from "./PublicProfilePage.jsx";
import MoroccoMapPicker from "./MoroccoMapPicker.jsx";
import SearchResultsMap from "./SearchResultsMap.jsx";
import LegalCenter from "./LegalCenter.jsx";
import dashboardHero from "./assets/hero.png";
import "./App.css";
import "./locahome-booking-journey.css";

const PROPERTY_SELECT_FIELDS = "id, title, city, type, price, area, bedrooms, bathrooms, max_guests, image, description, created_at, owner_id, currency, country, property_type, images, rental_period, availability_start, availability_end, check_in_time, check_out_time, availability_status, moderation_status, is_verified, amenities, updated_at, owner_archived_at, location_verified";
const SUPPORTED_CURRENCIES = [
  "AED", "AFN", "AMD", "ARS", "AUD", "AZN", "BDT", "BGN", "BHD", "BIF",
  "BOB", "BRL", "BWP", "BYN", "CAD", "CDF", "CHF", "CLP", "CNY", "COP",
  "CRC", "CZK", "DKK", "DOP", "DZD", "EGP", "ETB", "EUR", "GBP", "GEL",
  "GHS", "GTQ", "HKD", "HNL", "HUF", "IDR", "ILS", "INR", "IQD", "ISK",
  "JMD", "JOD", "JPY", "KES", "KHR", "KRW", "KWD", "KZT", "LAK", "LKR",
  "MAD", "MKD", "MMK", "MNT", "MUR", "MVR", "MXN", "MYR", "MZN", "NGN",
  "NIO", "NOK", "NPR", "NZD", "OMR", "PAB", "PEN", "PHP", "PKR", "PLN",
  "PYG", "QAR", "RON", "RSD", "RUB", "RWF", "SAR", "SEK", "SGD", "THB",
  "TND", "TRY", "TTD", "TWD", "TZS", "UAH", "UGX", "USD", "UYU", "VND",
  "XAF", "XOF", "ZAR", "ZMW", "ZWG"
];
const COUNTRY_CURRENCY = {
  Morocco: "MAD", France: "EUR", Germany: "EUR", Spain: "EUR", Italy: "EUR",
  Portugal: "EUR", Netherlands: "EUR", Belgium: "EUR", Austria: "EUR",
  Ireland: "EUR", Greece: "EUR", Finland: "EUR", Luxembourg: "EUR",
  "United States": "USD", "United States of America": "USD",
  "United Kingdom": "GBP", Canada: "CAD", Australia: "AUD", "New Zealand": "NZD",
  Switzerland: "CHF", Japan: "JPY", China: "CNY", India: "INR",
  "United Arab Emirates": "AED", "Saudi Arabia": "SAR", Qatar: "QAR",
  Kuwait: "KWD", Bahrain: "BHD", Oman: "OMR", Egypt: "EGP",
  "South Africa": "ZAR", Nigeria: "NGN", Kenya: "KES", Ghana: "GHS",
  Senegal: "XOF", "Côte d’Ivoire": "XOF", "Ivory Coast": "XOF",
  Cameroon: "XAF", Tunisia: "TND", Algeria: "DZD", Turkey: "TRY",
  Singapore: "SGD", Malaysia: "MYR", Thailand: "THB", Indonesia: "IDR",
  Philippines: "PHP", Vietnam: "VND", Mexico: "MXN", Brazil: "BRL",
  Argentina: "ARS", Chile: "CLP", Colombia: "COP", Peru: "PEN",
  Poland: "PLN", Sweden: "SEK", Norway: "NOK", Denmark: "DKK",
  "Czechia": "CZK", "Czech Republic": "CZK", Hungary: "HUF", Romania: "RON",
  Ukraine: "UAH", Israel: "ILS", Pakistan: "PKR", Bangladesh: "BDT",
  Nepal: "NPR", Iraq: "IQD", Jordan: "JOD",
  Afghanistan: "AFN", Armenia: "AMD", Azerbaijan: "AZN", Bulgaria: "BGN",
  Bolivia: "BOB", Botswana: "BWP", Belarus: "BYN", Burundi: "BIF",
  "Democratic Republic of the Congo": "CDF", "Costa Rica": "CRC",
  "Dominican Republic": "DOP", Ethiopia: "ETB", Georgia: "GEL",
  Guatemala: "GTQ", Honduras: "HNL", Iceland: "ISK", Jamaica: "JMD",
  Cambodia: "KHR", Kazakhstan: "KZT", Laos: "LAK", "Sri Lanka": "LKR",
  "North Macedonia": "MKD", Myanmar: "MMK", Mongolia: "MNT",
  Mauritius: "MUR", Maldives: "MVR", Mozambique: "MZN", Nicaragua: "NIO",
  Panama: "PAB", Paraguay: "PYG", Serbia: "RSD", Russia: "RUB",
  Rwanda: "RWF", "Trinidad and Tobago": "TTD", Uruguay: "UYU",
  Zambia: "ZMW", Zimbabwe: "ZWG"
};
const normalizeCountryName = (value) => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim()
  .toLocaleLowerCase();

const COUNTRY_CURRENCY_ALIASES = {
  Maroc: "MAD",
  "المغرب": "MAD",
  "الامارات العربية المتحدة": "AED",
  "الإمارات العربية المتحدة": "AED",
  "Emirats arabes unis": "AED",
  "Etats-Unis": "USD",
  "Etats-Unis d'Amerique": "USD",
  "Royaume-Uni": "GBP",
  "Grande-Bretagne": "GBP",
  "Nouvelle-Zelande": "NZD",
  "Coree du Sud": "KRW",
  "Afrique du Sud": "ZAR",
  "Cote d'Ivoire": "XOF",
  "Côte d’Ivoire": "XOF",
  "Republique tcheque": "CZK",
  "Pays-Bas": "EUR",
  "Arabie saoudite": "SAR",
  "السعودية": "SAR",
  "قطر": "QAR",
  "الكويت": "KWD",
  "البحرين": "BHD",
  "عمان": "OMR",
  "مصر": "EGP",
  "الجزائر": "DZD",
  "تونس": "TND",
  "فرنسا": "EUR",
  "اسبانيا": "EUR",
  "إسبانيا": "EUR",
  "ألمانيا": "EUR",
  "المانيا": "EUR",
  "إيطاليا": "EUR",
  "ايطاليا": "EUR",
  "البرتغال": "EUR",
  "كندا": "CAD",
  "استراليا": "AUD",
  "أستراليا": "AUD",
  "اليابان": "JPY",
  "الصين": "CNY",
  "الهند": "INR",
  "الولايات المتحدة": "USD",
  "بريطانيا": "GBP"
};

const NORMALIZED_COUNTRY_CURRENCY = Object.fromEntries(
  Object.entries({ ...COUNTRY_CURRENCY, ...COUNTRY_CURRENCY_ALIASES })
    .map(([country, currency]) => [normalizeCountryName(country), currency])
);

function getCurrencyForCountry(country) {
  // Morocco is LocaHome's default launch market; use MAD when a profile has no country.
  return NORMALIZED_COUNTRY_CURRENCY[normalizeCountryName(country)] || "MAD";
}

const translations = {
  fr: {
    home: "Accueil", explore: "Explorer", hotelsNav: "Hôtels", manage: "Gestion",
    ai: "LocaHome AI", favorites: "Favoris", add: "Ajouter un bien",
    categoriesNav: "Catégories",
    openMenu: "Ouvrir le menu", closeMenu: "Fermer le menu",
    eyebrow: "VOTRE UNIVERS IMMOBILIER",
    heroTitle: "Trouvez votre espace.",
    heroSub: "Construisez votre avenir.",
    heroDesc: "Découvrez des biens, gérez votre immobilier et trouvez votre prochain chez-vous avec LocaHome.",
    exploreBtn: "Explorer les biens", listBtn: "Publier votre bien",
    slogan: "Contrôlez votre séjour",
    heroSearchTitle: "Trouvez votre prochain chez-vous",
    heroLocation: "Ville ou destination",
    heroBudget: "Budget maximum",
    heroSearchButton: "Rechercher",
    discoverAction: "Découvrir les biens",
    manageAction: "Gérer mes biens",
    aiAction: "Découvrir LocaHome AI",
    welcome: "Bienvenue chez LocaHome",
    discover: "DÉCOUVREZ VOTRE PROCHAIN CHEZ-VOUS",
    featuredTitle: "Biens à la une",
    featuredDesc: "Une sélection issue des annonces publiées sur LocaHome.",
    featuredEmpty: "Aucune annonce publiée pour le moment. Les nouvelles annonces apparaîtront ici.",
    journeyEyebrow: "VOTRE PROJET IMMOBILIER",
    journeyTitle: "Un espace pour chaque étape de votre projet.",
    rentPathwayTitle: "Louer un bien",
    rentPathwayDesc: "Choisissez parmi les locations à la journée, à la semaine, au mois ou à l'année.",
    rentPathwayAction: "Parcourir les locations",
    servicesPathwayTitle: "Services immobiliers",
    servicesPathwayDesc: "Les prestataires peuvent présenter leur profil et gérer leur activité depuis leur espace personnel.",
    servicesPathwayAction: "Espace professionnel",
    yourFavorites: "Vos favoris", properties: "Explorer les biens",
    propertyDesc: "Trouvez un bien qui vous ressemble.",
    search: "Rechercher par ville ou type de bien...",
    browseCategories: "Explorer par catégorie",
    whyTitle: "L’immobilier, à votre façon",
    whyDesc: "Des outils clairs pour explorer, comparer et gérer votre parcours immobilier.",
    whyLiveTitle: "Des annonces réelles",
    whyLiveDesc: "Les biens affichés proviennent des annonces publiées dans la base LocaHome.",
    whyToolsTitle: "Tout au même endroit",
    whyToolsDesc: "Recherche avancée, favoris, profil, messagerie et assistant réunis dans un espace unique.",
    whyMarketsTitle: "Un marché, une expérience fluide",
    whyMarketsDesc: "Une expérience de location internationale, adaptée aux destinations et aux marchés locaux.",
    propertiesLoadError: "Impossible de charger les annonces : ",
    listingsNotConfigured: "Connectez Supabase pour afficher les annonces réelles.",
    noImage: "Aucune photo fournie",
    addFavoriteLabel: "Ajouter aux favoris",
    removeFavoriteLabel: "Retirer des favoris",
    all: "Tous les biens", rent: "À louer",
    showAll: "Tout afficher", loading: "Chargement des biens...",
    beds: "Chambres", baths: "Salles de bain",
    view: "Voir les détails", noProperties: "Aucun bien trouvé",
    noPropertiesDesc: "Essayez une autre recherche.",
    reset: "Réinitialiser la recherche",
    dashboard: "Contrôlez votre séjour",
    dashboardSubtitle: "Retrouvez vos séjours, vos demandes et vos échanges en un seul endroit.",
    dashboardNavigation: "Navigation du tableau de bord",
    upcomingAndActive: "Séjours à venir et en cours",
    upcomingStays: "À venir",
    activeStays: "En cours",
    bookingRequests: "Demandes de réservation",
    noActiveStays: "Aucun séjour actif ou à venir.",
    noBookingRequests: "Aucune demande en attente.",
    messagesAndNotifications: "Messages",
    myBookings: "Mes réservations",
    profileSettings: "Profil et paramètres",
    listed: "Biens publiés", saved: "Favoris enregistrés",
    contacts: "Demandes de contact", myProperties: "Biens disponibles",
    delete: "Supprimer", viewShort: "Voir",
    assistant: "ASSISTANT IMMOBILIER INTELLIGENT",
    meetAI: "Découvrez LocaHome AI",
    aiDesc: "Un assistant immobilier à règles transparentes, sans fournisseur de modèle externe configuré.",
    coming: "EXPÉRIENCE IA BIENTÔT DISPONIBLE",
    aiRuleNotice: "Assistant basé sur des règles. Aucun modèle d'IA externe n'est connecté.",
    aiWelcome: "Bonjour ! Je peux rechercher dans les annonces publiées, comparer des biens réels, produire une estimation indicative à partir d'annonces comparables ou expliquer les démarches immobilières.",
    aiSuggestions: "Que souhaitez-vous faire ?",
    aiPlaceholder: "Posez une question sur l'immobilier…",
    aiSend: "Envoyer",
    aiBudgetPrompt: "Trouver des biens dans mon budget",
    aiCityPrompt: "Recommander des biens dans une ville",
    aiComparePrompt: "Comparer des biens sélectionnés",
    aiEstimatePrompt: "Estimer un prix de location",
    aiProcedurePrompt: "Expliquer les démarches immobilières",
    aiBudgetTitle: "Recherche selon votre budget",
    aiCityTitle: "Rechercher dans une ville",
    aiCompareTitle: "Comparer des annonces publiées",
    aiEstimateTitle: "Estimation immobilière indicative",
    aiBudgetInstruction: "Choisissez un budget maximum et sa devise. Seules les annonces Supabase correspondantes seront affichées.",
    aiCityInstruction: "Saisissez une ville pour rechercher parmi les annonces publiées.",
    aiCompareInstruction: "Sélectionnez au moins deux biens publiés. La comparaison utilise leurs données enregistrées.",
    aiEstimateInstruction: "Indiquez la ville, le type d'annonce, la surface et la devise. Le calcul utilise les annonces comparables enregistrées.",
    aiBudgetAmount: "Budget maximum",
    aiBudgetInvalid: "Saisissez un budget maximum valide, supérieur à zéro.",
    aiSelectCity: "Ville",
    aiCityRequired: "Saisissez une ville pour continuer.",
    aiTargetArea: "Surface à estimer (m²)",
    aiAreaInvalid: "Saisissez une surface valide, supérieure à zéro.",
    aiFindListings: "Rechercher les biens",
    aiCompareSelected: "Comparer la sélection",
    aiEstimateAction: "Calculer une estimation",
    aiNeedTwoProperties: "Sélectionnez au moins deux biens publiés pour les comparer.",
    aiNoLiveListings: "Aucune annonce réelle de Supabase n'est actuellement disponible. Les exemples de démonstration ne sont pas utilisés par l'assistant.",
    aiNoBudgetMatches: "Aucune annonce réelle ne correspond à ce budget et à cette devise.",
    aiNoCityMatches: "Aucune annonce réelle n'a été trouvée dans cette ville.",
    aiDataUnavailable: "La base de données Supabase n'est pas configurée; je ne peux pas fournir de recommandations immobilières réelles.",
    aiSearchError: "La recherche Supabase a échoué : ",
    aiBudgetResults: "Annonces réelles correspondant au budget : ",
    aiCityResults: "Annonces réelles trouvées dans la ville : ",
    aiViewProperty: "Voir le bien",
    aiCompareResults: "Comparaison des annonces publiées sélectionnées.",
    aiLocation: "Emplacement",
    aiEstimateComputed: "Estimation indicative calculée à partir des annonces comparables disponibles.",
    aiEstimateRange: "Fourchette indicative",
    aiEstimateBasis: "Fourchette calculée à partir des prix minimum et maximum au m² de {count} annonces correspondantes, pour {area} m² à {city}.",
    aiEstimateNoComparables: "Il faut au moins deux annonces réelles de même ville, type d'annonce et devise pour calculer une fourchette indicative.",
    aiEstimateDisclaimer: "Cette estimation est indicative, non officielle et ne constitue pas une expertise ni un conseil financier.",
    aiProcedureResponse: "Pour louer : 1) définissez la durée, le budget et les critères du logement; 2) vérifiez l'identité du propriétaire et les informations du bien; 3) visitez le logement ou demandez une visite vidéo; 4) lisez le contrat, le dépôt de garantie et les conditions d'annulation avant de signer; 5) conservez une copie du contrat et des preuves de paiement.",
    aiUnsupported: "Je fonctionne avec des règles transparentes, pas avec un modèle de langage connecté. Essayez l'une des actions proposées ou posez une question sur les démarches immobilières.",
    openAssistant: "Ouvrir LocaHome AI",
    footerExplore: "Explorer",
    footerManage: "Espace personnel",
    footerContact: "Support LocaHome",
    footerContactDesc: "Notre équipe est à votre écoute pour vous aider.",
    supportNav: "Support", supportTitle: "Besoin d’aide ? Nous sommes là.",
    supportDesc: "Une question sur une réservation, une annonce ou votre compte ? Contactez directement l’équipe LocaHome.",
    supportPhone: "Appelez notre équipe", supportEmail: "Écrivez-nous",
    supportAvailability: "Assistance LocaHome",
    supportCenterTitle: "Centre d’assistance",
    supportTicketIntro: "Envoyez une demande privée et suivez la réponse de notre équipe depuis votre compte.",
    supportCategory: "Sujet de la demande", supportSubject: "Objet", supportMessage: "Décrivez votre problème",
    supportSend: "Envoyer la demande", supportSending: "Envoi…", supportSent: "Votre demande a été envoyée.",
    supportHistory: "Mes demandes", supportNoTickets: "Aucune demande pour le moment.",
    supportStatusOpen: "Ouverte", supportStatusAnswered: "Réponse reçue", supportStatusClosed: "Clôturée",
    supportReply: "Réponse de LocaHome", supportAdminInbox: "Demandes clients", supportAdminReply: "Répondre",
    supportReplyPlaceholder: "Votre réponse…", supportReplySent: "Réponse enregistrée.", supportLoadError: "Impossible de charger le support : ",
    supportCategoryBooking: "Réservation", supportCategoryProperty: "Location / annonce", supportCategoryHotel: "Hôtel / riad",
    supportCategoryAccount: "Compte", supportCategoryPayment: "Paiement", supportCategorySafety: "Sécurité", supportCategoryOther: "Autre",
    footerBrowseListings: "Parcourir les annonces",
    footerMessages: "Ouvrir mes messages",
    footerLanguage: "Langue",
    footerRights: "Tous droits réservés.",
    rights: "Tous droits réservés.",
    details: "Détails du bien", savedFavorite: "♥ Ajouté aux favoris",
    addFavorite: "♡ Ajouter aux favoris",
    propertyPage: "Détail du bien",
    backToListings: "Retour aux annonces",
    detailLoading: "Chargement de l'annonce…",
    tryAgain: "Réessayer",
    detailNotFound: "Cette annonce n'existe pas ou n'est plus disponible.",
    detailLoadError: "Impossible de charger cette annonce : ",
    detailDataUnavailable: "Connectez Supabase pour afficher cette annonce.",
    overview: "À propos de ce bien",
    gallery: "Photos du bien",
    openFullscreen: "Afficher la photo en plein écran",
    previousPhoto: "Photo précédente",
    nextPhoto: "Photo suivante",
    closeGallery: "Fermer la galerie",
    shareProperty: "Partager l'annonce",
    copyLink: "Copier le lien",
    linkCopied: "Lien copié.",
    linkCopyError: "Impossible de copier le lien : ",
    shareError: "Le partage a échoué : ",
    shareSuccess: "Lien partagé.",
    copyUnavailable: "Le navigateur n'a pas pu copier le lien.",
    map: "Emplacement",
    mapUnavailable: "Aucune coordonnée vérifiée n'est disponible pour cette annonce. La carte n'est pas affichée afin de ne pas supposer l'emplacement exact.",
    mapVerified: "Emplacement vérifié indiqué pour cette annonce.",
    similarProperties: "Biens similaires",
    noSimilarProperties: "Aucun autre bien similaire n'est actuellement disponible.",
    noDescription: "Aucune description n'a été fournie.",
    imageList: "Liens des photos supplémentaires (un lien par ligne, facultatif)",
    imageListHint: "Les liens doivent être des URL HTTP ou HTTPS. La première photo sert d'image principale.",
    invalidGalleryUrl: "Vérifiez les liens des photos : seuls les liens HTTP ou HTTPS sont acceptés.",
    addPhotos: "Ajouter des photos",
    photoRequirements: "JPEG, PNG ou WebP · 10 Mo maximum par photo · 12 photos maximum",
    photoCount: "Photos sélectionnées",
    coverPhoto: "Couverture",
    addPhotoByUrl: "Ajouter une photo par lien",
    photoUrlPlaceholder: "https://exemple.com/photo.jpg",
    addPhotoUrl: "Ajouter le lien",
    photoUrlInvalid: "Saisissez une URL d'image HTTP ou HTTPS valide.",
    unsupportedImage: "Choisissez une image JPEG, PNG ou WebP.",
    imageTooLarge: "Chaque photo doit faire 10 Mo maximum.",
    maxPhotosReached: "Vous pouvez ajouter jusqu'à 12 photos.",
    removePhoto: "Supprimer cette photo",
    makeCover: "Choisir comme photo de couverture",
    movePhotoEarlier: "Déplacer la photo vers la gauche",
    movePhotoLater: "Déplacer la photo vers la droite",
    editProperty: "Modifier le logement",
    updateProperty: "Enregistrer les modifications",
    savingProperty: "Enregistrement…",
    propertySaveError: "Impossible d'enregistrer le logement : ",
    photoUploadError: "Impossible de téléverser la photo : ",
    photoCleanupWarning: "Les nouvelles photos inutilisées n'ont pas pu être supprimées : ",
    conversationProfilesError: "Impossible de charger les photos de profil des conversations : ",
    marketplace: "ESPACE LOCAHOME",
    authEyebrow: "VOTRE ESPACE LOCAHOME",
    addTitle: "Ajouter un bien immobilier",
    title: "Titre du bien", city: "Ville", listing: "Type d'annonce",
    price: "Prix", area: "Surface (m²)",
    bedrooms: "Chambres", bathrooms: "Salles de bain",
    advancedFilters: "Filtres avancés",
    clearAllFilters: "Effacer tous les filtres",
    allOptions: "Tous",
    unspecified: "Non précisé",
    listingPurpose: "Type d'annonce",
    propertyType: "Type de bien",
    propertyTypeNames: {
      Apartment: "Appartement",
      House: "Maison",
      Villa: "Villa",
      Studio: "Studio",
      Other: "Autre"
    },
    minimumPrice: "Prix minimum",
    maximumPrice: "Prix maximum",
    minimumArea: "Surface minimum (m²)",
    maximumArea: "Surface maximum (m²)",
    minimumBedrooms: "Chambres minimum",
    minimumBathrooms: "Salles de bain minimum",
    sortBy: "Trier par",
    newestFirst: "Plus récents",
    priceAscending: "Prix croissant",
    priceDescending: "Prix décroissant",
    matchingProperties: "biens correspondants",
    searchingProperties: "Recherche des biens…",
    searchError: "Impossible de rechercher les biens : ",
    invalidRange: "La valeur minimale ne peut pas dépasser la valeur maximale.",
    currencyPriceHint: "Les prix utilisent la devise et la période de chaque annonce; les devises et périodes différentes sont triées séparément. Choisissez un type d'annonce pour limiter la recherche à une même période.",
    image: "Lien de l'image (facultatif)", imagePlaceholder: "Lien de l'image",
    description: "Description", publish: "Publier le bien",
    confirmDelete: "Voulez-vous vraiment supprimer ce bien ?",
    listingDeleteConfirm: "Supprimer définitivement cette annonce ? Cette action est irréversible.",
    listingDeleting: "Suppression…",
    listingDeleteError: "Impossible de supprimer cette annonce : ",
    listingHasBookings: "Suppression définitive impossible : cette annonce est liée à des réservations.",
    listingArchiveConfirm: "Cette annonce possède un historique de réservation. La retirer de vos annonces actives tout en conservant les réservations ?",
    listingArchivedNotice: "Annonce archivée. Son historique de réservation est conservé.",
    listingRestoredNotice: "Annonce restaurée dans vos annonces actives.",
    archivedListings: "Annonces archivées",
    restoreListing: "Restaurer",
    publishError: "Impossible de publier : ",
    deleteError: "Erreur : ",
    demoMode: "Mode démo : vérifiez la connexion à la base de données.",
    rentType: "Location",
    dailyRental: "Location à la journée",
    weeklyRental: "Location à la semaine",
    monthlyRental: "Location au mois",
    yearlyRental: "Location à l'année",
    rentalPeriod: "Période de location",
    rentalPeriods: {
      daily: "Jour", weekly: "Semaine", monthly: "Mois", yearly: "Année"
    },
    rentalPeriodSuffixes: {
      daily: "jour", weekly: "semaine", monthly: "mois", yearly: "an"
    },
    availability: "Disponibilités",
    availableFrom: "Disponible à partir du",
    availableUntil: "Disponible jusqu'au",
    checkIn: "Arrivée à partir de",
    checkOut: "Départ avant",
    invalidAvailabilityDates: "La date de fin doit être égale ou postérieure à la date de début.",
    available: "Disponible",
    currentlyRented: "Actuellement loué",
    temporarilyUnavailable: "Disponibilité non confirmée",
    nextAvailable: "Prochaine disponibilité",
    availabilityCalendar: "Calendrier des disponibilités",
    occupied: "Occupé",
    availableDate: "Disponible",
    unknownAvailability: "Disponibilité non confirmée",
    previousMonth: "Mois précédent",
    nextMonth: "Mois suivant",
    loadingAvailability: "Chargement des disponibilités…",
    availabilityLoadError: "Impossible de charger le calendrier : ",
    availabilitySaveError: "Impossible d'enregistrer la disponibilité : ",
    availabilityStatus: "Statut de disponibilité",
    addOccupancy: "Bloquer des dates",
    rentalStart: "Indisponible à partir du",
    rentalEnd: "Indisponible jusqu’au",
    savePeriod: "Enregistrer les dates bloquées",
    editPeriod: "Modifier",
    cancelPeriod: "Annuler la période",
    cancelPeriodConfirm: "Supprimer cette période d’indisponibilité ?",
    occupancyOverlap: "Cette période chevauche une autre période déjà confirmée.",
    noOccupancyPeriods: "Aucune période d’indisponibilité enregistrée.",
    availabilityDataUnavailable: "Connectez Supabase pour gérer les disponibilités.",
    login: "Connexion", signup: "Créer un compte",
    logout: "Déconnexion", email: "Adresse e-mail",
    password: "Mot de passe", noAccount: "Pas encore de compte ?",
    authUnavailable: "Le service d'authentification est indisponible.",
    passwordTooShort: "Le mot de passe doit contenir au moins 6 caractères.",
    forgotPassword: "Mot de passe oublié ?",
    resetPasswordTitle: "Réinitialiser votre mot de passe",
    newPassword: "Nouveau mot de passe",
    confirmPassword: "Confirmer le mot de passe",
    passwordMismatch: "Les mots de passe ne correspondent pas.",
    sendResetLink: "Envoyer le lien",
    passwordResetSent: "Si cette adresse est associée à un compte, un lien de réinitialisation vient d'être envoyé.",
    passwordUpdated: "Votre mot de passe a été modifié. Vous pouvez fermer cette fenêtre.",
    passwordRecoveryExpired: "Ce lien est invalide ou a expiré. Demandez-en un nouveau.",
    updatePassword: "Enregistrer le nouveau mot de passe",
    haveAccount: "Déjà un compte ?", loginTitle: "Bienvenue",
    signupTitle: "Créer votre compte LocaHome",
    loginButton: "Se connecter", signupButton: "Créer mon compte",
    authError: "Une erreur est survenue : ",
    authEmailRateLimited: "Le service d'e-mail a atteint sa limite d'envoi. Réessayez plus tard ou contactez l'assistance.",
    checkEmail: "Vérifiez votre e-mail pour confirmer votre inscription.",
    accountRequired: "Connectez-vous pour publier un bien.",
    accountWelcome: "Connecté en tant que",
    close: "Fermer",
    profile: "Profil",
    myProfile: "Mon profil",
    editProfile: "Modifier le profil",
    saveProfile: "Enregistrer le profil",
    savingProfile: "Enregistrement…",
    profileSaved: "Profil enregistré.",
    profileLoadError: "Impossible de charger le profil : ",
    profileSaveError: "Impossible d'enregistrer le profil : ",
    invalidAvatar: "Saisissez une URL de photo HTTP ou HTTPS valide.",
    notSet: "Non renseigné",
    profileName: "Nom complet",
    age: "Âge",
    birthYear: "Année de naissance",
    calculatedAge: "Âge calculé",
    nationalId: "Numéro de la carte nationale",
    privateDetailsNote: "Ces informations restent privées et ne sont visibles que par vous.",
    bankDetailsTitle: "Compte bancaire pour recevoir vos revenus",
    bankAccountHolder: "Titulaire du compte",
    bankName: "Nom de la banque",
    bankCountry: "Pays de la banque",
    bankRib: "RIB marocain (24 chiffres)",
    bankIban: "IBAN",
    bankSwift: "SWIFT / BIC (facultatif)",
    showBankDetails: "Afficher les coordonnées",
    hideBankDetails: "Masquer les coordonnées",
    bankDetailsHint: "Ces coordonnées sont privées. Elles ne sont utilisées que pour préparer les versements après vérification.",
    bankDetailsIncomplete: "Pour enregistrer un compte bancaire, renseignez le titulaire, la banque, le pays et un RIB ou IBAN.",
    invalidMoroccanRib: "Le RIB marocain doit contenir exactement 24 chiffres.",
    invalidIban: "L’IBAN saisi est invalide. Vérifiez sa longueur et sa clé de contrôle.",
    invalidSwift: "Le code SWIFT/BIC doit contenir 8 ou 11 lettres et chiffres.",
    phone: "Téléphone",
    country: "Pays",
    morocco: "Maroc",
    france: "France",
    avatarUrl: "URL de la photo de profil",
    choosePhoto: "Choisir une photo",
    removeAvatar: "Supprimer la photo",
    avatarCleanupWarning: "La photo a été enregistrée, mais l'ancienne image n'a pas pu être supprimée : ",
    selectedRoles: "Type de compte",
    rolesRequired: "Sélectionnez au moins un rôle qui vous correspond.",
    currency: "Devise",
    myListings: "Mes biens publiés",
    myFavorites: "Mes biens favoris",
    noListings: "Vous n'avez pas encore publié de bien.",
    noFavorites: "Aucun favori enregistré pour le moment.",
    roleNames: {
      owner: "Hôte — propriétaire d’un logement ou hôtel",
      tenant: "Locataire",
      agent: "Agent immobilier",
      agency: "Agence",
      investor: "Investisseur",
      service_provider: "Prestataire de services"
    },
    roleSummaries: {
      owner: "Publiez et gérez vos appartements et hôtels.",
      tenant: "Retrouvez les biens que vous avez enregistrés.",
      agent: "Gérez les annonces que vous publiez.",
      agency: "Gérez les annonces que vous publiez.",
      investor: "Suivez vos annonces et vos biens favoris.",
      service_provider: "Consultez vos informations professionnelles."
    },
    messages: "Messages",
    contactOwner: "Contacter le propriétaire",
    contactingOwner: "Ouverture de la conversation…",
    ownerUnavailable: "Le propriétaire de ce bien n'est pas renseigné.",
    ownProperty: "Vous ne pouvez pas démarrer une conversation avec vous-même.",
    noConversations: "Aucune conversation pour le moment.",
    selectConversation: "Sélectionnez une conversation pour afficher les messages.",
    unknownProperty: "Bien immobilier",
    noMessages: "Aucun message pour le moment.",
    messagePlaceholder: "Écrivez votre message…",
    sendMessage: "Envoyer",
    sendingMessage: "Envoi…",
    you: "Vous",
    otherParticipant: "Autre participant",
    unreadMessages: "messages non lus",
    conversationLoadError: "Impossible de charger les conversations : ",
    messageLoadError: "Impossible de charger les messages : ",
    conversationCreateError: "Impossible d'ouvrir la conversation : ",
    messageSendError: "Impossible d'envoyer le message : ",
    realtimeFallback: "Le temps réel est indisponible; les messages et notifications sont actualisés toutes les 10 secondes.",
    notifications: "Notifications",
    newMessageNotification: "Nouveau message",
    read: "Lu",
    unread: "Non lu",
    markRead: "Marquer comme lu",
    markAllRead: "Tout marquer comme lu",
    noNotifications: "Aucune notification.",
    notificationsLoadError: "Impossible de charger les notifications : ",
    notificationsUpdateError: "Impossible de mettre à jour les notifications : ",
    notificationOpenError: "Impossible d'ouvrir cette conversation : ",
    bookingTitle: "Réserver cette location",
    bookings: "Séjours et demandes",
    tenantBookings: "Mes demandes de location",
    ownerBookings: "Demandes de réservation",
    bookingHistory: "Historique des réservations",
    bookingDates: "Dates du séjour",
    bookingMessage: "Message pour le propriétaire (facultatif)",
    bookingMessagePlaceholder: "Présentez votre demande au propriétaire…",
    bookingTotal: "Total estimé",
    bookingUnitPrice: "Tarif",
    bookingBillingNote: "La date de départ n'est pas incluse. Toute période commencée est facturée en entier : jour, tranche de 7 nuits, mois de 30 nuits ou année de 365 nuits.",
    bookingNights: "nuits",
    selectCheckIn: "Choisissez une date d'arrivée disponible.",
    selectCheckOut: "Choisissez une date de départ disponible.",
    dateRangeUnavailable: "Une ou plusieurs nuits sélectionnées ne sont pas disponibles.",
    requestBooking: "Envoyer une demande",
    requestingBooking: "Envoi de la demande…",
    bookingSubmitted: "Demande envoyée. La réservation n'est pas confirmée.",
    bookingLoadError: "Impossible de charger les réservations : ",
    bookingRequestError: "Impossible d'envoyer la demande : ",
    bookingActionError: "Impossible de mettre à jour la réservation : ",
    bookingConflict: "Ces dates ne sont plus disponibles. Choisissez d'autres dates.",
    bookingUnavailable: "Ce bien n'accepte pas de réservation pour ces dates.",
    bookingLoginRequired: "Connectez-vous pour envoyer une demande de réservation.",
    bookingIdentityRequired: "Pour réserver, envoyez une photo claire de votre carte nationale dans Vérification d’identité. Votre réservation sera disponible après validation par LocaHome.",
    bookingPriceInvalid: "Le tarif de cette annonce ne permet pas de calculer un total.",
    noBookings: "Aucune réservation pour le moment.",
    tenantDetails: "Profil du locataire",
    acceptBooking: "Accepter",
    rejectBooking: "Refuser",
    cancelBooking: "Annuler la réservation",
    cancelBookingRequest: "Annuler la demande",
    completeBooking: "Marquer comme terminée",
    bookingProperty: "Voir le bien",
    bookingConversation: "Écrire au participant",
    cancelBookingConfirm: "Annuler cette réservation acceptée ?",
    cancelBookingRequestConfirm: "Annuler cette demande de réservation ?",
    trustCenter: "Confiance et sécurité",
    trustSubtitle: "Avis de séjour, vérifications et signalements.",
    reviewTitle: "Avis sur votre séjour",
    reviewPrompt: "Votre séjour est terminé. Partagez votre expérience.",
    reviewRating: "Note sur 5",
    reviewComment: "Votre avis",
    reviewPlaceholder: "Décrivez votre expérience réelle…",
    submitReview: "Publier l’avis",
    reviewSuccess: "Votre avis a été publié.",
    reviewError: "Impossible de publier l’avis : ",
    reviewAlreadyExists: "Vous avez déjà laissé un avis pour ce séjour.",
    trustDataError: "Certaines fonctions de confiance nécessitent la dernière migration Supabase : ",
    statusHistory: "Historique de la réservation",
    statusHistoryReason: "Note de modération",
    cancellationRules: "Aucune somme n’est débitée par LocaHome. Une demande en attente peut être annulée par le locataire; une réservation acceptée peut être annulée par le propriétaire.",
    propertyReviews: "Avis des voyageurs",
    noReviews: "Aucun avis publié pour le moment.",
    ratingSummary: "Note moyenne",
    reviewCount: "avis",
    propertyVerified: "Bien vérifié",
    profileVerified: "Identité vérifiée",
    reportProperty: "Signaler ce bien",
    reportAccount: "Signaler le propriétaire",
    reportReason: "Motif",
    reportTarget: "Signaler",
    reportTargetProperty: "Le bien",
    reportTargetAccount: "Le propriétaire",
    reportDescription: "Détails du signalement",
    reportPlaceholder: "Décrivez le problème (10 à 2 000 caractères)…",
    reportSubmit: "Envoyer le signalement",
    reportSuccess: "Signalement transmis à l’équipe de modération.",
    reportError: "Impossible d’envoyer le signalement : ",
    reasonFraud: "Fraude ou annonce suspecte",
    reasonMisleading: "Informations trompeuses",
    reasonSafety: "Sécurité",
    reasonHarassment: "Harcèlement",
    reasonOther: "Autre",
    verificationTitle: "Demander une vérification",
    verificationIdentity: "Vérifier mon identité",
    verificationIdentityHint: "Téléversez le recto et le verso de votre carte nationale (ou un PDF lisible). Le document reste privé et sera vérifié par LocaHome.",
    verificationHost: "Demander le statut Hôte",
    verificationHostHint: "Joignez votre pièce d’identité et une preuve de propriété ou une autorisation de mise en location. Pour un hôtel ou un hébergement touristique, ajoutez les autorisations exigées pour votre activité.",
    hostApplicationReady: "Votre identité est vérifiée. Vous pouvez maintenant demander le statut Hôte en envoyant vos justificatifs.",
    hostApplicationPending: "Votre demande Hôte est en attente de vérification par LocaHome. La publication reste bloquée jusqu’à son approbation.",
    hostApplicationApproved: "Votre statut Hôte est approuvé. Vous pouvez publier vos logements.",
    hostListingApprovalRequired: "Votre identité doit être vérifiée et votre demande Hôte approuvée avant de publier une annonce.",
    verificationHostFilesLimit: "Pour une demande Hôte, joignez au minimum 2 documents et au maximum 5.",
    verificationProfileIncomplete: "Complétez votre profil (nom, téléphone, ville, âge et numéro de CIN) avant de demander le statut Hôte. Vous devez avoir au moins 18 ans.",
    verificationCompleteProfile: "Compléter mon profil",
    verificationProperty: "Vérifier un bien",
    verificationPropertyId: "Identifiant du bien",
    verificationFiles: "Documents justificatifs (PDF, JPEG, PNG ou WebP)",
    verificationFilesLimit: "Sélectionnez de 1 à 5 fichiers, 20 Mo maximum par fichier.",
    verificationPrivateNote: "Les documents sont conservés dans un stockage privé et visibles uniquement par vous et les administrateurs autorisés.",
    verificationSubmit: "Envoyer la demande",
    verificationUploadError: "Impossible de téléverser les documents : ",
    verificationSubmitError: "Impossible d’envoyer la demande : ",
    verificationSuccess: "Votre demande de vérification a été envoyée.",
    verificationNoRequests: "Aucune demande de vérification.",
    verificationPending: "En attente",
    verificationApproved: "Approuvée",
    verificationRejected: "Refusée",
    adminTitle: "Administration",
    adminSubtitle: "Actions réservées aux administrateurs autorisés.",
    adminLoading: "Chargement des données d’administration…",
    adminError: "Impossible de charger les données d’administration : ",
    adminActionError: "Impossible d’effectuer cette action : ",
    adminRefresh: "Actualiser",
    adminUsers: "Comptes",
    adminProperties: "Annonces",
    adminBookings: "Réservations",
    adminHotels: "Hôtels à vérifier",
    adminRejectBooking: "Refuser la demande",
    adminCancelBooking: "Annuler la réservation",
    adminCompleteBooking: "Terminer le séjour",
    adminBookingReasonPrompt: "Motif (10 à 1 000 caractères) :",
    adminBookingActionConfirm: "Confirmer cette action administrative sur la réservation ?",
    adminReports: "Signalements",
    adminVerifications: "Vérifications",
    adminNoRecords: "Aucun élément à afficher.",
    adminSuspend: "Suspendre",
    adminUnsuspend: "Réactiver",
    suspensionPrompt: "Motif de suspension à enregistrer :",
    suspensionConfirm: "Suspendre ce compte ? Ses actions de marketplace seront bloquées.",
    adminNotePrompt: "Note de modération (facultative) :",
    propertyPublish: "Publier",
    propertyHide: "Masquer",
    propertyRemove: "Retirer",
    propertyRemoveConfirm: "Retirer cette annonce de la marketplace ?",
    propertyModerationStatusLabels: {
      published: "Publié",
      hidden: "Masqué",
      removed: "Retiré"
    },
    reportReviewing: "En cours",
    reportResolve: "Résoudre",
    reportDismiss: "Classer sans suite",
    verificationApprove: "Approuver",
    verificationReject: "Refuser",
    openDocument: "Ouvrir un document privé",
    reportStatusLabels: {
      open: "Ouvert",
      reviewing: "En cours",
      resolved: "Résolu",
      dismissed: "Classé sans suite"
    },
    bookingStatusLabels: {
      pending: "En attente",
      accepted: "Acceptée",
      rejected: "Refusée",
      cancelled: "Annulée",
      completed: "Terminée",
      checked_out: "Départ effectué",
      expired: "Expirée"
    },
    bookingNotificationTypes: {
      booking_request: "Nouvelle demande de réservation",
      booking_accepted: "Votre réservation a été acceptée",
      booking_rejected: "Votre demande de réservation a été refusée",
      booking_cancelled: "Une réservation a été annulée",
      booking_completed: "Votre réservation est terminée",
      hotel_booking_request: "Nouvelle demande de réservation d’hôtel",
      hotel_booking_instant: "Nouvelle réservation instantanée d’hôtel",
      hotel_booking_accepted: "Réservation d’hôtel confirmée",
      hotel_booking_rejected: "Demande de réservation d’hôtel refusée",
      hotel_booking_cancelled: "Réservation d’hôtel annulée",
      hotel_booking_expired: "La demande de réservation d’hôtel a expiré",
      hotel_waitlist_available: "Une chambre pourrait être disponible pour votre demande en liste d’attente"
    }
  },
  en: {
    home: "Home", explore: "Explore", hotelsNav: "Hotels", manage: "Manage",
    ai: "LocaHome AI", favorites: "Favorites", add: "Add Property",
    categoriesNav: "Categories",
    openMenu: "Open menu", closeMenu: "Close menu",
    eyebrow: "YOUR REAL ESTATE WORLD",
    heroTitle: "Find your place.", heroSub: "Shape your future.",
    heroDesc: "Discover properties, manage your real estate and find your next home with LocaHome.",
    exploreBtn: "Explore Properties", listBtn: "List your property",
    slogan: "Take control of your stay.",
    heroSearchTitle: "Find your next place",
    heroLocation: "City or destination",
    heroBudget: "Maximum budget",
    heroSearchButton: "Search",
    discoverAction: "Discover properties",
    manageAction: "Manage properties",
    aiAction: "Discover LocaHome AI",
    welcome: "Welcome to LocaHome",
    discover: "DISCOVER YOUR NEXT PLACE",
    featuredTitle: "Featured properties",
    featuredDesc: "A selection from properties published on LocaHome.",
    featuredEmpty: "There are no published listings yet. New listings will appear here.",
    journeyEyebrow: "YOUR PROPERTY JOURNEY",
    journeyTitle: "One place for every step of your property journey.",
    rentPathwayTitle: "Rent a property",
    rentPathwayDesc: "Browse daily, weekly, monthly, and yearly rentals.",
    rentPathwayAction: "Explore rentals",
    servicesPathwayTitle: "Property services",
    servicesPathwayDesc: "Service providers can present their profile and manage their activity from their account.",
    servicesPathwayAction: "Professional space",
    yourFavorites: "Your Favorites", properties: "Explore Properties",
    propertyDesc: "Find a property that feels like home.",
    search: "Search by city or property...",
    browseCategories: "Browse by category",
    whyTitle: "Real estate, on your terms",
    whyDesc: "Clear tools to explore, compare, and manage your property journey.",
    whyLiveTitle: "Real listings",
    whyLiveDesc: "Properties shown here come from listings published in the LocaHome database.",
    whyToolsTitle: "One connected space",
    whyToolsDesc: "Advanced search, favorites, profiles, messaging, and the assistant in one place.",
    whyMarketsTitle: "One marketplace, a smoother experience",
    whyMarketsDesc: "A global rental experience adapted to local destinations and markets.",
    propertiesLoadError: "Could not load listings: ",
    listingsNotConfigured: "Connect Supabase to display real property listings.",
    noImage: "No photo provided",
    addFavoriteLabel: "Add to favorites",
    removeFavoriteLabel: "Remove from favorites",
    all: "All rental properties", rent: "For rent",
    showAll: "Show all", loading: "Loading properties...",
    beds: "Beds", baths: "Baths",
    view: "View details", noProperties: "No properties found",
    noPropertiesDesc: "Try another search.",
    reset: "Reset search",
    dashboard: "Manage your stay",
    dashboardSubtitle: "Find your stays, requests, and conversations in one place.",
    dashboardNavigation: "Dashboard navigation",
    upcomingAndActive: "Upcoming and active stays",
    upcomingStays: "Upcoming",
    activeStays: "Active",
    bookingRequests: "Booking requests",
    noActiveStays: "No active or upcoming stays.",
    noBookingRequests: "No pending requests.",
    messagesAndNotifications: "Messages",
    myBookings: "My bookings",
    profileSettings: "Profile and settings",
    listed: "Listed properties", saved: "Saved favorites",
    contacts: "Contact requests", myProperties: "Available properties",
    delete: "Delete", viewShort: "View",
    assistant: "SMART REAL ESTATE ASSISTANT",
    meetAI: "Meet LocaHome AI",
    aiDesc: "A transparent rule-based property assistant. No external AI provider is configured.",
    coming: "AI EXPERIENCE COMING SOON",
    aiRuleNotice: "Rule-based assistant. No external AI model is connected.",
    aiWelcome: "Hello! I can search published listings, compare real properties, provide an indicative estimate from comparable listings, or explain general real-estate procedures.",
    aiSuggestions: "What would you like to do?",
    aiPlaceholder: "Ask a real-estate question…",
    aiSend: "Send",
    aiBudgetPrompt: "Find properties within my budget",
    aiCityPrompt: "Recommend properties in a city",
    aiComparePrompt: "Compare selected properties",
    aiEstimatePrompt: "Estimate a rental price",
    aiProcedurePrompt: "Explain real-estate procedures",
    aiBudgetTitle: "Search within your budget",
    aiCityTitle: "Search a city",
    aiCompareTitle: "Compare published listings",
    aiEstimateTitle: "Indicative property estimate",
    aiBudgetInstruction: "Choose a maximum budget and currency. Only matching Supabase listings will be shown.",
    aiCityInstruction: "Enter a city to search published listings.",
    aiCompareInstruction: "Select at least two published properties. The comparison uses their stored listing data.",
    aiEstimateInstruction: "Enter a city, rental period, area, and currency. The calculation uses stored comparable listings.",
    aiBudgetAmount: "Maximum budget",
    aiBudgetInvalid: "Enter a valid maximum budget greater than zero.",
    aiSelectCity: "City",
    aiCityRequired: "Enter a city to continue.",
    aiTargetArea: "Area to estimate (m²)",
    aiAreaInvalid: "Enter a valid area greater than zero.",
    aiFindListings: "Find properties",
    aiCompareSelected: "Compare selected",
    aiEstimateAction: "Calculate estimate",
    aiNeedTwoProperties: "Select at least two published properties to compare.",
    aiNoLiveListings: "No real Supabase listings are currently available. Demo examples are never used by the assistant.",
    aiNoBudgetMatches: "No real listing matches that budget and currency.",
    aiNoCityMatches: "No real listing was found in that city.",
    aiDataUnavailable: "Supabase is not configured, so I cannot provide real property recommendations.",
    aiSearchError: "Supabase search failed: ",
    aiBudgetResults: "Real listings within your budget: ",
    aiCityResults: "Real listings found in this city: ",
    aiViewProperty: "View property",
    aiCompareResults: "Comparison of the selected published listings.",
    aiLocation: "Location",
    aiEstimateComputed: "Indicative estimate based on available comparable listings.",
    aiEstimateRange: "Indicative range",
    aiEstimateBasis: "Range uses the lowest and highest observed price per m² in {count} matching listings, for {area} m² in {city}.",
    aiEstimateNoComparables: "At least two real listings with the same city, listing purpose, and currency are needed for an indicative range.",
    aiEstimateDisclaimer: "This is an indicative estimate, not an official valuation, appraisal, or financial advice.",
    aiProcedureResponse: "For a rental: 1) define the duration, budget, and property requirements; 2) verify the owner's identity and listing details; 3) visit the property or request a video tour; 4) read the lease, deposit terms, and cancellation conditions before signing; 5) keep a copy of the agreement and payment records.",
    aiUnsupported: "I use transparent rules and do not have a connected language model. Try one of the suggested actions or ask for a general real-estate procedure.",
    openAssistant: "Open LocaHome AI",
    footerExplore: "Explore",
    footerManage: "Your space",
    footerContact: "LocaHome Support",
    footerContactDesc: "Our team is here to help you.",
    supportNav: "Support", supportTitle: "Need a hand? We’re here.",
    supportDesc: "Questions about a booking, listing or your account? Contact the LocaHome team directly.",
    supportPhone: "Call our team", supportEmail: "Email us",
    supportAvailability: "LocaHome assistance",
    supportCenterTitle: "Support center",
    supportTicketIntro: "Send a private support request and track our team’s reply from your account.",
    supportCategory: "Request topic", supportSubject: "Subject", supportMessage: "Describe your issue",
    supportSend: "Send request", supportSending: "Sending…", supportSent: "Your request has been sent.",
    supportHistory: "My requests", supportNoTickets: "No requests yet.",
    supportStatusOpen: "Open", supportStatusAnswered: "Answered", supportStatusClosed: "Closed",
    supportReply: "LocaHome reply", supportAdminInbox: "Customer requests", supportAdminReply: "Reply",
    supportReplyPlaceholder: "Your reply…", supportReplySent: "Reply saved.", supportLoadError: "Could not load support: ",
    supportCategoryBooking: "Booking", supportCategoryProperty: "Rental / listing", supportCategoryHotel: "Hotel / riad",
    supportCategoryAccount: "Account", supportCategoryPayment: "Payment", supportCategorySafety: "Safety", supportCategoryOther: "Other",
    footerBrowseListings: "Browse listings",
    footerMessages: "Open my messages",
    footerLanguage: "Language",
    footerRights: "All rights reserved.",
    rights: "All rights reserved.",
    details: "Property details", savedFavorite: "♥ Saved to favorites",
    addFavorite: "♡ Add to favorites",
    propertyPage: "Property details",
    backToListings: "Back to listings",
    detailLoading: "Loading listing…",
    tryAgain: "Try again",
    detailNotFound: "This listing does not exist or is no longer available.",
    detailLoadError: "Could not load this listing: ",
    detailDataUnavailable: "Connect Supabase to load this listing.",
    overview: "About this property",
    gallery: "Property photos",
    openFullscreen: "View photo fullscreen",
    previousPhoto: "Previous photo",
    nextPhoto: "Next photo",
    closeGallery: "Close gallery",
    shareProperty: "Share listing",
    copyLink: "Copy link",
    linkCopied: "Link copied.",
    linkCopyError: "Could not copy the link: ",
    shareError: "Sharing failed: ",
    shareSuccess: "Listing shared.",
    copyUnavailable: "The browser could not copy the link.",
    map: "Location",
    mapUnavailable: "No verified coordinates are available for this listing. The map is hidden rather than guessing its exact location.",
    mapVerified: "Verified location provided for this listing.",
    similarProperties: "Similar properties",
    noSimilarProperties: "No other similar properties are currently available.",
    noDescription: "No description was provided.",
    imageList: "Additional photo links (one URL per line, optional)",
    imageListHint: "Links must use HTTP or HTTPS. The first photo is used as the main image.",
    invalidGalleryUrl: "Check the photo links: only HTTP or HTTPS URLs are accepted.",
    addPhotos: "Add photos",
    photoRequirements: "JPEG, PNG, or WebP · 10 MB max per photo · 12 photos max",
    photoCount: "Selected photos",
    coverPhoto: "Cover",
    addPhotoByUrl: "Add a photo by link",
    photoUrlPlaceholder: "https://example.com/photo.jpg",
    addPhotoUrl: "Add link",
    photoUrlInvalid: "Enter a valid HTTP or HTTPS image URL.",
    unsupportedImage: "Choose a JPEG, PNG, or WebP image.",
    imageTooLarge: "Each photo must be 10 MB or smaller.",
    maxPhotosReached: "You can add up to 12 photos.",
    removePhoto: "Remove this photo",
    makeCover: "Set as cover photo",
    movePhotoEarlier: "Move photo left",
    movePhotoLater: "Move photo right",
    editProperty: "Edit property",
    updateProperty: "Save changes",
    savingProperty: "Saving…",
    propertySaveError: "Could not save the property: ",
    photoUploadError: "Could not upload the photo: ",
    photoCleanupWarning: "Unused newly uploaded photos could not be removed: ",
    conversationProfilesError: "Could not load conversation profile photos: ",
    marketplace: "LOCAHOME MARKETPLACE",
    authEyebrow: "YOUR LOCAHOME SPACE",
    addTitle: "Add a property",
    title: "Property title", city: "City", listing: "Listing type",
    price: "Price", area: "Area (m²)",
    bedrooms: "Bedrooms", bathrooms: "Bathrooms",
    advancedFilters: "Advanced filters",
    clearAllFilters: "Clear all filters",
    allOptions: "All",
    unspecified: "Not specified",
    listingPurpose: "Listing purpose",
    propertyType: "Property type",
    propertyTypeNames: {
      Apartment: "Apartment",
      House: "House",
      Villa: "Villa",
      Studio: "Studio",
      Other: "Other"
    },
    minimumPrice: "Minimum price",
    maximumPrice: "Maximum price",
    minimumArea: "Minimum area (m²)",
    maximumArea: "Maximum area (m²)",
    minimumBedrooms: "Minimum bedrooms",
    minimumBathrooms: "Minimum bathrooms",
    sortBy: "Sort by",
    newestFirst: "Newest first",
    priceAscending: "Price: low to high",
    priceDescending: "Price: high to low",
    matchingProperties: "matching properties",
    searchingProperties: "Searching properties…",
    searchError: "Could not search properties: ",
    invalidRange: "A minimum value cannot be greater than its maximum.",
    currencyPriceHint: "Prices use each listing's currency and rental period; different currencies and periods are sorted separately. Choose a listing purpose to filter within one pricing period.",
    image: "Image URL (optional)", imagePlaceholder: "Image link",
    description: "Description", publish: "Publish property",
    confirmDelete: "Delete this property?",
    listingDeleteConfirm: "Permanently delete this listing? This action cannot be undone.",
    listingDeleting: "Deleting…",
    listingDeleteError: "Could not delete this listing: ",
    listingHasBookings: "Permanent deletion is blocked because this listing has booking history.",
    listingArchiveConfirm: "This listing has booking history. Remove it from active listings while keeping its bookings?",
    listingArchivedNotice: "Listing archived. Its booking history has been preserved.",
    listingRestoredNotice: "Listing restored to your active listings.",
    archivedListings: "Archived listings",
    restoreListing: "Restore",
    publishError: "Could not publish: ",
    deleteError: "Error: ",
    demoMode: "Demo mode: database connection needs checking.",
    rentType: "Rent",
    dailyRental: "Daily rental",
    weeklyRental: "Weekly rental",
    monthlyRental: "Monthly rental",
    yearlyRental: "Yearly rental",
    rentalPeriod: "Rental pricing period",
    rentalPeriods: {
      daily: "Day", weekly: "Week", monthly: "Month", yearly: "Year"
    },
    rentalPeriodSuffixes: {
      daily: "day", weekly: "week", monthly: "month", yearly: "year"
    },
    availability: "Availability",
    availableFrom: "Available from",
    availableUntil: "Available until",
    checkIn: "Check-in",
    checkOut: "Check-out",
    invalidAvailabilityDates: "The end date must be the same as or later than the start date.",
    available: "Available",
    currentlyRented: "Currently rented",
    temporarilyUnavailable: "Temporarily unavailable",
    nextAvailable: "Next available",
    availabilityCalendar: "Availability calendar",
    occupied: "Occupied",
    availableDate: "Available",
    unknownAvailability: "Availability not confirmed",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    loadingAvailability: "Loading availability…",
    availabilityLoadError: "Could not load the availability calendar: ",
    availabilitySaveError: "Could not save availability: ",
    availabilityStatus: "Availability status",
    addOccupancy: "Block dates",
    rentalStart: "Unavailable from",
    rentalEnd: "Unavailable until",
    savePeriod: "Save blocked dates",
    editPeriod: "Edit",
    cancelPeriod: "Cancel period",
    cancelPeriodConfirm: "Remove this unavailable period?",
    occupancyOverlap: "This period overlaps another confirmed rental period.",
    noOccupancyPeriods: "No unavailable periods are recorded.",
    availabilityDataUnavailable: "Connect Supabase to manage availability.",
    login: "Login", signup: "Create account",
    logout: "Logout", email: "Email address",
    password: "Password", noAccount: "Don't have an account?",
    authUnavailable: "Authentication service is unavailable.",
    passwordTooShort: "Password must contain at least 6 characters.",
    forgotPassword: "Forgot password?",
    resetPasswordTitle: "Reset your password",
    newPassword: "New password",
    confirmPassword: "Confirm password",
    passwordMismatch: "The passwords do not match.",
    sendResetLink: "Send reset link",
    passwordResetSent: "If an account exists for this address, a password reset link has been sent.",
    passwordUpdated: "Your password was updated. You can close this window.",
    passwordRecoveryExpired: "This link is invalid or has expired. Request a new one.",
    updatePassword: "Save new password",
    haveAccount: "Already have an account?",
    loginTitle: "Welcome to LocaHome", signupTitle: "Create your LocaHome account",
    loginButton: "Sign in", signupButton: "Create account",
    authError: "An error occurred: ",
    authEmailRateLimited: "Email sending has reached its limit. Please try again later or contact support.",
    checkEmail: "Check your email to confirm your registration.",
    accountRequired: "Sign in to publish a property.",
    accountWelcome: "Signed in as",
    close: "Close",
    profile: "Profile",
    myProfile: "My profile",
    editProfile: "Edit profile",
    saveProfile: "Save profile",
    savingProfile: "Saving…",
    profileSaved: "Profile saved.",
    profileLoadError: "Could not load profile: ",
    profileSaveError: "Could not save profile: ",
    invalidAvatar: "Enter a valid HTTP or HTTPS photo URL.",
    notSet: "Not set",
    profileName: "Full name",
    age: "Age",
    birthYear: "Year of birth",
    calculatedAge: "Calculated age",
    nationalId: "National ID number",
    privateDetailsNote: "These details are private and visible only to you.",
    bankDetailsTitle: "Bank account for receiving payouts",
    bankAccountHolder: "Account holder",
    bankName: "Bank name",
    bankCountry: "Bank country",
    bankRib: "Moroccan RIB (24 digits)",
    bankIban: "IBAN",
    bankSwift: "SWIFT / BIC (optional)",
    showBankDetails: "Show bank details",
    hideBankDetails: "Hide bank details",
    bankDetailsHint: "These details are private. They are only used to prepare payouts after verification.",
    bankDetailsIncomplete: "To save a bank account, enter the account holder, bank, country, and either a RIB or IBAN.",
    invalidMoroccanRib: "A Moroccan RIB must contain exactly 24 digits.",
    invalidIban: "The IBAN is invalid. Check its length and checksum.",
    invalidSwift: "The SWIFT/BIC code must contain 8 or 11 letters and digits.",
    phone: "Phone",
    country: "Country",
    morocco: "Morocco",
    france: "France",
    avatarUrl: "Profile photo URL",
    choosePhoto: "Choose a photo",
    removeAvatar: "Remove photo",
    avatarCleanupWarning: "The photo was saved, but the previous image could not be removed: ",
    selectedRoles: "Account type",
    rolesRequired: "Select at least one role that applies to you.",
    currency: "Currency",
    myListings: "My published properties",
    myFavorites: "My saved properties",
    noListings: "You have not published a property yet.",
    noFavorites: "You have no saved properties yet.",
    roleNames: {
      owner: "Host — apartment or hotel owner",
      tenant: "Tenant",
      agent: "Agent",
      agency: "Agency",
      investor: "Investor",
      service_provider: "Service provider"
    },
    roleSummaries: {
      owner: "Publish and manage your apartments and hotels.",
      tenant: "Review properties you have saved.",
      agent: "Manage the listings you publish.",
      agency: "Manage the listings you publish.",
      investor: "Track your listings and saved properties.",
      service_provider: "Review your professional profile details."
    },
    messages: "Messages",
    contactOwner: "Contact owner",
    contactingOwner: "Opening conversation…",
    ownerUnavailable: "An owner is not assigned to this property.",
    ownProperty: "You cannot start a conversation with yourself.",
    noConversations: "There are no conversations yet.",
    selectConversation: "Select a conversation to view its messages.",
    unknownProperty: "Property",
    noMessages: "No messages yet.",
    messagePlaceholder: "Write a message…",
    sendMessage: "Send",
    sendingMessage: "Sending…",
    you: "You",
    otherParticipant: "Other participant",
    unreadMessages: "unread messages",
    conversationLoadError: "Could not load conversations: ",
    messageLoadError: "Could not load messages: ",
    conversationCreateError: "Could not open conversation: ",
    messageSendError: "Could not send message: ",
    realtimeFallback: "Realtime is unavailable; messages and notifications refresh every 10 seconds.",
    notifications: "Notifications",
    newMessageNotification: "New message",
    read: "Read",
    unread: "Unread",
    markRead: "Mark as read",
    markAllRead: "Mark all as read",
    noNotifications: "No notifications.",
    notificationsLoadError: "Could not load notifications: ",
    notificationsUpdateError: "Could not update notifications: ",
    notificationOpenError: "Could not open this conversation: ",
    bookingTitle: "Book this rental",
    bookings: "Stays & requests",
    tenantBookings: "My rental requests",
    ownerBookings: "Booking requests",
    bookingHistory: "Booking history",
    bookingDates: "Stay dates",
    bookingMessage: "Message to the owner (optional)",
    bookingMessagePlaceholder: "Add a note for the property owner…",
    bookingTotal: "Estimated total",
    bookingUnitPrice: "Rate",
    bookingBillingNote: "Check-out is exclusive. Each started unit is charged in full: nights, 7-night weeks, 30-night months, or 365-night years.",
    bookingNights: "nights",
    selectCheckIn: "Choose an available check-in date.",
    selectCheckOut: "Choose an available check-out date.",
    dateRangeUnavailable: "One or more selected nights are unavailable.",
    requestBooking: "Request booking",
    requestingBooking: "Sending request…",
    bookingSubmitted: "Request sent. The booking is not confirmed.",
    bookingLoadError: "Could not load bookings: ",
    bookingRequestError: "Could not submit booking request: ",
    bookingActionError: "Could not update booking: ",
    bookingConflict: "Those dates are no longer available. Choose different dates.",
    bookingUnavailable: "This property cannot be booked for those dates.",
    bookingLoginRequired: "Sign in to request a booking.",
    bookingIdentityRequired: "To book, upload a clear photo of your national ID in Identity verification. Booking will be enabled after LocaHome approves it.",
    bookingPriceInvalid: "This listing does not have a valid price for a total.",
    noBookings: "There are no bookings yet.",
    tenantDetails: "Tenant profile",
    acceptBooking: "Accept",
    rejectBooking: "Reject",
    cancelBooking: "Cancel booking",
    cancelBookingRequest: "Cancel request",
    completeBooking: "Mark completed",
    bookingProperty: "View property",
    bookingConversation: "Message participant",
    cancelBookingConfirm: "Cancel this accepted booking?",
    cancelBookingRequestConfirm: "Cancel this booking request?",
    trustCenter: "Trust and safety",
    trustSubtitle: "Stay reviews, verification, and reports.",
    reviewTitle: "Review your stay",
    reviewPrompt: "Your stay is complete. Share your experience.",
    reviewRating: "Rating out of 5",
    reviewComment: "Your review",
    reviewPlaceholder: "Describe your actual experience…",
    submitReview: "Submit review",
    reviewSuccess: "Your review was published.",
    reviewError: "Could not publish review: ",
    reviewAlreadyExists: "You have already reviewed this stay.",
    trustDataError: "Some trust features require the latest Supabase migration: ",
    statusHistory: "Booking status history",
    statusHistoryReason: "Moderation note",
    cancellationRules: "LocaHome does not charge payments. A pending request can be cancelled by the tenant; an accepted booking can be cancelled by the owner.",
    propertyReviews: "Guest reviews",
    noReviews: "No reviews have been published yet.",
    ratingSummary: "Average rating",
    reviewCount: "reviews",
    propertyVerified: "Verified property",
    profileVerified: "Identity verified",
    reportProperty: "Report this property",
    reportAccount: "Report the owner",
    reportReason: "Reason",
    reportTarget: "Report",
    reportTargetProperty: "The property",
    reportTargetAccount: "The owner",
    reportDescription: "Report details",
    reportPlaceholder: "Describe the issue (10–2,000 characters)…",
    reportSubmit: "Submit report",
    reportSuccess: "Your report was sent to the moderation team.",
    reportError: "Could not submit report: ",
    reasonFraud: "Fraud or suspicious listing",
    reasonMisleading: "Misleading information",
    reasonSafety: "Safety",
    reasonHarassment: "Harassment",
    reasonOther: "Other",
    verificationTitle: "Request verification",
    verificationIdentity: "Verify my identity",
    verificationIdentityHint: "Upload both sides of your national ID (or one readable PDF). Your document stays private and is reviewed by LocaHome.",
    verificationHost: "Apply to become a host",
    verificationHostHint: "Attach your identity document and proof of ownership or written permission to rent the property. Hotels and tourist accommodation must also provide the permits required for their activity.",
    hostApplicationReady: "Your identity is verified. You can now apply for Host status by submitting your supporting documents.",
    hostApplicationPending: "Your Host application is awaiting LocaHome review. Publishing remains blocked until it is approved.",
    hostApplicationApproved: "Your Host status is approved. You can publish your rentals.",
    hostListingApprovalRequired: "Your identity must be verified and your Host application approved before you can publish a listing.",
    verificationHostFilesLimit: "For a host application, attach at least 2 and no more than 5 documents.",
    verificationProfileIncomplete: "Complete your profile (name, phone, city, age and national ID number) before applying. You must be at least 18.",
    verificationCompleteProfile: "Complete my profile",
    verificationProperty: "Verify a property",
    verificationPropertyId: "Property ID",
    verificationFiles: "Supporting documents (PDF, JPEG, PNG, or WebP)",
    verificationFilesLimit: "Select 1–5 files, up to 20 MB per file.",
    verificationPrivateNote: "Documents are stored privately and are only visible to you and authorized administrators.",
    verificationSubmit: "Submit request",
    verificationUploadError: "Could not upload documents: ",
    verificationSubmitError: "Could not submit request: ",
    verificationSuccess: "Your verification request was submitted.",
    verificationNoRequests: "There are no verification requests.",
    verificationPending: "Pending",
    verificationApproved: "Approved",
    verificationRejected: "Rejected",
    adminTitle: "Administration",
    adminSubtitle: "Actions for authorized administrators only.",
    adminLoading: "Loading administration data…",
    adminError: "Could not load administration data: ",
    adminActionError: "Could not complete this action: ",
    adminRefresh: "Refresh",
    adminUsers: "Accounts",
    adminProperties: "Listings",
    adminBookings: "Bookings",
    adminHotels: "Hotels to review",
    adminRejectBooking: "Reject request",
    adminCancelBooking: "Cancel booking",
    adminCompleteBooking: "Complete stay",
    adminBookingReasonPrompt: "Reason (10–1,000 characters):",
    adminBookingActionConfirm: "Confirm this administrative action on the booking?",
    adminReports: "Reports",
    adminVerifications: "Verifications",
    adminNoRecords: "Nothing to display.",
    adminSuspend: "Suspend",
    adminUnsuspend: "Reactivate",
    suspensionPrompt: "Suspension reason to record:",
    suspensionConfirm: "Suspend this account? Marketplace actions will be blocked.",
    adminNotePrompt: "Moderation note (optional):",
    propertyPublish: "Publish",
    propertyHide: "Hide",
    propertyRemove: "Remove",
    propertyRemoveConfirm: "Remove this listing from the marketplace?",
    propertyModerationStatusLabels: {
      published: "Published",
      hidden: "Hidden",
      removed: "Removed"
    },
    reportReviewing: "Reviewing",
    reportResolve: "Resolve",
    reportDismiss: "Dismiss",
    verificationApprove: "Approve",
    verificationReject: "Reject",
    openDocument: "Open private document",
    reportStatusLabels: {
      open: "Open",
      reviewing: "Reviewing",
      resolved: "Resolved",
      dismissed: "Dismissed"
    },
    bookingStatusLabels: {
      pending: "Pending",
      accepted: "Accepted",
      rejected: "Rejected",
      cancelled: "Cancelled",
      completed: "Completed",
      checked_out: "Checked out",
      expired: "Expired"
    },
    bookingNotificationTypes: {
      booking_request: "New booking request",
      booking_accepted: "Your booking was accepted",
      booking_rejected: "Your booking request was rejected",
      booking_cancelled: "A booking was cancelled",
      booking_completed: "Your booking is complete",
      hotel_booking_request: "New hotel booking request",
      hotel_booking_instant: "New instant hotel booking",
      hotel_booking_accepted: "Hotel booking confirmed",
      hotel_booking_rejected: "Hotel booking request rejected",
      hotel_booking_cancelled: "Hotel booking cancelled",
      hotel_booking_expired: "Hotel booking request expired",
      hotel_waitlist_available: "A room may now be available for your hotel waitlist request"
    }
  },
  ar: {
    home: "الرئيسية", explore: "اكتشف", manage: "إدارة",
    ai: "LocaHome AI", favorites: "المفضلة", add: "أضف عقاراً",
    categoriesNav: "الفئات",
    openMenu: "افتح القائمة", closeMenu: "أغلق القائمة",
    eyebrow: "عالمك العقاري",
    heroTitle: "اعثر على مكانك.", heroSub: "وابنِ مستقبلك.",
    heroDesc: "اكتشف العقارات وأدر ممتلكاتك واعثر على منزلك القادم مع LocaHome.",
    exploreBtn: "اكتشف العقارات", listBtn: "اعرض عقارك",
    slogan: "تحكّم في إقامتك.", welcome: "مرحباً بك في LocaHome",
    heroSearchTitle: "اعثر على منزلك القادم",
    heroLocation: "المدينة أو الوجهة",
    heroBudget: "الميزانية القصوى",
    heroSearchButton: "ابحث",
    discoverAction: "اكتشف العقارات",
    manageAction: "أدر عقاراتي",
    aiAction: "اكتشف LocaHome AI",
    discover: "اكتشف مكانك القادم",
    featuredTitle: "عقارات مميزة",
    featuredDesc: "مجموعة من الإعلانات المنشورة على LocaHome.",
    featuredEmpty: "لا توجد إعلانات منشورة حالياً. ستظهر الإعلانات الجديدة هنا.",
    journeyEyebrow: "رحلتك العقارية",
    journeyTitle: "مساحة واحدة لكل خطوة في مشروعك العقاري.",
    rentPathwayTitle: "استئجار عقار",
    rentPathwayDesc: "تصفح خيارات الإيجار اليومي والأسبوعي والشهري والسنوي.",
    rentPathwayAction: "استكشف العقارات للإيجار",
    servicesPathwayTitle: "الخدمات العقارية",
    servicesPathwayDesc: "يمكن لمقدمي الخدمات عرض ملفاتهم المهنية وإدارة نشاطهم من مساحتهم الشخصية.",
    servicesPathwayAction: "المساحة المهنية",
    yourFavorites: "عقاراتك المفضلة", properties: "اكتشف العقارات",
    propertyDesc: "اعثر على العقار الذي يشبهك.",
    search: "ابحث حسب المدينة أو نوع العقار...",
    browseCategories: "تصفح حسب الفئة",
    whyTitle: "العقارات، بطريقتك",
    whyDesc: "أدوات واضحة لاستكشاف رحلتك العقارية ومقارنتها وإدارتها.",
    whyLiveTitle: "إعلانات حقيقية",
    whyLiveDesc: "العقارات المعروضة مأخوذة من الإعلانات المنشورة في قاعدة LocaHome.",
    whyToolsTitle: "مساحة متكاملة",
    whyToolsDesc: "بحث متقدم ومفضلة وملفات شخصية ورسائل ومساعد في مكان واحد.",
    whyMarketsTitle: "سوق واحد وتجربة سلسة",
    whyMarketsDesc: "تجربة كراء عالمية واضحة وسهلة، تتكيف مع الوجهات والأسواق المحلية.",
    propertiesLoadError: "تعذر تحميل الإعلانات: ",
    listingsNotConfigured: "اربط Supabase لعرض إعلانات عقارية حقيقية.",
    noImage: "لم يتم توفير صورة",
    addFavoriteLabel: "أضف إلى المفضلة",
    removeFavoriteLabel: "أزل من المفضلة",
    all: "جميع عقارات الكراء", rent: "للكراء",
    showAll: "عرض الكل", loading: "جاري تحميل العقارات...",
    beds: "غرف النوم", baths: "الحمامات",
    view: "عرض التفاصيل", noProperties: "لم يتم العثور على عقارات",
    noPropertiesDesc: "جرب بحثاً آخر.",
    reset: "إعادة ضبط البحث",
    dashboard: "أدر إقامتك",
    dashboardSubtitle: "تابع إقامتك وطلباتك ومحادثاتك في مكان واحد.",
    dashboardNavigation: "التنقل في لوحة التحكم",
    upcomingAndActive: "الإقامات القادمة والجارية",
    upcomingStays: "القادمة",
    activeStays: "الجارية",
    bookingRequests: "طلبات الحجز",
    noActiveStays: "لا توجد إقامات جارية أو قادمة.",
    noBookingRequests: "لا توجد طلبات قيد الانتظار.",
    messagesAndNotifications: "الرسائل",
    myBookings: "حجوزاتي",
    profileSettings: "الملف الشخصي والإعدادات",
    listed: "العقارات المنشورة", saved: "المفضلة المحفوظة",
    contacts: "طلبات التواصل", myProperties: "العقارات المتاحة",
    delete: "حذف", viewShort: "عرض",
    assistant: "المساعد العقاري الذكي",
    meetAI: "اكتشف LocaHome AI",
    aiDesc: "مساعد عقاري قائم على قواعد واضحة، دون ربط بمزود ذكاء اصطناعي خارجي.",
    coming: "تجربة الذكاء الاصطناعي قريباً",
    aiRuleNotice: "مساعد قائم على قواعد واضحة. لا يوجد نموذج ذكاء اصطناعي خارجي متصل.",
    aiWelcome: "مرحباً! يمكنني البحث في الإعلانات المنشورة، ومقارنة عقارات حقيقية، وتقديم تقدير استرشادي من إعلانات مشابهة، أو شرح الإجراءات العقارية العامة.",
    aiSuggestions: "ما الذي تريد القيام به؟",
    aiPlaceholder: "اكتب سؤالاً عقارياً…",
    aiSend: "إرسال",
    aiBudgetPrompt: "ابحث عن عقارات ضمن ميزانيتي",
    aiCityPrompt: "اقترح عقارات في مدينة",
    aiComparePrompt: "قارن العقارات المحددة",
    aiEstimatePrompt: "قدّر سعر الكراء أو البيع",
    aiProcedurePrompt: "اشرح الإجراءات العقارية",
    aiBudgetTitle: "البحث ضمن ميزانيتك",
    aiCityTitle: "البحث في مدينة",
    aiCompareTitle: "مقارنة الإعلانات المنشورة",
    aiEstimateTitle: "تقدير عقاري استرشادي",
    aiBudgetInstruction: "اختر الحد الأقصى للميزانية والعملة. ستظهر إعلانات Supabase المطابقة فقط.",
    aiCityInstruction: "أدخل مدينة للبحث في الإعلانات المنشورة.",
    aiCompareInstruction: "اختر عقارين منشورين على الأقل. تعتمد المقارنة على بيانات الإعلان المحفوظة.",
    aiEstimateInstruction: "أدخل المدينة ونوع الإعلان والمساحة والعملة. يعتمد الحساب على الإعلانات المشابهة المحفوظة.",
    aiBudgetAmount: "الحد الأقصى للميزانية",
    aiBudgetInvalid: "أدخل ميزانية قصوى صحيحة أكبر من صفر.",
    aiSelectCity: "المدينة",
    aiCityRequired: "أدخل مدينة للمتابعة.",
    aiTargetArea: "المساحة المراد تقديرها (م²)",
    aiAreaInvalid: "أدخل مساحة صحيحة أكبر من صفر.",
    aiFindListings: "ابحث عن عقارات",
    aiCompareSelected: "قارن المحدد",
    aiEstimateAction: "احسب التقدير",
    aiNeedTwoProperties: "اختر عقارين منشورين على الأقل للمقارنة.",
    aiNoLiveListings: "لا توجد حالياً إعلانات حقيقية من Supabase. لا يستخدم المساعد أمثلة العرض التجريبي.",
    aiNoBudgetMatches: "لا يوجد إعلان حقيقي يطابق هذه الميزانية والعملة.",
    aiNoCityMatches: "لم يتم العثور على إعلان حقيقي في هذه المدينة.",
    aiDataUnavailable: "Supabase غير مُهيأ، لذلك لا يمكنني تقديم توصيات عقارية حقيقية.",
    aiSearchError: "تعذر البحث في Supabase: ",
    aiBudgetResults: "الإعلانات الحقيقية ضمن الميزانية: ",
    aiCityResults: "الإعلانات الحقيقية التي عُثر عليها في المدينة: ",
    aiViewProperty: "عرض العقار",
    aiCompareResults: "مقارنة الإعلانات المنشورة المحددة.",
    aiLocation: "الموقع",
    aiEstimateComputed: "تقدير استرشادي يستند إلى الإعلانات المشابهة المتاحة.",
    aiEstimateRange: "النطاق الاسترشادي",
    aiEstimateBasis: "يستند النطاق إلى أدنى وأعلى سعر للمتر المربع في {count} إعلانات مطابقة لمساحة {area} م² في {city}.",
    aiEstimateNoComparables: "يلزم وجود إعلانين حقيقيين على الأقل في المدينة نفسها وبنوع الإعلان والعملة نفسيهما لحساب نطاق استرشادي.",
    aiEstimateDisclaimer: "هذا تقدير استرشادي غير رسمي، وليس تقييماً معتمداً أو استشارة مالية.",
    aiProcedureResponse: "للكراء: 1) حدد المدة والميزانية ومواصفات السكن؛ 2) تحقق من هوية المالك ومعلومات الإعلان؛ 3) قم بزيارة العقار أو اطلب جولة بالفيديو؛ 4) اقرأ عقد الكراء وشروط الضمان والإلغاء قبل التوقيع؛ 5) احتفظ بنسخة من العقد وإثباتات الأداء.",
    aiUnsupported: "أعمل بقواعد واضحة ولا أستخدم نموذجاً لغوياً متصلاً. جرّب أحد الاقتراحات أو اسأل عن إجراء عقاري عام.",
    openAssistant: "افتح LocaHome AI",
    footerExplore: "اكتشف",
    footerManage: "مساحتك",
    footerContact: "دعم LocaHome",
    footerContactDesc: "فريقنا هنا لمساعدتك والإجابة عن استفساراتك.",
    supportNav: "الدعم", supportTitle: "تحتاج إلى مساعدة؟ نحن هنا.",
    supportDesc: "عندك سؤال حول الحجز أو الإعلان أو حسابك؟ تواصل مباشرة مع فريق LocaHome.",
    supportPhone: "اتصل بفريقنا", supportEmail: "راسلنا عبر البريد",
    supportAvailability: "مساعدة LocaHome",
    supportCenterTitle: "مركز المساعدة",
    supportTicketIntro: "أرسل طلب مساعدة خاصاً وتابع رد فريقنا من حسابك.",
    supportCategory: "موضوع الطلب", supportSubject: "الموضوع", supportMessage: "اشرح المشكلة",
    supportSend: "إرسال الطلب", supportSending: "جارٍ الإرسال…", supportSent: "تم إرسال طلبك.",
    supportHistory: "طلباتي", supportNoTickets: "لا توجد طلبات حالياً.",
    supportStatusOpen: "مفتوح", supportStatusAnswered: "تم الرد", supportStatusClosed: "مغلق",
    supportReply: "رد LocaHome", supportAdminInbox: "طلبات العملاء", supportAdminReply: "إرسال الرد",
    supportReplyPlaceholder: "اكتب الرد…", supportReplySent: "تم حفظ الرد.", supportLoadError: "تعذر تحميل الدعم: ",
    supportCategoryBooking: "حجز", supportCategoryProperty: "كراء / إعلان", supportCategoryHotel: "فندق / رياض",
    supportCategoryAccount: "الحساب", supportCategoryPayment: "الدفع", supportCategorySafety: "السلامة", supportCategoryOther: "أخرى",
    footerBrowseListings: "تصفح الإعلانات",
    footerMessages: "افتح رسائلي",
    footerLanguage: "اللغة",
    footerRights: "جميع الحقوق محفوظة.",
    rights: "جميع الحقوق محفوظة.",
    details: "تفاصيل العقار", savedFavorite: "♥ تمت الإضافة للمفضلة",
    addFavorite: "♡ أضف إلى المفضلة",
    propertyPage: "تفاصيل العقار",
    backToListings: "العودة إلى الإعلانات",
    detailLoading: "جارٍ تحميل الإعلان…",
    tryAgain: "أعد المحاولة",
    detailNotFound: "هذا الإعلان غير موجود أو لم يعد متاحاً.",
    detailLoadError: "تعذر تحميل هذا الإعلان: ",
    detailDataUnavailable: "اربط Supabase لعرض هذا الإعلان.",
    overview: "حول هذا العقار",
    gallery: "صور العقار",
    openFullscreen: "عرض الصورة بملء الشاشة",
    previousPhoto: "الصورة السابقة",
    nextPhoto: "الصورة التالية",
    closeGallery: "إغلاق المعرض",
    shareProperty: "مشاركة الإعلان",
    copyLink: "نسخ الرابط",
    linkCopied: "تم نسخ الرابط.",
    linkCopyError: "تعذر نسخ الرابط: ",
    shareError: "تعذرت المشاركة: ",
    shareSuccess: "تمت مشاركة الإعلان.",
    copyUnavailable: "تعذر على المتصفح نسخ الرابط.",
    map: "الموقع",
    mapUnavailable: "لا تتوفر إحداثيات مؤكدة لهذا الإعلان. لن نعرض خريطة لتجنب تخمين الموقع الدقيق.",
    mapVerified: "الموقع المؤكد المسجل لهذا الإعلان.",
    similarProperties: "عقارات مشابهة",
    noSimilarProperties: "لا تتوفر حالياً عقارات مشابهة أخرى.",
    noDescription: "لم يتم تقديم وصف.",
    imageList: "روابط صور إضافية (رابط واحد في كل سطر، اختياري)",
    imageListHint: "يجب أن تستخدم الروابط HTTP أو HTTPS. تُستخدم الصورة الأولى كصورة رئيسية.",
    invalidGalleryUrl: "تحقق من روابط الصور؛ يُقبل HTTP أو HTTPS فقط.",
    addPhotos: "إضافة صور",
    photoRequirements: "JPEG أو PNG أو WebP · 10 ميغابايت كحد أقصى للصورة · 12 صورة كحد أقصى",
    photoCount: "الصور المحددة",
    coverPhoto: "الغلاف",
    addPhotoByUrl: "إضافة صورة عبر رابط",
    photoUrlPlaceholder: "https://example.com/photo.jpg",
    addPhotoUrl: "إضافة الرابط",
    photoUrlInvalid: "أدخل رابط صورة صالحاً يبدأ بـ HTTP أو HTTPS.",
    unsupportedImage: "اختر صورة بصيغة JPEG أو PNG أو WebP.",
    imageTooLarge: "يجب ألا يتجاوز حجم كل صورة 10 ميغابايت.",
    maxPhotosReached: "يمكنك إضافة 12 صورة كحد أقصى.",
    removePhoto: "حذف هذه الصورة",
    makeCover: "اختيارها كصورة الغلاف",
    movePhotoEarlier: "تحريك الصورة إلى اليسار",
    movePhotoLater: "تحريك الصورة إلى اليمين",
    editProperty: "تعديل العقار",
    updateProperty: "حفظ التعديلات",
    savingProperty: "جارٍ الحفظ…",
    propertySaveError: "تعذر حفظ العقار: ",
    photoUploadError: "تعذر تحميل الصورة: ",
    photoCleanupWarning: "تعذر حذف الصور الجديدة غير المستخدمة: ",
    conversationProfilesError: "تعذر تحميل صور الملف الشخصي للمحادثات: ",
    marketplace: "سوق LOCAHOME",
    authEyebrow: "مساحتك في LOCAHOME",
    addTitle: "إضافة عقار",
    title: "عنوان العقار", city: "المدينة", listing: "نوع الإعلان",
    price: "الثمن", area: "المساحة (م²)",
    bedrooms: "غرف النوم", bathrooms: "الحمامات",
    advancedFilters: "فلاتر متقدمة",
    clearAllFilters: "مسح جميع الفلاتر",
    allOptions: "الكل",
    unspecified: "غير محدد",
    listingPurpose: "نوع الإعلان",
    propertyType: "نوع العقار",
    propertyTypeNames: {
      Apartment: "شقة",
      House: "منزل",
      Villa: "فيلا",
      Studio: "استوديو",
      Other: "أخرى"
    },
    minimumPrice: "السعر الأدنى",
    maximumPrice: "السعر الأقصى",
    minimumArea: "المساحة الدنيا (م²)",
    maximumArea: "المساحة القصوى (م²)",
    minimumBedrooms: "الحد الأدنى لغرف النوم",
    minimumBathrooms: "الحد الأدنى للحمامات",
    sortBy: "ترتيب حسب",
    newestFirst: "الأحدث أولاً",
    priceAscending: "السعر من الأقل إلى الأعلى",
    priceDescending: "السعر من الأعلى إلى الأقل",
    matchingProperties: "عقارات مطابقة",
    searchingProperties: "جارٍ البحث عن العقارات…",
    searchError: "تعذر البحث عن العقارات: ",
    invalidRange: "لا يمكن أن تكون القيمة الدنيا أكبر من القيمة القصوى.",
    currencyPriceHint: "تُستخدم عملة وفترة تسعير كل إعلان؛ وتُرتب العملات والفترات المختلفة بشكل منفصل. اختر نوع الإعلان للبحث ضمن فترة تسعير واحدة.",
    image: "رابط الصورة (اختياري)", imagePlaceholder: "رابط الصورة",
    description: "الوصف", publish: "نشر العقار",
    confirmDelete: "هل تريد فعلاً حذف هذا العقار؟",
    listingDeleteConfirm: "واش متأكد بغيتي تحذف هاد الإعلان نهائياً؟ هاد العملية ما يمكنش التراجع عليها.",
    listingDeleting: "جارٍ الحذف…",
    listingDeleteError: "تعذر حذف الإعلان: ",
    listingHasBookings: "ما يمكنش نحذفو نهائياً حيث مرتبط بسجل الحجوزات.",
    listingArchiveConfirm: "هاد الإعلان مرتبط بحجوزات. واش بغيتي تحيدو من الإعلانات النشيطة وتخلي سجل الحجوزات محفوظ؟",
    listingArchivedNotice: "تأرشف الإعلان، وبقى سجل الحجوزات محفوظ.",
    listingRestoredNotice: "ترجع الإعلان لقائمة الإعلانات النشيطة.",
    archivedListings: "الإعلانات المؤرشفة",
    restoreListing: "استرجاع",
    publishError: "تعذر النشر: ", deleteError: "خطأ: ",
    demoMode: "وضع تجريبي: تحقق من الاتصال بقاعدة البيانات.",
    rentType: "كراء",
    dailyRental: "كراء يومي",
    weeklyRental: "كراء أسبوعي",
    monthlyRental: "كراء شهري",
    yearlyRental: "كراء سنوي",
    rentalPeriod: "فترة التسعير",
    rentalPeriods: {
      daily: "يوم", weekly: "أسبوع", monthly: "شهر", yearly: "سنة"
    },
    rentalPeriodSuffixes: {
      daily: "يوم", weekly: "أسبوع", monthly: "شهر", yearly: "سنة"
    },
    availability: "التوفر",
    availableFrom: "متاح ابتداءً من",
    availableUntil: "متاح حتى",
    checkIn: "تسجيل الوصول",
    checkOut: "تسجيل المغادرة",
    invalidAvailabilityDates: "يجب أن يكون تاريخ الانتهاء مساوياً لتاريخ البدء أو لاحقاً له.",
    available: "متاح",
    currentlyRented: "مؤجر حالياً",
    temporarilyUnavailable: "التوفر غير مؤكد",
    nextAvailable: "موعد التوفر التالي",
    availabilityCalendar: "تقويم التوفر",
    occupied: "مشغول",
    availableDate: "متاح",
    unknownAvailability: "التوفر غير مؤكد",
    previousMonth: "الشهر السابق",
    nextMonth: "الشهر التالي",
    loadingAvailability: "جارٍ تحميل التوفر…",
    availabilityLoadError: "تعذر تحميل تقويم التوفر: ",
    availabilitySaveError: "تعذر حفظ التوفر: ",
    availabilityStatus: "حالة التوفر",
    addOccupancy: "تحديد فترة غير متاحة",
    rentalStart: "غير متاح ابتداءً من",
    rentalEnd: "غير متاح إلى غاية",
    savePeriod: "حفظ فترة عدم التوفر",
    editPeriod: "تعديل",
    cancelPeriod: "إلغاء الفترة",
    cancelPeriodConfirm: "هل تريد حذف فترة عدم التوفر هذه؟",
    occupancyOverlap: "تتداخل هذه الفترة مع فترة إيجار مؤكدة أخرى.",
    noOccupancyPeriods: "لا توجد فترات عدم توفر مسجلة.",
    availabilityDataUnavailable: "اربط Supabase لإدارة التوفر.",
    login: "تسجيل الدخول", signup: "إنشاء حساب",
    logout: "تسجيل الخروج", email: "البريد الإلكتروني",
    password: "كلمة المرور", noAccount: "ليس لديك حساب؟",
    authUnavailable: "خدمة المصادقة غير متاحة.",
    passwordTooShort: "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.",
    forgotPassword: "هل نسيت كلمة المرور؟",
    resetPasswordTitle: "إعادة تعيين كلمة المرور",
    newPassword: "كلمة المرور الجديدة",
    confirmPassword: "تأكيد كلمة المرور",
    passwordMismatch: "كلمتا المرور غير متطابقتين.",
    sendResetLink: "إرسال رابط إعادة التعيين",
    passwordResetSent: "إذا كان هذا البريد مرتبطاً بحساب، فسيصلك رابط لإعادة تعيين كلمة المرور.",
    passwordUpdated: "تم تحديث كلمة المرور. يمكنك إغلاق هذه النافذة.",
    passwordRecoveryExpired: "هذا الرابط غير صالح أو انتهت صلاحيته. اطلب رابطاً جديداً.",
    updatePassword: "حفظ كلمة المرور الجديدة",
    haveAccount: "لديك حساب بالفعل؟",
    loginTitle: "مرحباً بك في LocaHome", signupTitle: "أنشئ حسابك في LocaHome",
    loginButton: "دخول", signupButton: "إنشاء الحساب",
    authError: "حدث خطأ: ",
    authEmailRateLimited: "وصلت خدمة البريد الإلكتروني إلى حد الإرسال. حاول لاحقاً أو تواصل مع الدعم.",
    checkEmail: "تحقق من بريدك الإلكتروني لتأكيد التسجيل.",
    accountRequired: "سجل الدخول لنشر عقار.",
    accountWelcome: "متصل باسم",
    close: "إغلاق",
    profile: "الملف الشخصي",
    myProfile: "ملفي الشخصي",
    editProfile: "تعديل الملف الشخصي",
    saveProfile: "حفظ الملف الشخصي",
    savingProfile: "جارٍ الحفظ…",
    profileSaved: "تم حفظ الملف الشخصي.",
    profileLoadError: "تعذر تحميل الملف الشخصي: ",
    profileSaveError: "تعذر حفظ الملف الشخصي: ",
    invalidAvatar: "أدخل رابط صورة صالحاً يبدأ بـ HTTP أو HTTPS.",
    notSet: "غير محدد",
    profileName: "الاسم الكامل",
    age: "العمر",
    birthYear: "سنة الازدياد",
    calculatedAge: "العمر المحسوب",
    nationalId: "رقم البطاقة الوطنية",
    privateDetailsNote: "هذه المعلومات خاصة ولا تظهر إلا لك.",
    bankDetailsTitle: "الحساب البنكي لاستلام الأرباح",
    bankAccountHolder: "صاحب الحساب",
    bankName: "اسم البنك",
    bankCountry: "بلد البنك",
    bankRib: "RIB المغربي (24 رقماً)",
    bankIban: "IBAN",
    bankSwift: "رمز SWIFT / BIC (اختياري)",
    showBankDetails: "إظهار المعلومات البنكية",
    hideBankDetails: "إخفاء المعلومات البنكية",
    bankDetailsHint: "هذه المعلومات خاصة، وتُستخدم فقط لإعداد التحويلات بعد التحقق.",
    bankDetailsIncomplete: "لحفظ الحساب البنكي، أدخل اسم صاحب الحساب والبنك والبلد ورقم RIB أو IBAN.",
    invalidMoroccanRib: "يجب أن يتكون RIB المغربي من 24 رقماً بالضبط.",
    invalidIban: "رقم IBAN غير صالح. تحقق من الطول ورمز التحقق.",
    invalidSwift: "يجب أن يتكون رمز SWIFT/BIC من 8 أو 11 حرفاً ورقماً.",
    phone: "الهاتف",
    country: "البلد",
    morocco: "المغرب",
    france: "فرنسا",
    avatarUrl: "رابط صورة الملف الشخصي",
    choosePhoto: "اختيار صورة",
    removeAvatar: "حذف الصورة",
    avatarCleanupWarning: "تم حفظ الصورة، لكن تعذر حذف الصورة السابقة: ",
    selectedRoles: "نوع الحساب",
    rolesRequired: "اختر دوراً واحداً على الأقل يناسبك.",
    currency: "العملة",
    myListings: "عقاراتي المنشورة",
    myFavorites: "عقاراتي المفضلة",
    noListings: "لم تنشر أي عقار بعد.",
    noFavorites: "لا توجد عقارات مفضلة محفوظة بعد.",
    roleNames: {
      owner: "مضيف — مالك شقة أو فندق",
      tenant: "مستأجر",
      agent: "وكيل عقاري",
      agency: "وكالة",
      investor: "مستثمر",
      service_provider: "مقدم خدمات"
    },
    roleSummaries: {
      owner: "انشر وأدر الشقق والفنادق ديالك.",
      tenant: "راجع العقارات التي حفظتها.",
      agent: "أدر الإعلانات التي تنشرها.",
      agency: "أدر الإعلانات التي تنشرها.",
      investor: "تابع إعلاناتك والعقارات المحفوظة.",
      service_provider: "راجع تفاصيل ملفك المهني."
    },
    messages: "الرسائل",
    contactOwner: "تواصل مع المالك",
    contactingOwner: "جارٍ فتح المحادثة…",
    ownerUnavailable: "لم يتم تحديد مالك لهذا العقار.",
    ownProperty: "لا يمكنك بدء محادثة مع نفسك.",
    noConversations: "لا توجد محادثات بعد.",
    selectConversation: "اختر محادثة لعرض الرسائل.",
    unknownProperty: "عقار",
    noMessages: "لا توجد رسائل بعد.",
    messagePlaceholder: "اكتب رسالتك…",
    sendMessage: "إرسال",
    sendingMessage: "جارٍ الإرسال…",
    you: "أنت",
    otherParticipant: "المشارك الآخر",
    unreadMessages: "رسائل غير مقروءة",
    conversationLoadError: "تعذر تحميل المحادثات: ",
    messageLoadError: "تعذر تحميل الرسائل: ",
    conversationCreateError: "تعذر فتح المحادثة: ",
    messageSendError: "تعذر إرسال الرسالة: ",
    realtimeFallback: "الرسائل الفورية غير متاحة؛ يتم تحديث الرسائل والإشعارات تلقائياً كل 10 ثوانٍ.",
    notifications: "الإشعارات",
    newMessageNotification: "رسالة جديدة",
    read: "مقروء",
    unread: "غير مقروء",
    markRead: "تحديد كمقروء",
    markAllRead: "تحديد الكل كمقروء",
    noNotifications: "لا توجد إشعارات.",
    notificationsLoadError: "تعذر تحميل الإشعارات: ",
    notificationsUpdateError: "تعذر تحديث الإشعارات: ",
    notificationOpenError: "تعذر فتح هذه المحادثة: ",
    bookingTitle: "احجز هذا العقار",
    bookings: "الإقامات والطلبات",
    tenantBookings: "طلبات الإيجار الخاصة بي",
    ownerBookings: "طلبات الحجز",
    bookingHistory: "سجل الحجوزات",
    bookingDates: "تواريخ الإقامة",
    bookingMessage: "رسالة إلى المالك (اختيارية)",
    bookingMessagePlaceholder: "أضف ملاحظة إلى مالك العقار…",
    bookingTotal: "الإجمالي التقديري",
    bookingUnitPrice: "السعر",
    bookingBillingNote: "تاريخ المغادرة غير مشمول. تُحسب كل فترة بدأت كاملة: ليالٍ يومية، أو أسابيع من 7 ليالٍ، أو أشهر من 30 ليلة، أو سنوات من 365 ليلة.",
    bookingNights: "ليالٍ",
    selectCheckIn: "اختر تاريخ وصول متاحاً.",
    selectCheckOut: "اختر تاريخ مغادرة متاحاً.",
    dateRangeUnavailable: "ليلة واحدة أو أكثر من التواريخ المحددة غير متاحة.",
    requestBooking: "إرسال طلب الحجز",
    requestingBooking: "جارٍ إرسال الطلب…",
    bookingSubmitted: "تم إرسال الطلب. لم يتم تأكيد الحجز.",
    bookingLoadError: "تعذر تحميل الحجوزات: ",
    bookingRequestError: "تعذر إرسال طلب الحجز: ",
    bookingActionError: "تعذر تحديث الحجز: ",
    bookingConflict: "لم تعد هذه التواريخ متاحة. اختر تواريخ أخرى.",
    bookingUnavailable: "لا يمكن حجز هذا العقار في هذه التواريخ.",
    bookingLoginRequired: "سجل الدخول لإرسال طلب حجز.",
    bookingIdentityRequired: "باش تحجز، خاصك ترفع صورة واضحة للبطاقة الوطنية فخانة التحقق من الهوية. الحجز غادي يتفتح من بعد ما LocaHome تصادق على الوثيقة.",
    bookingPriceInvalid: "لا يحتوي الإعلان على سعر صالح لحساب الإجمالي.",
    noBookings: "لا توجد حجوزات بعد.",
    tenantDetails: "ملف المستأجر",
    acceptBooking: "قبول",
    rejectBooking: "رفض",
    cancelBooking: "إلغاء الحجز",
    cancelBookingRequest: "إلغاء الطلب",
    completeBooking: "تحديد كمكتمل",
    bookingProperty: "عرض العقار",
    bookingConversation: "مراسلة الطرف الآخر",
    cancelBookingConfirm: "هل تريد إلغاء هذا الحجز المقبول؟",
    cancelBookingRequestConfirm: "هل تريد إلغاء طلب الحجز؟",
    trustCenter: "الثقة والأمان",
    trustSubtitle: "تقييمات الإقامة والتحقق والبلاغات.",
    reviewTitle: "تقييم إقامتك",
    reviewPrompt: "اكتملت إقامتك. شارك تجربتك.",
    reviewRating: "التقييم من 5",
    reviewComment: "مراجعتك",
    reviewPlaceholder: "صف تجربتك الفعلية…",
    submitReview: "إرسال التقييم",
    reviewSuccess: "تم نشر تقييمك.",
    reviewError: "تعذر نشر التقييم: ",
    reviewAlreadyExists: "سبق أن قيّمت هذه الإقامة.",
    trustDataError: "تتطلب بعض ميزات الثقة تطبيق أحدث ترحيل لـ Supabase: ",
    statusHistory: "سجل حالات الحجز",
    statusHistoryReason: "ملاحظة الإشراف",
    cancellationRules: "لا تخصم LocaHome أي مدفوعات. يمكن للمستأجر إلغاء الطلب المعلق، ويمكن للمالك إلغاء الحجز المقبول.",
    propertyReviews: "تقييمات الضيوف",
    noReviews: "لا توجد تقييمات منشورة حالياً.",
    ratingSummary: "متوسط التقييم",
    reviewCount: "تقييم",
    propertyVerified: "عقار موثّق",
    profileVerified: "هوية موثّقة",
    reportProperty: "الإبلاغ عن العقار",
    reportAccount: "الإبلاغ عن المالك",
    reportReason: "السبب",
    reportTarget: "الإبلاغ عن",
    reportTargetProperty: "العقار",
    reportTargetAccount: "المالك",
    reportDescription: "تفاصيل البلاغ",
    reportPlaceholder: "صف المشكلة (من 10 إلى 2000 حرف)…",
    reportSubmit: "إرسال البلاغ",
    reportSuccess: "تم إرسال البلاغ إلى فريق الإشراف.",
    reportError: "تعذر إرسال البلاغ: ",
    reasonFraud: "احتيال أو إعلان مريب",
    reasonMisleading: "معلومات مضللة",
    reasonSafety: "السلامة",
    reasonHarassment: "مضايقة",
    reasonOther: "أخرى",
    verificationTitle: "طلب التحقق",
    verificationIdentity: "التحقق من هويتي",
    verificationIdentityHint: "حمّل الوجه الأمامي والخلفي للبطاقة الوطنية، أو ملف PDF واضح. الوثيقة تبقى سرية ولا تراجعها إلا إدارة LocaHome.",
    verificationHost: "طلب صفة مضيف Hôte",
    verificationHostHint: "أرفق وثيقة الهوية وإثبات الملكية أو تفويضاً بالكراء. وبالنسبة للفنادق والإيواء السياحي، أرفق التراخيص المطلوبة حسب النشاط.",
    hostApplicationReady: "تم التحقق من هويتك. يمكنك الآن طلب صفة مضيف عبر إرسال الوثائق المطلوبة.",
    hostApplicationPending: "طلب صفة المضيف ديالك كيتراجع دابا من طرف LocaHome. النشر ممنوع حتى تتم الموافقة عليه.",
    hostApplicationApproved: "تمت الموافقة على صفة المضيف. يمكنك الآن نشر عقاراتك.",
    hostListingApprovalRequired: "خاص التحقق من الهوية والموافقة على طلب صفة المضيف قبل نشر أي إعلان.",
    verificationHostFilesLimit: "لطلب صفة المضيف، أرفق وثيقتين على الأقل و5 وثائق كحد أقصى.",
    verificationProfileIncomplete: "أكمل ملفك الشخصي (الاسم والهاتف والمدينة والعمر ورقم البطاقة الوطنية) قبل طلب صفة المضيف. يجب أن يكون عمرك 18 سنة على الأقل.",
    verificationCompleteProfile: "إكمال ملفي الشخصي",
    verificationProperty: "التحقق من عقار",
    verificationPropertyId: "معرّف العقار",
    verificationFiles: "المستندات الداعمة (PDF أو JPEG أو PNG أو WebP)",
    verificationFilesLimit: "اختر من ملف إلى 5 ملفات، بحد أقصى 20 ميغابايت لكل ملف.",
    verificationPrivateNote: "تُحفظ المستندات في مساحة خاصة ولا يمكن رؤيتها إلا لك وللمشرفين المصرح لهم.",
    verificationSubmit: "إرسال الطلب",
    verificationUploadError: "تعذر رفع المستندات: ",
    verificationSubmitError: "تعذر إرسال الطلب: ",
    verificationSuccess: "تم إرسال طلب التحقق.",
    verificationNoRequests: "لا توجد طلبات تحقق.",
    verificationPending: "قيد الانتظار",
    verificationApproved: "مقبول",
    verificationRejected: "مرفوض",
    adminTitle: "الإدارة",
    adminSubtitle: "إجراءات للمشرفين المصرح لهم فقط.",
    adminLoading: "جارٍ تحميل بيانات الإدارة…",
    adminError: "تعذر تحميل بيانات الإدارة: ",
    adminActionError: "تعذر تنفيذ الإجراء: ",
    adminRefresh: "تحديث",
    adminUsers: "الحسابات",
    adminProperties: "الإعلانات",
    adminBookings: "الحجوزات",
    adminHotels: "الفنادق للمراجعة",
    adminRejectBooking: "رفض الطلب",
    adminCancelBooking: "إلغاء الحجز",
    adminCompleteBooking: "إنهاء الإقامة",
    adminBookingReasonPrompt: "السبب (من 10 إلى 1000 حرف):",
    adminBookingActionConfirm: "هل تؤكد هذا الإجراء الإداري على الحجز؟",
    adminReports: "البلاغات",
    adminVerifications: "طلبات التحقق",
    adminNoRecords: "لا توجد عناصر لعرضها.",
    adminSuspend: "إيقاف",
    adminUnsuspend: "إعادة التفعيل",
    suspensionPrompt: "سبب الإيقاف:",
    suspensionConfirm: "هل تريد إيقاف هذا الحساب؟ ستُمنع إجراءات السوق.",
    adminNotePrompt: "ملاحظة الإشراف (اختيارية):",
    propertyPublish: "نشر",
    propertyHide: "إخفاء",
    propertyRemove: "إزالة",
    propertyRemoveConfirm: "هل تريد إزالة هذا الإعلان من السوق؟",
    propertyModerationStatusLabels: {
      published: "منشور",
      hidden: "مخفي",
      removed: "محذوف"
    },
    reportReviewing: "قيد المراجعة",
    reportResolve: "حل البلاغ",
    reportDismiss: "إغلاق دون إجراء",
    verificationApprove: "موافقة",
    verificationReject: "رفض",
    openDocument: "فتح مستند خاص",
    reportStatusLabels: {
      open: "مفتوح",
      reviewing: "قيد المراجعة",
      resolved: "تم الحل",
      dismissed: "مغلق"
    },
    bookingStatusLabels: {
      pending: "قيد الانتظار",
      accepted: "مقبول",
      rejected: "مرفوض",
      cancelled: "ملغى",
      completed: "مكتمل",
      checked_out: "تم تسجيل المغادرة",
      expired: "انتهت صلاحيتها"
    },
    bookingNotificationTypes: {
      booking_request: "طلب حجز جديد",
      booking_accepted: "تم قبول حجزك",
      booking_rejected: "تم رفض طلب الحجز",
      booking_cancelled: "تم إلغاء حجز",
      booking_completed: "اكتمل حجزك",
      hotel_booking_request: "طلب حجز فندق جديد",
      hotel_booking_instant: "حجز فندقي فوري جديد",
      hotel_booking_accepted: "تم تأكيد حجز الفندق",
      hotel_booking_rejected: "تم رفض طلب حجز الفندق",
      hotel_booking_cancelled: "تم إلغاء حجز الفندق",
      hotel_booking_expired: "انتهت صلاحية طلب حجز الفندق",
      hotel_waitlist_available: "قد تكون غرفة توفرت لطلبك في لائحة انتظار الفندق"
    }
  },
  de,
  es,
  it
};

const appExtraTranslations = {
  fr:{
    allCurrenciesLabel:"Toutes les devises", bookingProgressLabel:"Progression de la réservation", updatingBookingStatus:"Mise à jour de la réservation…", amenitiesAndServices:"Équipements et services", hostLabel:"Hôte", hostMessageAvailable:"Vous pouvez maintenant lui écrire", openConversation:"Ouvrir la conversation", viewHostProfile:"Voir le profil de l’hôte", identityVerified:"Identité vérifiée", viewPublicProfile:"Voir mon profil public", countryPlaceholder:"Pays", ageRangeValidation:"L’âge doit être compris entre 18 et 120 ans.", hostVerification:"Demande Hôte", reservations:"Réservations", publishListing:"Publier un bien", myPosts:"Mes publications", backHome:"Retour à l’accueil", signInToViewProfile:"Connectez-vous pour consulter vos informations personnelles.",
    hotelOwnerEyebrow:"ESPACE HÔTELIER", hotelOwnerTitle:"Ajouter et gérer votre hôtel ou riad", hotelOwnerDescription:"Remplissez le formulaire pour enregistrer votre établissement et ajouter les chambres.", back:"Retour",
    hotelHeroKicker:"LE PLAISIR DE TROUVER LE BON ENDROIT", hotelHeroDescription:"Réservez des hôtels, des appartements et des locations de vacances partout dans le monde, en toute simplicité.", hotelBenefitsLabel:"Avantages LocaHome", secureBookingRequests:"Demandes sécurisées", worldwideStays:"Séjours partout dans le monde", supportWhenNeeded:"Assistance à votre écoute", whereToGo:"Où aimeriez-vous séjourner ?", checkInLabel:"Arrivée", checkOutLabel:"Départ", adultsLabel:"Adultes", childrenLabel:"Enfants", noChildren:"Aucun enfant", allStays:"Tous les séjours", homesApartments:"Logements", destinationsWorldwide:"Destinations dans le monde", homepageShortcuts:"Raccourcis de la page d’accueil", exploreStays:"Explorer les séjours", findYourPlace:"Trouvez votre logement", homeCategories:"Catégories", homeCategoriesDesc:"Appartements, maisons, villas", favoritesLabel:"Favoris", savedStays:"Vos séjours enregistrés", listYourProperty:"Publier un logement", forHosts:"Pour les hôtes", homeBenefits:"Les avantages LocaHome", multipleDestinations:"Plusieurs destinations", secureRequests:"Demandes sécurisées", dedicatedSupport:"Assistance dédiée", trustedCommunity:"Communauté de confiance"
  },
  en:{
    allCurrenciesLabel:"All currencies", bookingProgressLabel:"Booking progress", updatingBookingStatus:"Updating booking status…", amenitiesAndServices:"Amenities & services", hostLabel:"Host", hostMessageAvailable:"You can now message the host", openConversation:"Open conversation", viewHostProfile:"View host profile", identityVerified:"Identity verified", viewPublicProfile:"View public profile", countryPlaceholder:"Country", ageRangeValidation:"Age must be between 18 and 120.", hostVerification:"Host verification", reservations:"Reservations", publishListing:"Publish a listing", myPosts:"My posts", backHome:"Back to home", signInToViewProfile:"Sign in to view your personal information.",
    hotelOwnerEyebrow:"HOTEL OWNER SPACE", hotelOwnerTitle:"Add and manage your hotel or riad", hotelOwnerDescription:"Complete the form to register your property and add rooms.", back:"Back",
    hotelHeroKicker:"A BETTER WAY TO FIND YOUR PLACE", hotelHeroDescription:"Book hotels, apartments and holiday stays around the world, with ease.", hotelBenefitsLabel:"LocaHome benefits", secureBookingRequests:"Secure booking requests", worldwideStays:"Stays around the world", supportWhenNeeded:"Support when you need it", whereToGo:"Where would you love to go?", checkInLabel:"Check-in", checkOutLabel:"Check-out", adultsLabel:"Adults", childrenLabel:"Children", noChildren:"No children", allStays:"All stays", homesApartments:"Homes & apartments", destinationsWorldwide:"Destinations worldwide", homepageShortcuts:"Homepage shortcuts", exploreStays:"Explore stays", findYourPlace:"Find your place", homeCategories:"Categories", homeCategoriesDesc:"Apartments, homes, villas", favoritesLabel:"Favorites", savedStays:"Your saved stays", listYourProperty:"List your property", forHosts:"For hosts", homeBenefits:"LocaHome benefits", multipleDestinations:"Many destinations", secureRequests:"Secure requests", dedicatedSupport:"Dedicated support", trustedCommunity:"Trusted community"
  },
  ar:{
    allCurrenciesLabel:"جميع العملات", bookingProgressLabel:"مراحل الحجز", updatingBookingStatus:"جارٍ تحديث حالة الحجز…", amenitiesAndServices:"التجهيزات والخدمات", hostLabel:"المضيف", hostMessageAvailable:"يمكنك الآن مراسلته مباشرة", openConversation:"ابدأ المحادثة", viewHostProfile:"عرض صفحة المضيف", identityVerified:"الهوية مؤكدة", viewPublicProfile:"عرض صفحتي الشخصية", countryPlaceholder:"البلد", ageRangeValidation:"العمر يجب أن يكون بين 18 و120 سنة.", hostVerification:"طلب صفة Hôte", reservations:"الحجوزات", publishListing:"نشر عقار", myPosts:"منشوراتي", backHome:"العودة للرئيسية", signInToViewProfile:"سجّل الدخول لعرض معلوماتك الشخصية.",
    hotelOwnerEyebrow:"فضاء أصحاب الفنادق", hotelOwnerTitle:"إضافة وإدارة الفندق أو الرياض", hotelOwnerDescription:"عمّر الاستمارة لتسجيل مؤسستك وإضافة الغرف.", back:"رجوع",
    hotelHeroKicker:"إقامتك القادمة تبدأ من هنا", hotelHeroDescription:"احجز الفنادق والشقق وبيوت العطلات في مختلف أنحاء العالم، بكل سهولة.", hotelBenefitsLabel:"مزايا LocaHome", secureBookingRequests:"طلبات حجز آمنة", worldwideStays:"اكتشف إقامات حول العالم", supportWhenNeeded:"مساعدة عند الحاجة", whereToGo:"إلى أين تحب أن تذهب؟", checkInLabel:"الوصول", checkOutLabel:"المغادرة", adultsLabel:"البالغون", childrenLabel:"الأطفال", noChildren:"بدون أطفال", allStays:"جميع الإقامات", homesApartments:"منازل وشقق", destinationsWorldwide:"وجهات حول العالم", homepageShortcuts:"اختصارات الصفحة الرئيسية", exploreStays:"اكتشف الإقامات", findYourPlace:"قلب على سكنك", homeCategories:"التصنيفات", homeCategoriesDesc:"شقق، دور وفيلات", favoritesLabel:"المفضلة", savedStays:"إقامات حفظتيها", listYourProperty:"انشر عقارك", forHosts:"للمضيفين", homeBenefits:"مميزات LocaHome", multipleDestinations:"وجهات متنوعة", secureRequests:"طلبات آمنة", dedicatedSupport:"مساعدة متواصلة", trustedCommunity:"مجتمع موثوق"
  },
  de:{
    allCurrenciesLabel:"Alle Währungen", bookingProgressLabel:"Buchungsfortschritt", updatingBookingStatus:"Buchungsstatus wird aktualisiert…", amenitiesAndServices:"Ausstattung und Services", hostLabel:"Gastgeber", hostMessageAvailable:"Sie können dem Gastgeber jetzt direkt schreiben", openConversation:"Unterhaltung öffnen", viewHostProfile:"Gastgeberprofil ansehen", identityVerified:"Identität bestätigt", viewPublicProfile:"Öffentliches Profil ansehen", countryPlaceholder:"Land", ageRangeValidation:"Das Alter muss zwischen 18 und 120 Jahren liegen.", hostVerification:"Gastgeberverifizierung", reservations:"Reservierungen", publishListing:"Unterkunft veröffentlichen", myPosts:"Meine Inserate", backHome:"Zurück zur Startseite", signInToViewProfile:"Melden Sie sich an, um Ihre persönlichen Informationen zu sehen.",
    hotelOwnerEyebrow:"HOTELBETREIBER-BEREICH", hotelOwnerTitle:"Hotel oder Riad hinzufügen und verwalten", hotelOwnerDescription:"Füllen Sie das Formular aus, um Ihren Betrieb zu registrieren und Zimmer hinzuzufügen.", back:"Zurück",
    hotelHeroKicker:"SO FINDEN SIE DIE PASSENDE UNTERKUNFT", hotelHeroDescription:"Buchen Sie ganz einfach Hotels, Apartments und Ferienunterkünfte auf der ganzen Welt.", hotelBenefitsLabel:"Vorteile von LocaHome", secureBookingRequests:"Sichere Buchungsanfragen", worldwideStays:"Unterkünfte weltweit", supportWhenNeeded:"Hilfe, wenn Sie sie brauchen", whereToGo:"Wohin möchten Sie reisen?", checkInLabel:"Anreise", checkOutLabel:"Abreise", adultsLabel:"Erwachsene", childrenLabel:"Kinder", noChildren:"Keine Kinder", allStays:"Alle Unterkünfte", homesApartments:"Häuser und Apartments", destinationsWorldwide:"Reiseziele weltweit", homepageShortcuts:"Schnellzugriff auf der Startseite", exploreStays:"Unterkünfte entdecken", findYourPlace:"Finden Sie Ihre Unterkunft", homeCategories:"Kategorien", homeCategoriesDesc:"Apartments, Häuser, Villen", favoritesLabel:"Merkliste", savedStays:"Ihre gespeicherten Unterkünfte", listYourProperty:"Unterkunft anbieten", forHosts:"Für Gastgeber", homeBenefits:"Vorteile von LocaHome", multipleDestinations:"Viele Reiseziele", secureRequests:"Sichere Anfragen", dedicatedSupport:"Persönlicher Support", trustedCommunity:"Vertrauenswürdige Community"
  },
  es:{
    allCurrenciesLabel:"Todas las monedas", bookingProgressLabel:"Progreso de la reserva", updatingBookingStatus:"Actualizando el estado de la reserva…", amenitiesAndServices:"Servicios e instalaciones", hostLabel:"Anfitrión", hostMessageAvailable:"Ahora puedes escribir directamente al anfitrión", openConversation:"Abrir conversación", viewHostProfile:"Ver perfil del anfitrión", identityVerified:"Identidad verificada", viewPublicProfile:"Ver perfil público", countryPlaceholder:"País", ageRangeValidation:"La edad debe estar entre 18 y 120 años.", hostVerification:"Verificación del anfitrión", reservations:"Reservas", publishListing:"Publicar alojamiento", myPosts:"Mis anuncios", backHome:"Volver al inicio", signInToViewProfile:"Inicia sesión para ver tu información personal.",
    hotelOwnerEyebrow:"ESPACIO PARA PROPIETARIOS DE HOTELES", hotelOwnerTitle:"Añadir y gestionar tu hotel o riad", hotelOwnerDescription:"Completa el formulario para registrar tu establecimiento y añadir habitaciones.", back:"Volver",
    hotelHeroKicker:"UNA MEJOR FORMA DE ENCONTRAR TU ALOJAMIENTO", hotelHeroDescription:"Reserva hoteles, apartamentos y alojamientos vacacionales en todo el mundo fácilmente.", hotelBenefitsLabel:"Ventajas de LocaHome", secureBookingRequests:"Solicitudes de reserva seguras", worldwideStays:"Alojamientos en todo el mundo", supportWhenNeeded:"Ayuda cuando la necesites", whereToGo:"¿Dónde te gustaría alojarte?", checkInLabel:"Entrada", checkOutLabel:"Salida", adultsLabel:"Adultos", childrenLabel:"Niños", noChildren:"Sin niños", allStays:"Todos los alojamientos", homesApartments:"Casas y apartamentos", destinationsWorldwide:"Destinos en todo el mundo", homepageShortcuts:"Accesos rápidos de la página de inicio", exploreStays:"Explorar alojamientos", findYourPlace:"Encuentra tu alojamiento", homeCategories:"Categorías", homeCategoriesDesc:"Apartamentos, casas y villas", favoritesLabel:"Favoritos", savedStays:"Tus alojamientos guardados", listYourProperty:"Publicar alojamiento", forHosts:"Para anfitriones", homeBenefits:"Ventajas de LocaHome", multipleDestinations:"Muchos destinos", secureRequests:"Solicitudes seguras", dedicatedSupport:"Atención dedicada", trustedCommunity:"Comunidad de confianza"
  },
  it:{
    allCurrenciesLabel:"Tutte le valute", bookingProgressLabel:"Avanzamento della prenotazione", updatingBookingStatus:"Aggiornamento dello stato della prenotazione…", amenitiesAndServices:"Servizi e dotazioni", hostLabel:"Host", hostMessageAvailable:"Ora puoi contattare direttamente l’host", openConversation:"Apri conversazione", viewHostProfile:"Visualizza il profilo dell’host", identityVerified:"Identità verificata", viewPublicProfile:"Visualizza il profilo pubblico", countryPlaceholder:"Paese", ageRangeValidation:"L’età deve essere compresa tra 18 e 120 anni.", hostVerification:"Verifica host", reservations:"Prenotazioni", publishListing:"Pubblica un alloggio", myPosts:"I miei annunci", backHome:"Torna alla home", signInToViewProfile:"Accedi per visualizzare le tue informazioni personali.",
    hotelOwnerEyebrow:"AREA PROPRIETARI HOTEL", hotelOwnerTitle:"Aggiungi e gestisci il tuo hotel o riad", hotelOwnerDescription:"Compila il modulo per registrare la struttura e aggiungere le camere.", back:"Indietro",
    hotelHeroKicker:"IL MODO MIGLIORE PER TROVARE IL TUO ALLOGGIO", hotelHeroDescription:"Prenota facilmente hotel, appartamenti e soggiorni vacanza in tutto il mondo.", hotelBenefitsLabel:"I vantaggi di LocaHome", secureBookingRequests:"Richieste di prenotazione sicure", worldwideStays:"Alloggi in tutto il mondo", supportWhenNeeded:"Assistenza quando serve", whereToGo:"Dove ti piacerebbe soggiornare?", checkInLabel:"Check-in", checkOutLabel:"Check-out", adultsLabel:"Adulti", childrenLabel:"Bambini", noChildren:"Senza bambini", allStays:"Tutti gli alloggi", homesApartments:"Case e appartamenti", destinationsWorldwide:"Destinazioni in tutto il mondo", homepageShortcuts:"Collegamenti rapidi della home", exploreStays:"Esplora gli alloggi", findYourPlace:"Trova il tuo alloggio", homeCategories:"Categorie", homeCategoriesDesc:"Appartamenti, case e ville", favoritesLabel:"Preferiti", savedStays:"I tuoi alloggi salvati", listYourProperty:"Pubblica il tuo alloggio", forHosts:"Per gli host", homeBenefits:"I vantaggi di LocaHome", multipleDestinations:"Molte destinazioni", secureRequests:"Richieste sicure", dedicatedSupport:"Assistenza dedicata", trustedCommunity:"Community affidabile"
  }
};
Object.entries(appExtraTranslations).forEach(([language, values]) => Object.assign(translations[language], values));

Object.assign(translations.fr, {
  strongPasswordRequirements:"Utilisez au moins 10 caractères avec une minuscule, une majuscule, un chiffre et un symbole.",
  signOutFailed:"Déconnexion impossible. Vérifiez votre connexion puis réessayez.",
  profileRoleHint:"Choisissez un seul type de compte. Le rôle super administrateur est attribué uniquement par LocaHome.",
  photoPrevious:"Photo précédente", photoNext:"Photo suivante"
});
Object.assign(translations.en, {
  strongPasswordRequirements:"Use at least 10 characters with a lowercase letter, uppercase letter, number and symbol.",
  signOutFailed:"Could not sign out. Check your connection and try again.",
  profileRoleHint:"Choose one account type. Super admin access is granted only by LocaHome administrators.",
  photoPrevious:"Previous photo", photoNext:"Next photo"
});
Object.assign(translations.ar, {
  strongPasswordRequirements:"كلمة السر خاصها تكون 10 أحرف على الأقل وتجمع بين حرف كبير وصغير ورقم ورمز.",
  signOutFailed:"تعذر تسجيل الخروج. تحقق من الاتصال وحاول مجدداً.",
  profileRoleHint:"اختر نوع حساب واحد. حساب المشرف العام يُمنح من إدارة LocaHome فقط.",
  photoPrevious:"الصورة السابقة", photoNext:"الصورة التالية"
});
Object.assign(translations.de, {
  strongPasswordRequirements:"Verwenden Sie mindestens 10 Zeichen mit Kleinbuchstaben, Großbuchstaben, einer Zahl und einem Symbol.",
  signOutFailed:"Abmeldung fehlgeschlagen. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
  profileRoleHint:"Wählen Sie einen Kontotyp. Superadministratorrechte werden ausschließlich von LocaHome-Administratoren vergeben.",
  photoPrevious:"Vorheriges Foto", photoNext:"Nächstes Foto"
});
Object.assign(translations.es, {
  strongPasswordRequirements:"Utiliza al menos 10 caracteres con una minúscula, una mayúscula, un número y un símbolo.",
  signOutFailed:"No se pudo cerrar sesión. Comprueba tu conexión e inténtalo de nuevo.",
  profileRoleHint:"Elige un tipo de cuenta. El acceso de superadministrador solo lo conceden los administradores de LocaHome.",
  photoPrevious:"Foto anterior", photoNext:"Foto siguiente"
});
Object.assign(translations.it, {
  strongPasswordRequirements:"Usa almeno 10 caratteri con una lettera minuscola, una maiuscola, un numero e un simbolo.",
  signOutFailed:"Impossibile uscire. Controlla la connessione e riprova.",
  profileRoleHint:"Scegli un solo tipo di account. L’accesso da super amministratore è concesso solo dagli amministratori di LocaHome.",
  photoPrevious:"Foto precedente", photoNext:"Foto successiva"
});

const appScreenTranslations = {
  fr:{
    mapLabel:"Carte", allCountriesPlaceholder:"Tous les pays ou saisir un pays", visibleMapResults:"Résultats dans la zone visible de la carte", showAllResults:"Afficher tous les résultats",
    supportLoginNote:"Connectez-vous pour ouvrir et suivre une demande.", addHotelRiad:"Ajouter mon hôtel / riad", myListings:"Mes annonces", myHotel:"Mon hôtel", hostSettings:"Paramètres hôte", backDashboard:"Retour au tableau de bord",
    hotelManagementTitle:"Gestion de mon hôtel / riad", hotelManagementDesc:"Enregistrez votre hôtel ou riad, puis ajoutez les types de chambres, tarifs et photos.",
    stayManagementEyebrow:"GESTION DES SÉJOURS", stayManagementIntro:"Toutes vos demandes et réservations reçues au même endroit.", refresh:"Actualiser", totalReservations:"Total réservations", awaitingResponse:"En attente", upcomingStays:"Séjours à venir", searchBookingsPlaceholder:"Rechercher un logement, une ville ou un numéro", filterReservationsByStatus:"Filtrer les réservations par statut", noReservationsFound:"Aucune réservation trouvée", tryChangingSearch:"Essayez de modifier votre recherche ou votre filtre.", newRequestsAppear:"Vos nouvelles demandes apparaîtront ici.", clearFilters:"Effacer les filtres", incomingRequests:"Demandes reçues", myBookingRequests:"Mes demandes de réservation", sentRequestsDesc:"Toutes les demandes que vous avez envoyées et leur statut.",
    legalTitle:"Informations légales", termsOfUse:"Conditions d’utilisation", privacyPolicy:"Politique de confidentialité", cancellationPolicy:"Politique d’annulation", followLocaHome:"Suivez LocaHome", followUpdates:"Restez informé de nos actualités et nouveautés",
    enterCountry:"Saisissez le pays", availableAmenities:"Équipements et services disponibles", selectAvailableAmenitiesOnly:"Cochez uniquement les équipements et services réellement disponibles.", previewBeforePublish:"Prévisualiser l’annonce", closePreview:"Fermer l’aperçu", renterView:"APERÇU CÔTÉ LOCATAIRE", yourListingPreview:"Aperçu de votre annonce", addPhotosToShow:"Ajoutez des photos pour présenter le logement", propertyTitlePlaceholder:"Titre du logement", propertyDescriptionPlaceholder:"La description de votre logement apparaîtra ici.", locationNotPinned:"Emplacement non défini", backToEditing:"Retour à la modification",
    listingCount:"annonces", oneAdult:"adulte", manyAdults:"adultes", oneChild:"enfant", manyChildren:"enfants", noListings:"Aucun logement", stayCount:"logements"
  },
  en:{
    mapLabel:"Map", allCountriesPlaceholder:"All countries or enter a country", visibleMapResults:"Results in the visible map area", showAllResults:"Show all results",
    supportLoginNote:"Sign in to open and track a support request.", addHotelRiad:"Add your hotel / riad", myListings:"My listings", myHotel:"My hotel", hostSettings:"Host settings", backDashboard:"Back to dashboard",
    hotelManagementTitle:"Hotel & riad management", hotelManagementDesc:"Register your hotel or riad, then add room types, prices and photos.",
    stayManagementEyebrow:"STAY MANAGEMENT", stayManagementIntro:"All your booking requests and incoming reservations in one place.", refresh:"Refresh", totalReservations:"Total reservations", awaitingResponse:"Awaiting response", upcomingStays:"Upcoming stays", searchBookingsPlaceholder:"Search property, city or booking ID", filterReservationsByStatus:"Filter reservations by status", noReservationsFound:"No reservations found", tryChangingSearch:"Try changing your search or filter.", newRequestsAppear:"New booking requests will appear here.", clearFilters:"Clear filters", incomingRequests:"Requests received", myBookingRequests:"My booking requests", sentRequestsDesc:"All booking requests you have sent and their current status.",
    legalTitle:"Legal", termsOfUse:"Terms of use", privacyPolicy:"Privacy policy", cancellationPolicy:"Cancellation policy", followLocaHome:"Follow LocaHome", followUpdates:"Stay connected for news and updates",
    enterCountry:"Enter country", availableAmenities:"Available amenities & services", selectAvailableAmenitiesOnly:"Select only amenities and services actually available at this property.", previewBeforePublish:"Preview listing", closePreview:"Close preview", renterView:"RENTER VIEW", yourListingPreview:"Your listing preview", addPhotosToShow:"Add photos to show your property here", propertyTitlePlaceholder:"Property title", propertyDescriptionPlaceholder:"Your property description will appear here.", locationNotPinned:"Location not pinned yet", backToEditing:"Back to editing",
    listingCount:"listings", oneAdult:"adult", manyAdults:"adults", oneChild:"child", manyChildren:"children", noListings:"No listings", stayCount:"stays"
  },
  ar:{
    mapLabel:"الخريطة", allCountriesPlaceholder:"جميع البلدان أو اكتب بلداً", visibleMapResults:"النتائج داخل المنطقة الظاهرة على الخريطة", showAllResults:"إظهار جميع النتائج",
    supportLoginNote:"سجّل الدخول لفتح طلب دعم ومتابعته.", addHotelRiad:"أضف فندقك / رياضك", myListings:"منشوراتي", myHotel:"فندقي", hostSettings:"إعدادات المضيف", backDashboard:"العودة إلى لوحة التحكم",
    hotelManagementTitle:"إدارة الفندق والرياض", hotelManagementDesc:"سجّل الفندق أو الرياض ديالك، ومن بعد زِد أنواع الغرف والأسعار والصور.",
    stayManagementEyebrow:"إدارة الإقامات", stayManagementIntro:"كل طلباتك والحجوزات الواردة في مساحة واحدة.", refresh:"تحديث", totalReservations:"كل الحجوزات", awaitingResponse:"في انتظار الرد", upcomingStays:"إقامات قادمة", searchBookingsPlaceholder:"ابحث باسم العقار أو المدينة أو رقم الحجز", filterReservationsByStatus:"تصفية الحجوزات حسب الحالة", noReservationsFound:"لا توجد حجوزات هنا حالياً", tryChangingSearch:"جرّب تغيير البحث أو الفلتر.", newRequestsAppear:"ستظهر طلبات الحجز الجديدة هنا.", clearFilters:"مسح الفلاتر", incomingRequests:"الطلبات الواردة", myBookingRequests:"طلباتي وحجوزاتي", sentRequestsDesc:"جميع طلبات الحجوزات التي أرسلتها وحالة كل واحدة.",
    legalTitle:"معلومات قانونية", termsOfUse:"شروط الاستخدام", privacyPolicy:"سياسة الخصوصية", cancellationPolicy:"سياسة الإلغاء", followLocaHome:"تابع LocaHome", followUpdates:"ابقَ على اطلاع بآخر الأخبار والعروض",
    enterCountry:"اكتب البلد", availableAmenities:"التجهيزات والخدمات المتوفرة", selectAvailableAmenitiesOnly:"علّم فقط على الخدمات والتجهيزات الموجودة فعلاً في العقار.", previewBeforePublish:"معاينة الإعلان قبل النشر", closePreview:"إغلاق المعاينة", renterView:"كما سيظهر للمكتري", yourListingPreview:"معاينة إعلانك", addPhotosToShow:"أضف صوراً ليظهر العقار هنا", propertyTitlePlaceholder:"عنوان العقار", propertyDescriptionPlaceholder:"الوصف ديال العقار غادي يبان هنا.", locationNotPinned:"لم يتم تحديد الموقع بعد", backToEditing:"العودة للتعديل",
    listingCount:"إعلان", oneAdult:"بالغ", manyAdults:"بالغون", oneChild:"طفل", manyChildren:"أطفال", noListings:"لا توجد عقارات", stayCount:"إقامات"
  },
  de:{
    mapLabel:"Karte", allCountriesPlaceholder:"Alle Länder oder Land eingeben", visibleMapResults:"Ergebnisse im sichtbaren Kartenausschnitt", showAllResults:"Alle Ergebnisse anzeigen",
    supportLoginNote:"Melden Sie sich an, um eine Supportanfrage zu erstellen und zu verfolgen.", addHotelRiad:"Hotel oder Riad hinzufügen", myListings:"Meine Inserate", myHotel:"Mein Hotel", hostSettings:"Gastgebereinstellungen", backDashboard:"Zurück zum Dashboard",
    hotelManagementTitle:"Hotel- und Riadverwaltung", hotelManagementDesc:"Registrieren Sie Ihr Hotel oder Riad und fügen Sie anschließend Zimmertypen, Preise und Fotos hinzu.",
    stayManagementEyebrow:"AUFENTHALTSVERWALTUNG", stayManagementIntro:"Alle Buchungsanfragen und eingehenden Reservierungen an einem Ort.", refresh:"Aktualisieren", totalReservations:"Reservierungen insgesamt", awaitingResponse:"Warten auf Antwort", upcomingStays:"Bevorstehende Aufenthalte", searchBookingsPlaceholder:"Unterkunft, Stadt oder Buchungs-ID suchen", filterReservationsByStatus:"Reservierungen nach Status filtern", noReservationsFound:"Keine Reservierungen gefunden", tryChangingSearch:"Ändern Sie Ihre Suche oder den Filter.", newRequestsAppear:"Neue Buchungsanfragen erscheinen hier.", clearFilters:"Filter löschen", incomingRequests:"Eingegangene Anfragen", myBookingRequests:"Meine Buchungsanfragen", sentRequestsDesc:"Alle von Ihnen gesendeten Buchungsanfragen und ihr aktueller Status.",
    legalTitle:"Rechtliches", termsOfUse:"Nutzungsbedingungen", privacyPolicy:"Datenschutzerklärung", cancellationPolicy:"Stornierungsbedingungen", followLocaHome:"LocaHome folgen", followUpdates:"Bleiben Sie über Neuigkeiten und Angebote informiert",
    enterCountry:"Land eingeben", availableAmenities:"Verfügbare Ausstattung und Services", selectAvailableAmenitiesOnly:"Wählen Sie nur Ausstattung und Services aus, die in dieser Unterkunft tatsächlich vorhanden sind.", previewBeforePublish:"Inseratvorschau", closePreview:"Vorschau schließen", renterView:"ANSICHT FÜR MIETER", yourListingPreview:"Vorschau Ihres Inserats", addPhotosToShow:"Fügen Sie Fotos hinzu, damit Ihre Unterkunft hier angezeigt wird", propertyTitlePlaceholder:"Titel der Unterkunft", propertyDescriptionPlaceholder:"Die Beschreibung Ihrer Unterkunft wird hier angezeigt.", locationNotPinned:"Standort noch nicht markiert", backToEditing:"Zurück zur Bearbeitung",
    listingCount:"Angebote", oneAdult:"Erwachsener", manyAdults:"Erwachsene", oneChild:"Kind", manyChildren:"Kinder", noListings:"Keine Unterkünfte", stayCount:"Unterkünfte"
  },
  es:{
    mapLabel:"Mapa", allCountriesPlaceholder:"Todos los países o introduce uno", visibleMapResults:"Resultados en la zona visible del mapa", showAllResults:"Mostrar todos los resultados",
    supportLoginNote:"Inicia sesión para abrir y seguir una solicitud de soporte.", addHotelRiad:"Añadir tu hotel o riad", myListings:"Mis anuncios", myHotel:"Mi hotel", hostSettings:"Ajustes del anfitrión", backDashboard:"Volver al panel",
    hotelManagementTitle:"Gestión de hoteles y riads", hotelManagementDesc:"Registra tu hotel o riad y después añade tipos de habitación, precios y fotos.",
    stayManagementEyebrow:"GESTIÓN DE ESTANCIAS", stayManagementIntro:"Todas tus solicitudes y reservas recibidas en un solo lugar.", refresh:"Actualizar", totalReservations:"Total de reservas", awaitingResponse:"Pendientes de respuesta", upcomingStays:"Próximas estancias", searchBookingsPlaceholder:"Buscar alojamiento, ciudad o ID de reserva", filterReservationsByStatus:"Filtrar reservas por estado", noReservationsFound:"No se encontraron reservas", tryChangingSearch:"Prueba a cambiar la búsqueda o el filtro.", newRequestsAppear:"Las nuevas solicitudes de reserva aparecerán aquí.", clearFilters:"Borrar filtros", incomingRequests:"Solicitudes recibidas", myBookingRequests:"Mis solicitudes de reserva", sentRequestsDesc:"Todas las solicitudes de reserva que has enviado y su estado actual.",
    legalTitle:"Información legal", termsOfUse:"Condiciones de uso", privacyPolicy:"Política de privacidad", cancellationPolicy:"Política de cancelación", followLocaHome:"Sigue a LocaHome", followUpdates:"Mantente al día de las noticias y novedades",
    enterCountry:"Introduce el país", availableAmenities:"Servicios e instalaciones disponibles", selectAvailableAmenitiesOnly:"Selecciona solo los servicios e instalaciones que realmente ofrece este alojamiento.", previewBeforePublish:"Vista previa del anuncio", closePreview:"Cerrar vista previa", renterView:"VISTA DEL INQUILINO", yourListingPreview:"Vista previa de tu anuncio", addPhotosToShow:"Añade fotos para mostrar aquí tu alojamiento", propertyTitlePlaceholder:"Título del alojamiento", propertyDescriptionPlaceholder:"La descripción de tu alojamiento aparecerá aquí.", locationNotPinned:"Ubicación aún no marcada", backToEditing:"Volver a editar",
    listingCount:"anuncios", oneAdult:"adulto", manyAdults:"adultos", oneChild:"niño", manyChildren:"niños", noListings:"No hay alojamientos", stayCount:"alojamientos"
  },
  it:{
    mapLabel:"Mappa", allCountriesPlaceholder:"Tutti i Paesi o inserisci un Paese", visibleMapResults:"Risultati nell’area visibile della mappa", showAllResults:"Mostra tutti i risultati",
    supportLoginNote:"Accedi per aprire e seguire una richiesta di assistenza.", addHotelRiad:"Aggiungi il tuo hotel o riad", myListings:"I miei annunci", myHotel:"Il mio hotel", hostSettings:"Impostazioni host", backDashboard:"Torna alla dashboard",
    hotelManagementTitle:"Gestione hotel e riad", hotelManagementDesc:"Registra il tuo hotel o riad, quindi aggiungi tipi di camera, prezzi e foto.",
    stayManagementEyebrow:"GESTIONE DEI SOGGIORNI", stayManagementIntro:"Tutte le richieste e le prenotazioni ricevute in un unico spazio.", refresh:"Aggiorna", totalReservations:"Prenotazioni totali", awaitingResponse:"In attesa di risposta", upcomingStays:"Prossimi soggiorni", searchBookingsPlaceholder:"Cerca alloggio, città o ID prenotazione", filterReservationsByStatus:"Filtra prenotazioni per stato", noReservationsFound:"Nessuna prenotazione trovata", tryChangingSearch:"Prova a modificare la ricerca o il filtro.", newRequestsAppear:"Le nuove richieste di prenotazione appariranno qui.", clearFilters:"Cancella filtri", incomingRequests:"Richieste ricevute", myBookingRequests:"Le mie richieste di prenotazione", sentRequestsDesc:"Tutte le richieste di prenotazione inviate e il relativo stato.",
    legalTitle:"Informazioni legali", termsOfUse:"Condizioni d’uso", privacyPolicy:"Informativa sulla privacy", cancellationPolicy:"Politica di cancellazione", followLocaHome:"Segui LocaHome", followUpdates:"Resta aggiornato su notizie e novità",
    enterCountry:"Inserisci il Paese", availableAmenities:"Servizi e dotazioni disponibili", selectAvailableAmenitiesOnly:"Seleziona solo i servizi e le dotazioni realmente presenti nell’alloggio.", previewBeforePublish:"Anteprima annuncio", closePreview:"Chiudi anteprima", renterView:"VISTA PER L’INQUILINO", yourListingPreview:"Anteprima del tuo annuncio", addPhotosToShow:"Aggiungi foto per mostrare qui il tuo alloggio", propertyTitlePlaceholder:"Titolo dell’alloggio", propertyDescriptionPlaceholder:"La descrizione del tuo alloggio apparirà qui.", locationNotPinned:"Posizione non ancora indicata", backToEditing:"Torna alla modifica",
    listingCount:"annunci", oneAdult:"adulto", manyAdults:"adulti", oneChild:"bambino", manyChildren:"bambini", noListings:"Nessun alloggio", stayCount:"alloggi"
  }
};
Object.entries(appScreenTranslations).forEach(([language, values]) => Object.assign(translations[language], values));

const appVisualTranslations = {
  fr:{ heroTitleFirst:"Contrôlez votre", heroTitleSecond:"séjour.", heroImageAlt:"Maison contemporaine entourée de verdure", bookingReferenceLabel:"Référence de réservation", bookingRequestedAtLabel:"Demande envoyée", showStayMap:"Voir mes logements sur la carte", hideStayMap:"Fermer la carte", bookingFilterLabels:{all:"Tout",pending:"En attente",accepted:"Acceptées",rejected:"Refusées",cancelled:"Annulées",completed:"Terminées",expired:"Expirées"} },
  en:{ heroTitleFirst:"Control your", heroTitleSecond:"stay.", heroImageAlt:"Modern home surrounded by greenery", bookingReferenceLabel:"Booking reference", bookingRequestedAtLabel:"Request sent", showStayMap:"View my stays on map", hideStayMap:"Close map", bookingFilterLabels:{all:"All",pending:"Pending",accepted:"Accepted",rejected:"Rejected",cancelled:"Cancelled",completed:"Completed",expired:"Expired"} },
  ar:{ heroTitleFirst:"تحكّم في", heroTitleSecond:"إقامتك.", heroImageAlt:"منزل عصري وسط مساحة خضراء", bookingReferenceLabel:"رقم الحجز", bookingRequestedAtLabel:"تاريخ إرسال الطلب", showStayMap:"شوف إقامتي فالخريطة", hideStayMap:"سد الخريطة", bookingFilterLabels:{all:"الكل",pending:"في الانتظار",accepted:"مقبولة",rejected:"مرفوضة",cancelled:"ملغاة",completed:"مكتملة",expired:"منتهية الصلاحية"} },
  de:{ heroTitleFirst:"Gestalten Sie Ihren", heroTitleSecond:"Aufenthalt.", heroImageAlt:"Modernes Haus inmitten von Grün", bookingReferenceLabel:"Buchungsreferenz", bookingRequestedAtLabel:"Anfrage gesendet", showStayMap:"Meine Aufenthalte auf der Karte", hideStayMap:"Karte schließen", bookingFilterLabels:{all:"Alle",pending:"Ausstehend",accepted:"Angenommen",rejected:"Abgelehnt",cancelled:"Storniert",completed:"Abgeschlossen",expired:"Abgelaufen"} },
  es:{ heroTitleFirst:"Controla tu", heroTitleSecond:"estancia.", heroImageAlt:"Casa moderna rodeada de vegetación", bookingReferenceLabel:"Referencia de reserva", bookingRequestedAtLabel:"Solicitud enviada", showStayMap:"Ver mis estancias en el mapa", hideStayMap:"Cerrar mapa", bookingFilterLabels:{all:"Todas",pending:"Pendientes",accepted:"Aceptadas",rejected:"Rechazadas",cancelled:"Canceladas",completed:"Completadas",expired:"Caducadas"} },
  it:{ heroTitleFirst:"Gestisci il tuo", heroTitleSecond:"soggiorno.", heroImageAlt:"Casa moderna immersa nel verde", bookingReferenceLabel:"Riferimento prenotazione", bookingRequestedAtLabel:"Richiesta inviata", showStayMap:"Vedi i miei soggiorni sulla mappa", hideStayMap:"Chiudi mappa", bookingFilterLabels:{all:"Tutte",pending:"In attesa",accepted:"Accettate",rejected:"Rifiutate",cancelled:"Annullate",completed:"Completate",expired:"Scadute"} }
};
Object.entries(appVisualTranslations).forEach(([language, values]) => Object.assign(translations[language], values));

Object.assign(translations.fr, { bookingFinalStatus:"C’est le statut final de cette demande.", exactLocationRequired:"Veuillez placer le repère exact du logement sur la carte avant de publier." });
Object.assign(translations.en, { bookingFinalStatus:"This is the current outcome of this request.", exactLocationRequired:"Pin the exact property location on the map before publishing." });
Object.assign(translations.ar, { bookingFinalStatus:"هذا هو الوضع الحالي لهذا الطلب.", exactLocationRequired:"خاصك تحدد الموقع الدقيق ديال العقار على الخريطة قبل النشر." });
Object.assign(translations.de, { bookingFinalStatus:"Dies ist das endgültige Ergebnis dieser Anfrage.", exactLocationRequired:"Markieren Sie vor der Veröffentlichung den genauen Standort der Unterkunft auf der Karte." });
Object.assign(translations.es, { bookingFinalStatus:"Este es el resultado actual de esta solicitud.", exactLocationRequired:"Marca la ubicación exacta del alojamiento en el mapa antes de publicarlo." });
Object.assign(translations.it, { bookingFinalStatus:"Questo è l’esito attuale di questa richiesta.", exactLocationRequired:"Indica sulla mappa la posizione esatta dell’alloggio prima di pubblicarlo." });





function BrandLogo({ className = "" }) {
  const darkSurface = className.includes("footer") || className.includes("navbar") || className.includes("promo") || className.includes("hero") || className.includes("dashboard-sidebar");
  const logoSource = darkSurface
    ? "/brand/locahome-official.svg"
    : "/brand/locahome-official-light.svg";
  return (
    <span className={`brand-lockup ${className}`.trim()}>
      <img
        className="brand-logo-image"
        src={logoSource}
        alt="LocaHome"
        width="215"
        height="56"
        loading="eager"
        decoding="async"
      />
    </span>
  );
}

// LocaHome has three account categories:
// super admin is granted only in public.platform_admins by a trusted administrator;
// owner is the host for apartments and hotels; tenant is the renter.
const profileRoles = ["tenant"];
const listingRoles = ["owner"];
const savedPropertyRoles = ["tenant"];
const propertyTypeValues = [
  "Apartment",
  "House",
  "Villa",
  "Studio",
  "Other"
];
const rentalPeriodValues = ["daily", "weekly", "monthly", "yearly"];
const MEDIA_BUCKET = "locahome-media";
const MAX_IMAGE_FILE_SIZE = 10 * 1024 * 1024;
const MAX_PROPERTY_PHOTOS = 12;
const listingPurposeOptions = [
  { value: "rent", label: "rent" },
  { value: "daily", label: "dailyRental" },
  { value: "weekly", label: "weeklyRental" },
  { value: "monthly", label: "monthlyRental" },
  { value: "yearly", label: "yearlyRental" }
];
const defaultSearchFilters = {
  country: "All",
  city: "",
  propertyType: "All",
  currency: "All",
  minimumPrice: "",
  maximumPrice: "",
  minimumArea: "",
  maximumArea: "",
  minimumBedrooms: "",
  minimumBathrooms: "",
  sort: "newest"
};
const emptyProfile = {
  full_name: "",
  phone: "",
  country: "",
  city: "",
  avatar_url: "",
  about_me: "",
  cover_url: "",
  occupation: "",
  languages: "",
  roles: []
};
const PROPERTY_AMENITY_GROUPS = [
  { id: "essentials", items: ["wifi", "electricity", "water", "hot_water", "heating", "air_conditioning", "kitchen"] },
  { id: "comfort", items: ["tv", "washer", "dryer", "iron", "hair_dryer", "linens", "towels", "workspace", "balcony", "terrace", "garden", "pool", "hot_tub", "bbq", "elevator", "crib", "pets"] },
  { id: "services", items: ["breakfast", "lunch", "dinner", "parking", "free_parking", "self_checkin", "reception", "housekeeping", "luggage_storage", "airport_shuttle", "room_service"] },
  { id: "safety", items: ["smoke_alarm", "co_alarm", "fire_extinguisher", "first_aid"] }
];
const PROPERTY_AMENITIES = PROPERTY_AMENITY_GROUPS.flatMap((group) => group.items.map((id) => ({ id, group: group.id })));
function amenityLabel(id, lang = "fr") {
  const labels = {
    wifi:["واي فاي","Wi-Fi","Wi-Fi"], electricity:["الكهرباء","Électricité","Electricity"], water:["الماء","Eau","Water"],
    hot_water:["الماء الساخن","Eau chaude","Hot water"], heating:["التدفئة","Chauffage","Heating"], air_conditioning:["مكيف الهواء","Climatisation","Air conditioning"],
    kitchen:["مطبخ مجهز","Cuisine équipée","Equipped kitchen"], tv:["تلفاز","Télévision","TV"], washer:["غسالة الملابس","Lave-linge","Washing machine"],
    dryer:["مجفف الملابس","Sèche-linge","Dryer"], iron:["مكواة","Fer à repasser","Iron"], hair_dryer:["مجفف الشعر","Sèche-cheveux","Hair dryer"],
    linens:["أغطية وأفرشة","Draps et linge de lit","Bed linen"], towels:["مناشف","Serviettes","Towels"], workspace:["مكان للعمل","Espace de travail","Workspace"],
    balcony:["شرفة","Balcon","Balcony"], terrace:["تراس","Terrasse","Terrace"], garden:["حديقة","Jardin","Garden"], pool:["مسبح","Piscine","Swimming pool"],
    hot_tub:["جاكوزي","Jacuzzi","Hot tub"], bbq:["شواية","Barbecue","BBQ grill"], elevator:["مصعد","Ascenseur","Elevator"], crib:["سرير للأطفال","Lit bébé","Crib"],
    pets:["الحيوانات الأليفة مسموح بها","Animaux acceptés","Pets allowed"], breakfast:["الفطور","Petit-déjeuner","Breakfast"], lunch:["الغداء","Déjeuner","Lunch"],
    dinner:["العشاء","Dîner","Dinner"], parking:["موقف سيارات","Parking","Parking"], free_parking:["موقف مجاني","Parking gratuit","Free parking"],
    self_checkin:["دخول ذاتي","Arrivée autonome","Self check-in"], reception:["استقبال","Réception","Reception"], housekeeping:["خدمة التنظيف","Ménage","Housekeeping"],
    luggage_storage:["حفظ الأمتعة","Consigne à bagages","Luggage storage"], airport_shuttle:["النقل من وإلى المطار","Navette aéroport","Airport shuttle"],
    room_service:["خدمة الغرف","Service en chambre","Room service"], smoke_alarm:["كاشف الدخان","Détecteur de fumée","Smoke alarm"],
    co_alarm:["كاشف أول أكسيد الكربون","Détecteur de monoxyde de carbone","Carbon monoxide alarm"],
    fire_extinguisher:["طفاية الحريق","Extincteur","Fire extinguisher"], first_aid:["إسعافات أولية","Trousse de premiers secours","First-aid kit"]
  };
  const index = lang === "ar" ? 0 : lang === "en" ? 2 : 1;
  return labels[id]?.[index] || id;
}
function amenityGroupLabel(id, lang = "fr") {
  const labels = {
    essentials:["الأساسيات","Équipements essentiels","Essentials"],
    comfort:["الراحة والتجهيزات","Confort et équipements","Comfort & facilities"],
    services:["الخدمات المتوفرة","Services proposés","Available services"],
    safety:["السلامة","Sécurité","Safety"]
  };
  const index = lang === "ar" ? 0 : lang === "en" ? 2 : 1;
  return labels[id]?.[index] || id;
}

const emptyPropertyForm = {
  title: "",
  city: "",
  country: "",
  currency: "MAD",
  property_type: "Apartment",
  type: "Rent",
  rental_period: "monthly",
  availability_start: "",
  availability_end: "",
  check_in_time: "",
  check_out_time: "",
  price: "",
  area: "",
  bedrooms: "1",
  bathrooms: "1",
  max_guests: "2",
  amenities: [],
  description: ""
};

function getImageFileExtension(file) {
  return {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  }[file?.type] || null;
}

function getManagedPhotoPath(url, userId) {
  if (!url || !userId) return null;
  const marker = `/storage/v1/object/public/${MEDIA_BUCKET}/`;

  try {
    const path = new URL(url).pathname;
    const markerIndex = path.indexOf(marker);
    if (markerIndex < 0) return null;
    const objectPath = decodeURIComponent(path.slice(markerIndex + marker.length));
    return objectPath.startsWith(`${userId}/`) ? objectPath : null;
  } catch {
    return null;
  }
}

async function uploadMediaPhoto(client, userId, folder, file, unsupportedMessage) {
  const extension = getImageFileExtension(file);
  if (!extension) throw new Error(unsupportedMessage);

  const objectPath = `${userId}/${folder}/${crypto.randomUUID()}.${extension}`;
  const { error } = await client.storage
    .from(MEDIA_BUCKET)
    .upload(objectPath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false
    });

  if (error) throw error;

  const { data } = client.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
  return { objectPath, publicUrl: data.publicUrl };
}

function UserAvatar({ url, name, className = "", unknownLabel = "User profile photo" }) {
  const initials = (name || "?").trim().charAt(0).toUpperCase();
  return (
    <span
      className={`user-avatar ${className}`.trim()}
      role="img"
      aria-label={name || unknownLabel}
    >
      {url
        ? <img src={url} alt="" loading="lazy" />
        : <span aria-hidden="true">{initials}</span>}
    </span>
  );
}

function getPropertyRentalPeriod(property) {
  return rentalPeriodValues.includes(property?.rental_period)
    ? property.rental_period
    : "monthly";
}

function getPropertyPurposeValue(property) {
  return property?.type === "Rent" ? getPropertyRentalPeriod(property) : "";
}

function getPropertyPurposeLabel(property, t) {
  const purposeLabels = {
    daily: t.dailyRental,
    weekly: t.weeklyRental,
    monthly: t.monthlyRental,
    yearly: t.yearlyRental
  };
  return purposeLabels[getPropertyPurposeValue(property)] || t.unspecified;
}

function formatPropertyPrice(property, formatPrice, t) {
  const price = formatPrice(property.price, property.currency);
  if (property.type !== "Rent") return price;
  const periodSuffix = t.rentalPeriodSuffixes[getPropertyRentalPeriod(property)];
  return `${price} / ${periodSuffix}`;
}

function getBookingEstimate(property, checkIn, checkOut) {
  if (!property || !checkIn || !checkOut || checkOut <= checkIn) return null;
  const unitPrice = Number(property.price);
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) return null;

  const nights = (
    Date.parse(`${checkOut}T00:00:00Z`)
    - Date.parse(`${checkIn}T00:00:00Z`)
  ) / 86400000;
  const period = getPropertyRentalPeriod(property);
  const unitSize = {
    daily: 1,
    weekly: 7,
    monthly: 30,
    yearly: 365
  }[period];
  if (!Number.isInteger(nights) || nights < 1 || !unitSize) return null;

  const units = Math.ceil(nights / unitSize);
  return {
    nights,
    units,
    unitPrice,
    total: Math.round(unitPrice * units * 100) / 100,
    period
  };
}

function formatBookingPrice(price, currency, lang) {
  const locale = ({ fr: "fr-FR", en: "en-US", ar: "ar-MA", de: "de-DE", es: "es-ES", it: "it-IT", pt: "pt-PT", nl: "nl-NL" })[lang] || "fr-FR";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: SUPPORTED_CURRENCIES.includes(currency) ? currency : "MAD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(Number(price) || 0);
}

function isBookingRangeAvailable(checkIn, checkOut, periods) {
  if (!checkIn || !checkOut || checkOut <= checkIn) return false;
  return !periods.some((period) =>
    checkIn <= period.end_date && checkOut > period.start_date
  );
}

function getPriceUnitLabel(currency, purpose, t, lang = "fr") {
  const currencyLabel = currency === "All" ? (t.allCurrenciesLabel) : currency;
  const periodSuffix = rentalPeriodValues.includes(purpose)
    ? t.rentalPeriodSuffixes[purpose]
    : null;
  return periodSuffix ? `${currencyLabel}/${periodSuffix}` : currencyLabel;
}

function formatListingDate(value, lang) {
  if (!value) return "";
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const locale = ({ fr: "fr-FR", en: "en-US", ar: "ar-MA", de: "de-DE", es: "es-ES", it: "it-IT", pt: "pt-PT", nl: "nl-NL" })[lang] || "fr-FR";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC"
  }).format(date);
}

function toLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getCurrentDateKey() {
  return toLocalDateKey(new Date());
}

function addDateKeyDays(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getAvailabilityInfo(property, periods, loading, error) {
  if (!property || property.type !== "Rent") return null;
  if (loading || error || !property.availability_status) {
    return { status: "unconfirmed", nextAvailable: null };
  }
  if (property.availability_status !== "available") {
    return { status: "unconfirmed", nextAvailable: null };
  }

  const propertyPeriods = periods
    .filter((period) => String(period.property_id) === String(property.id))
    .sort((first, second) => first.start_date.localeCompare(second.start_date));
  const today = getCurrentDateKey();
  const currentPeriod = propertyPeriods.find(
    (period) => period.start_date <= today && period.end_date >= today
  );

  if (currentPeriod) {
    let nextAvailable = addDateKeyDays(currentPeriod.end_date, 1);
    while (true) {
      const followingPeriod = propertyPeriods.find(
        (period) => period.start_date <= nextAvailable
          && period.end_date >= nextAvailable
      );
      if (!followingPeriod) break;
      nextAvailable = addDateKeyDays(followingPeriod.end_date, 1);
    }
    return { status: "rented", nextAvailable };
  }

  return { status: "available", nextAvailable: null };
}

function AvailabilityBadge({ availability, t }) {
  if (!availability) return null;
  const label = availability.status === "rented"
    ? t.currentlyRented
    : availability.status === "available"
      ? t.available
      : t.unknownAvailability;
  return (
    <span className={`availability-badge ${availability.status}`}>
      <span className="availability-badge-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

function AvailabilitySummary({ availability, lang, t }) {
  if (!availability) return null;
  return (
    <div className="availability-summary">
      <AvailabilityBadge availability={availability} t={t} />
      {availability.status === "rented" && availability.nextAvailable && (
        <span>
          {t.nextAvailable}: {formatListingDate(availability.nextAvailable, lang)}
        </span>      )}
    </div>
  );
}

const initialAvailabilityCalendarMonth = (() => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
})();
function AvailabilityCalendar({
  periods,
  temporarilyUnavailable,
  lang,
  t
}) {
  const [month, setMonth] = useState(initialAvailabilityCalendarMonth);
  const isArabic = lang === "ar";
  const locale = ({ fr: "fr-FR", en: "en-US", ar: "ar-MA", de: "de-DE", es: "es-ES", it: "it-IT", pt: "pt-PT", nl: "nl-NL" })[lang] || "fr-FR";
  const monthName = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric"
  }).format(month);
  const weekdayNames = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(locale, {
      weekday: "short",
      timeZone: "UTC"
    }).format(new Date(Date.UTC(2026, 0, 5 + index)))
  );
  const offset = (month.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, index) =>
    new Date(month.getFullYear(), month.getMonth(), 1 - offset + index)
  );
  const today = getCurrentDateKey();
  const dateLocale = new Intl.DateTimeFormat(locale, { dateStyle: "full" });

  return (
    <section className="availability-calendar" aria-label={t.availabilityCalendar}>
      <div className="availability-calendar-heading">
        <h3>{t.availabilityCalendar}</h3>
        <div className="availability-calendar-nav">
          <button
            type="button"
            aria-label={t.previousMonth}
            onClick={() => setMonth((current) =>
              new Date(current.getFullYear(), current.getMonth() - 1, 1)
            )}
          >
            {isArabic ? "›" : "‹"}
          </button>
          <strong aria-live="polite">{monthName}</strong>
          <button
            type="button"
            aria-label={t.nextMonth}
            onClick={() => setMonth((current) =>
              new Date(current.getFullYear(), current.getMonth() + 1, 1)
            )}
          >
            {isArabic ? "‹" : "›"}
          </button>
        </div>
      </div>
      <div className="availability-calendar-grid" role="grid">
        {weekdayNames.map((weekday, index) => (
          <span className="availability-weekday" role="columnheader" key={`${weekday}-${index}`}>
            {weekday}
          </span>
        ))}
        {cells.map((date) => {
          const dateKey = toLocalDateKey(date);
          const occupied = periods.some(
            (period) => period.start_date <= dateKey && period.end_date >= dateKey
          );
          const status = occupied
            ? "occupied"
            : temporarilyUnavailable
              ? "unknown"
              : "available";
          const statusLabel = status === "occupied"
            ? t.occupied
            : status === "available"
              ? t.availableDate
              : t.unknownAvailability;
          const isCurrentMonth = date.getMonth() === month.getMonth();

          return (
            <span
              className={[
                "availability-calendar-day",
                status,
                isCurrentMonth ? "" : "outside-month",
                dateKey === today ? "today" : ""
              ].filter(Boolean).join(" ")}
              role="gridcell"
              aria-label={`${dateLocale.format(date)}: ${statusLabel}`}
              title={statusLabel}
              key={dateKey}
            >
              {date.getDate()}
            </span>
          );
        })}
      </div>
      <div className="availability-calendar-legend" aria-label={t.availabilityCalendar}>
        <span><i className="available" aria-hidden="true" />{t.availableDate}</span>
        <span><i className="occupied" aria-hidden="true" />{t.occupied}</span>
        {temporarilyUnavailable && (
          <span><i className="unknown" aria-hidden="true" />{t.unknownAvailability}</span>
        )}
      </div>
    </section>
  );
}

function OwnerBookingCalendar({ bookings, lang, t }) {
  const [month, setMonth] = useState(initialAvailabilityCalendarMonth);
  const [selectedDate, setSelectedDate] = useState(getCurrentDateKey());
  const locale = ({ fr: "fr-FR", en: "en-US", ar: "ar-MA", de: "de-DE", es: "es-ES", it: "it-IT", pt: "pt-PT", nl: "nl-NL" })[lang] || "fr-FR";
  const monthName = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month);
  const weekdayNames = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 5 + index)))
  );
  const offset = (month.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, index) =>
    new Date(month.getFullYear(), month.getMonth(), 1 - offset + index, 12)
  );
  const today = getCurrentDateKey();
  const activeBookings = bookings.filter((booking) =>
    ["pending", "accepted"].includes(booking.status) && booking.check_in && booking.check_out
  );
  const selectedBookings = activeBookings.filter((booking) =>
    booking.check_in <= selectedDate && booking.check_out > selectedDate
  );
  const selectedDateLabel = new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(
    new Date(`${selectedDate}T12:00:00`)
  );

  return (
    <section className="owner-booking-calendar" aria-label={t.reservations}>
      <div className="owner-booking-calendar-heading">
        <div>
          <h4>{t.availabilityCalendar}</h4>
          <p>{t.stayManagementIntro}</p>
        </div>
        <div className="availability-calendar-nav">
          <button type="button" aria-label={t.previousMonth} onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}>
            {lang === "ar" ? "›" : "‹"}
          </button>
          <strong aria-live="polite">{monthName}</strong>
          <button type="button" aria-label={t.nextMonth} onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}>
            {lang === "ar" ? "‹" : "›"}
          </button>
        </div>
      </div>
      <div className="availability-calendar-grid owner-booking-calendar-grid" role="grid">
        {weekdayNames.map((weekday, index) => (
          <span className="availability-weekday" role="columnheader" key={`${weekday}-${index}`}>{weekday}</span>
        ))}
        {cells.map((date) => {
          const dateKey = toLocalDateKey(date);
          const count = activeBookings.filter((booking) => booking.check_in <= dateKey && booking.check_out > dateKey).length;
          return (
            <button
              className={["availability-calendar-day", "owner-booking-calendar-day", date.getMonth() === month.getMonth() ? "" : "outside-month", dateKey === today ? "today" : "", dateKey === selectedDate ? "selected" : "", count ? "has-bookings" : ""].filter(Boolean).join(" ")}
              type="button"
              role="gridcell"
              aria-pressed={dateKey === selectedDate}
              aria-label={`${new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(date)}: ${count}`}
              key={dateKey}
              onClick={() => setSelectedDate(dateKey)}
            >
              <span>{date.getDate()}</span>
              {count > 0 && <small>{count}</small>}
            </button>
          );
        })}
      </div>
      <div className="owner-booking-calendar-agenda">
        <strong>{selectedDateLabel}</strong>
        {selectedBookings.length > 0 ? selectedBookings.map((booking) => (
          <div className="owner-booking-calendar-agenda-item" key={booking.id}>
            <span className={`owner-booking-calendar-dot ${booking.status}`} aria-hidden="true" />
            <div>
              <b>{booking.property_title || t.reservations}</b>
              <span>{booking.tenant_full_name || ""}</span>
            </div>
            <small>{t.bookingFilterLabels?.[booking.status] || booking.status}</small>
          </div>
        )) : <p>{t.noReservationsFound}</p>}
      </div>
    </section>
  );
}

function BookingDatePicker({
  property,
  periods,
  checkIn,
  checkOut,
  disabled,
  onChange,
  lang,
  t
}) {
  const [month, setMonth] = useState(initialAvailabilityCalendarMonth);
  const locale = ({ fr: "fr-FR", en: "en-US", ar: "ar-MA", de: "de-DE", es: "es-ES", it: "it-IT", pt: "pt-PT", nl: "nl-NL" })[lang] || "fr-FR";
  const monthName = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric"
  }).format(month);
  const weekdayNames = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(locale, {
      weekday: "short",
      timeZone: "UTC"
    }).format(new Date(Date.UTC(2026, 0, 5 + index)))
  );
  const offset = (month.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, index) =>
    new Date(month.getFullYear(), month.getMonth(), 1 - offset + index)
  );
  const today = getCurrentDateKey();
  const dateLocale = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
  const listingStart = property.availability_start || "";
  const listingEnd = property.availability_end || "";
  const latestCheckOut = listingEnd ? addDateKeyDays(listingEnd, 1) : "";

  function isOccupied(dateKey) {
    return periods.some(
      (period) => period.start_date <= dateKey && period.end_date >= dateKey
    );
  }

  function isCheckInAvailable(dateKey) {
    return dateKey >= today
      && (!listingStart || dateKey >= listingStart)
      && (!listingEnd || dateKey <= listingEnd)
      && !isOccupied(dateKey);
  }

  function isCheckOutAvailable(dateKey) {
    return Boolean(checkIn)
      && dateKey > checkIn
      && (!latestCheckOut || dateKey <= latestCheckOut)
      && (!listingStart || checkIn >= listingStart)
      && isBookingRangeAvailable(checkIn, dateKey, periods);
  }

  function selectDate(dateKey) {
    if (!checkIn || checkOut || dateKey <= checkIn) {
      onChange(dateKey, "");
      return;
    }
    if (isCheckOutAvailable(dateKey)) onChange(checkIn, dateKey);
  }

  return (
    <div className="booking-date-picker" aria-label={t.bookingDates}>
      <div className="availability-calendar-heading">
        <h3>{t.bookingDates}</h3>
        <div className="availability-calendar-nav">
          <button
            type="button"
            aria-label={t.previousMonth}
            disabled={disabled}
            onClick={() => setMonth((current) =>
              new Date(current.getFullYear(), current.getMonth() - 1, 1)
            )}
          >
            ‹
          </button>
          <strong aria-live="polite">{monthName}</strong>
          <button
            type="button"
            aria-label={t.nextMonth}
            disabled={disabled}
            onClick={() => setMonth((current) =>
              new Date(current.getFullYear(), current.getMonth() + 1, 1)
            )}
          >
            ›
          </button>
        </div>
      </div>
      <p className="booking-date-instructions" role="status">
        {checkIn && !checkOut ? t.selectCheckOut : t.selectCheckIn}
      </p>
      <div className="availability-calendar-grid" role="grid">
        {weekdayNames.map((weekday, index) => (
          <span className="availability-weekday" role="columnheader" key={`${weekday}-${index}`}>
            {weekday}
          </span>
        ))}
        {cells.map((date) => {
          const dateKey = toLocalDateKey(date);
          const isCurrentMonth = date.getMonth() === month.getMonth();
          const occupied = isOccupied(dateKey);
          const choosingCheckOut = Boolean(checkIn && !checkOut && dateKey > checkIn);
          const selectable = !disabled && (
            choosingCheckOut
              ? isCheckOutAvailable(dateKey)
              : isCheckInAvailable(dateKey)
          );
          const selected = dateKey === checkIn || dateKey === checkOut;
          const inRange = checkIn && checkOut
            && dateKey > checkIn
            && dateKey < checkOut;

          return (
            <button
              className={[
                "availability-calendar-day",
                occupied ? "occupied" : "available",
                isCurrentMonth ? "" : "outside-month",
                dateKey === today ? "today" : "",
                selected ? "selected" : "",
                inRange ? "in-range" : ""
              ].filter(Boolean).join(" ")}
              type="button"
              role="gridcell"
              aria-pressed={selected}
              aria-label={`${dateLocale.format(date)}: ${occupied ? t.occupied : t.availableDate}`}
              disabled={!isCurrentMonth || !selectable}
              key={dateKey}
              onClick={() => selectDate(dateKey)}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
      <div className="availability-calendar-legend" aria-label={t.availabilityCalendar}>
        <span><i className="available" aria-hidden="true" />{t.availableDate}</span>
        <span><i className="occupied" aria-hidden="true" />{t.occupied}</span>
      </div>
      <div className="booking-date-selection" aria-live="polite">
        <span>{t.checkIn}: <strong>{checkIn ? formatListingDate(checkIn, lang) : t.notSet}</strong></span>
        <span>{t.checkOut}: <strong>{checkOut ? formatListingDate(checkOut, lang) : t.notSet}</strong></span>
      </div>
    </div>
  );
}

function RentalBookingForm({
  property,
  periods,
  availability,
  availabilityLoading,
  availabilityError,
  onRetryAvailability,
  user,
  lang,
  t,
  onRequireLogin,
  onRequestBooking,
  onVerifyIdentity
}) {
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState(false);
  const estimate = getBookingEstimate(property, checkIn, checkOut);
  const isUnavailable = availability?.status === "unconfirmed";

  async function submitRequest(event) {
    event.preventDefault();
    setFormError("");
    setSuccess(false);
    if (!user) {
      onRequireLogin();
      return;
    }
    if (!estimate || !isBookingRangeAvailable(checkIn, checkOut, periods)) {
      setFormError(t.dateRangeUnavailable);
      return;
    }

    setSubmitting(true);
    try {
      await onRequestBooking({
        propertyId: property.id,
        checkIn,
        checkOut,
        message: requestMessage.trim()
      });
      setSuccess(true);
      setRequestMessage("");
    } catch (error) {
      if (error.code === "23P01") {
        setFormError(t.bookingConflict);
      } else if (error.message?.includes("booking_unavailable")) {
        setFormError(t.bookingUnavailable);
      } else if (error.message?.includes("identity_verification_required")) {
        setFormError(t.bookingIdentityRequired);
      } else if (error.message?.includes("booking_dates_invalid")) {
        setFormError(t.dateRangeUnavailable);
      } else if (error.message?.includes("price")) {
        setFormError(t.bookingPriceInvalid);
      } else {
        setFormError(t.bookingRequestError + error.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rental-booking-card" aria-labelledby={`booking-title-${property.id}`}>
      <div>
        <p className="eyebrow">{t.rentalPeriod}</p>
        <h2 id={`booking-title-${property.id}`}>{t.bookingTitle}</h2>
      </div>
      {availabilityLoading ? (
        <p className="availability-state" role="status">{t.loadingAvailability}</p>
      ) : availabilityError ? (
        <div className="availability-load-error">
          <p className="availability-error" role="alert">
            {t.availabilityLoadError}{availabilityError}
          </p>
          <button className="secondary" type="button" onClick={onRetryAvailability}>
            {t.tryAgain}
          </button>
        </div>
      ) : isUnavailable ? (
        <p className="availability-state">{t.bookingUnavailable}</p>
      ) : (
        <form className="booking-request-form" onSubmit={submitRequest}>
          <BookingDatePicker
            property={property}
            periods={periods}
            checkIn={checkIn}
            checkOut={checkOut}
            disabled={submitting}
            onChange={(nextCheckIn, nextCheckOut) => {
              setCheckIn(nextCheckIn);
              setCheckOut(nextCheckOut);
              setSuccess(false);
              setFormError("");
            }}
            lang={lang}
            t={t}
          />
          <label htmlFor={`booking-message-${property.id}`}>{t.bookingMessage}</label>
          <textarea
            id={`booking-message-${property.id}`}
            rows="3"
            maxLength="2000"
            placeholder={t.bookingMessagePlaceholder}
            value={requestMessage}
            disabled={submitting}
            onChange={(event) => setRequestMessage(event.target.value)}
          />
          {estimate ? (
            <div className="booking-price-summary">
              <span>{estimate.nights} {t.bookingNights}</span>
              <span>
                {t.bookingUnitPrice}: {formatBookingPrice(estimate.unitPrice, property.currency, lang)}
                {" / "}
                {t.rentalPeriodSuffixes[estimate.period]}
              </span>
              <strong>
                {t.bookingTotal}: {formatBookingPrice(estimate.total, property.currency, lang)}
              </strong>
            </div>
          ) : (
            <p className="availability-state">
              {checkIn ? t.selectCheckOut : t.selectCheckIn}
            </p>
          )}
          <p className="booking-pricing-note">{t.bookingBillingNote}</p>
          {formError && <p className="availability-error" role="alert">{formError}</p>}
          {formError && formError === t.bookingIdentityRequired && (
            <button className="secondary verification-profile-button" type="button" onClick={onVerifyIdentity}>
              {t.verificationIdentity}
            </button>
          )}
          {success && <p className="booking-success" role="status">{t.bookingSubmitted}</p>}
          <button
            className="primary detail-contact-button"
            type="submit"
            disabled={submitting || !estimate}
          >
            {submitting ? t.requestingBooking : t.requestBooking}
          </button>
        </form>
      )}
    </section>
  );
}

function PropertyAvailabilityManager({
  property,
  periods,
  acceptedPeriods = [],
  availability,
  status,
  loading,
  error,
  onRetryAvailability,
  lang,
  t,
  onSetStatus,
  onCreatePeriod,
  onUpdatePeriod,
  onCancelPeriod
}) {
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const propertyPeriods = periods
    .filter((period) => String(period.property_id) === String(property.id))
    .sort((first, second) => first.start_date.localeCompare(second.start_date));
  const propertyAcceptedPeriods = acceptedPeriods
    .filter((period) => String(period.property_id) === String(property.id));

  function startNewPeriod() {
    setFormError("");
    setDraft({ id: null, start_date: "", end_date: "" });
  }

  async function savePeriod(event) {
    event.preventDefault();
    if (!draft?.start_date || !draft?.end_date) return;
    if (draft.end_date < draft.start_date) {
      setFormError(t.invalidAvailabilityDates);
      return;
    }
    const overlaps = propertyPeriods.some((period) =>
      String(period.id) !== String(draft.id)
      && draft.start_date <= period.end_date
      && draft.end_date >= period.start_date
    );
    if (overlaps) {
      setFormError(t.occupancyOverlap);
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      const values = {
        start_date: draft.start_date,
        end_date: draft.end_date
      };
      if (draft.id) {
        await onUpdatePeriod(draft.id, values);
      } else {
        await onCreatePeriod(property.id, values);
      }
      setDraft(null);
    } catch (saveError) {
      setFormError(saveError.code === "23P01"
        ? t.occupancyOverlap
        : t.availabilitySaveError + saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(event) {
    const nextStatus = event.target.value;
    if (nextStatus === "rented") {
      startNewPeriod();
      return;
    }
    setFormError("");
    setSaving(true);
    try {
      await onSetStatus(property.id, nextStatus);
    } catch (statusError) {
      setFormError(t.availabilitySaveError + statusError.message);
    } finally {
      setSaving(false);
    }
  }

  async function cancelPeriod(periodId) {
    if (!window.confirm(t.cancelPeriodConfirm)) return;
    setSaving(true);
    setFormError("");
    try {
      await onCancelPeriod(periodId);
      if (String(draft?.id) === String(periodId)) setDraft(null);
    } catch (cancelError) {
      setFormError(t.availabilitySaveError + cancelError.message);
    } finally {
      setSaving(false);
    }
  }

  function editPeriod(period) {
    setFormError("");
    setDraft({
      id: period.id,
      start_date: period.start_date,
      end_date: period.end_date
    });
  }

  return (
    <section className="property-availability-manager">
      <div className="availability-manager-heading">
        <div>
          <h4>{t.availabilityStatus}</h4>
          <AvailabilityBadge availability={availability} t={t} />
        </div>
        <label>
          <span>{t.availabilityStatus}</span>
          <select
            value={status}
            disabled={saving}
            onChange={changeStatus}
          >
            <option value="available">{t.available}</option>
            <option value="rented">{t.currentlyRented}</option>
            <option value="temporarily_unavailable">{t.temporarilyUnavailable}</option>
          </select>
        </label>
      </div>

      {formError && <p className="availability-error" role="alert">{formError}</p>}

      {loading ? (
        <p className="availability-state" role="status">{t.loadingAvailability}</p>
      ) : error ? (
        <div className="availability-load-error">
          <p className="availability-error" role="alert">{t.availabilityLoadError}{error}</p>
          <button className="secondary" type="button" onClick={onRetryAvailability}>
            {t.tryAgain}
          </button>
        </div>
      ) : (
        <>
          <AvailabilityCalendar
            periods={[...propertyPeriods, ...propertyAcceptedPeriods]}
            temporarilyUnavailable={status === "temporarily_unavailable"}
            lang={lang}
            t={t}
          />
          <div className="occupancy-period-list">
            <div className="occupancy-list-heading">
              <h4>{t.occupied}</h4>
              <p className="availability-state">{t.dateRangeUnavailable}</p>
              <button
                className="secondary"
                type="button"
                disabled={saving}
                onClick={startNewPeriod}
              >
                + {t.addOccupancy}
              </button>
            </div>
            {propertyPeriods.length === 0 ? (
              <p className="availability-state">{t.noOccupancyPeriods}</p>
            ) : (
              propertyPeriods.map((period) => (
                <div className="occupancy-period-row" key={period.id}>
                  <span>
                    {formatListingDate(period.start_date, lang)}
                    {" – "}
                    {formatListingDate(period.end_date, lang)}
                  </span>
                  <div>
                    <button
                      className="view-btn"
                      type="button"
                      disabled={saving}
                      onClick={() => editPeriod(period)}
                    >
                      {t.editPeriod}
                    </button>
                    <button
                      className="occupancy-cancel-button"
                      type="button"
                      disabled={saving}
                      onClick={() => cancelPeriod(period.id)}
                    >
                      {t.cancelPeriod}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          {draft && (
            <form className="occupancy-period-form" onSubmit={savePeriod}>
              <div className="form-row">
                <div>
                  <label htmlFor={`occupancy-start-${property.id}`}>{t.rentalStart}</label>
                  <input
                    id={`occupancy-start-${property.id}`}
                    type="date"
                    required
                    value={draft.start_date}
                    disabled={saving}
                    onChange={(event) => setDraft((current) => ({
                      ...current,
                      start_date: event.target.value
                    }))}
                  />
                </div>
                <div>
                  <label htmlFor={`occupancy-end-${property.id}`}>{t.rentalEnd}</label>
                  <input
                    id={`occupancy-end-${property.id}`}
                    type="date"
                    required
                    value={draft.end_date}
                    disabled={saving}
                    onChange={(event) => setDraft((current) => ({
                      ...current,
                      end_date: event.target.value
                    }))}
                  />
                </div>
              </div>
              <div className="occupancy-form-actions">
                <button className="primary" type="submit" disabled={saving}>
                  {saving ? t.savingProfile : t.savePeriod}
                </button>
                <button
                  className="secondary"
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setDraft(null);
                    setFormError("");
                  }}
                >
                  {t.close}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}

function RentalBookingCard({
  booking,
  property,
  ownerView,
  reviewed,
  statusHistory,
  actionLoading,
  actionError,
  lang,
  t,
  onManage,
  onMessage,
  onViewProperty,
  onReviewSubmitted
}) {
  const [reviewRating, setReviewRating] = useState("5");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewError, setReviewError] = useState("");
  const nightCount = Math.max(0, (
    Date.parse(`${booking.check_out}T00:00:00Z`)
    - Date.parse(`${booking.check_in}T00:00:00Z`)
  ) / 86400000);
  const statusLabel = t.bookingStatusLabels[booking.status] || booking.status;
  const bookingProgressSteps = ["pending", "accepted", "completed"];
  const bookingProgressIndex = bookingProgressSteps.indexOf(booking.status);
  const bookingHasTerminalStatus = ["rejected", "cancelled", "expired"].includes(booking.status);
  const propertyTitle = booking.property_title || property?.title || t.unknownProperty;
  const canComplete = booking.status === "accepted"
    && booking.check_out <= getCurrentDateKey();

  async function submitReview(event) {
    event.preventDefault();
    if (!supabase) {
      setReviewError(t.reviewError + t.listingsNotConfigured);
      return;
    }

    setReviewSubmitting(true);
    setReviewError("");
    setReviewMessage("");
    try {
      const { error } = await supabase.rpc("submit_property_review", {
        p_booking_id: booking.id,
        p_rating: Number(reviewRating),
        p_comment: reviewComment.trim()
      });
      if (error) throw error;
      setReviewMessage(t.reviewSuccess);
      setReviewComment("");
      onReviewSubmitted(booking.id);
    } catch (error) {
      setReviewError(t.reviewError + error.message);
    } finally {
      setReviewSubmitting(false);
    }
  }

  return (
    <article
      className={`rental-booking-item ${booking.focused ? "focused" : ""}`}
      id={`booking-${booking.id}`}
    >
      <div className="lh-booking-cover">
        {property?.image ? (
          <img src={property.image} alt={propertyTitle} loading="lazy" />
        ) : (
          <div className="lh-booking-cover-placeholder" aria-hidden="true">⌂</div>
        )}
        <span className={`booking-status ${booking.status}`}>{statusLabel}</span>
      </div>
      <header className="rental-booking-item-heading">
        <div>
          <strong>{propertyTitle}</strong>
          <span>
            {[property?.city, property?.country].filter(Boolean).join(", ")}
          </span>
        </div>
      </header>

      <div className="rental-booking-details">
        <span>
          {formatListingDate(booking.check_in, lang)}
          {" – "}
          {formatListingDate(booking.check_out, lang)}
        </span>
        <span>{nightCount} {t.bookingNights}</span>
        <span>{t.rentalPeriods[booking.rental_period]}</span>
        <span>
          {t.bookingUnitPrice}: {formatBookingPrice(booking.unit_price, booking.currency, lang)}
          {" / "}
          {t.rentalPeriodSuffixes[booking.rental_period]}
        </span>
        <strong>
          {t.bookingTotal}: {formatBookingPrice(booking.total_price, booking.currency, lang)}
        </strong>
      </div>
      <div className="booking-reference-meta">
        <span><small>{t.bookingReferenceLabel || "Booking reference"}</small><strong>#{String(booking.id).slice(0, 8).toUpperCase()}</strong></span>
        {booking.created_at && <span><small>{t.bookingRequestedAtLabel || "Request sent"}</small><strong>{new Intl.DateTimeFormat(({ fr:"fr-FR", en:"en-US", ar:"ar-MA", de:"de-DE", es:"es-ES", it:"it-IT" })[lang] || "fr-FR", { dateStyle: "medium" }).format(new Date(booking.created_at))}</strong></span>}
      </div>

      <section
        className={`booking-progress-panel ${bookingHasTerminalStatus ? "is-terminal" : ""}`}
        aria-label={t.bookingProgressLabel}
      >
        {bookingHasTerminalStatus ? (
          <div className="booking-progress-terminal">
            <span className={`booking-status ${booking.status}`}>{statusLabel}</span>
            <span>
              {t.bookingFinalStatus}
            </span>
          </div>
        ) : (
          <ol className="booking-progress-steps">
            {bookingProgressSteps.map((step, index) => (
              <li
                key={step}
                className={index < bookingProgressIndex ? "is-complete" : index === bookingProgressIndex ? "is-current" : ""}
                aria-current={index === bookingProgressIndex ? "step" : undefined}
              >
                <span className="booking-progress-marker" aria-hidden="true">
                  {index < bookingProgressIndex ? "✓" : index + 1}
                </span>
                <span className="booking-progress-label">{t.bookingStatusLabels[step]}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {statusHistory?.length > 0 && (
        <details className="booking-status-history">
          <summary>{t.statusHistory}</summary>
          <ol>
            {statusHistory.map((entry) => (
              <li key={entry.id}>
                <span className={`booking-status ${entry.new_status}`}>
                  {t.bookingStatusLabels[entry.new_status] || entry.new_status}
                </span>
                <time dateTime={entry.changed_at}>
                  {new Intl.DateTimeFormat(lang === "ar" ? "ar" : lang, {
                    dateStyle: "medium",
                    timeStyle: "short"
                  }).format(new Date(entry.changed_at))}
                </time>
                {entry.change_note && (
                  <small>
                    {t.statusHistoryReason}: {entry.change_note}
                  </small>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}

      {ownerView && (
        <div className="booking-tenant-profile">
          <strong>{t.tenantDetails}</strong>
          <div className="booking-tenant-info">
            <UserAvatar
              url={booking.tenant_avatar_url}
              name={booking.tenant_full_name || t.tenantDetails}
              className="booking-tenant-avatar"
              unknownLabel={t.tenantDetails}
            />
            <div>
              <span>{booking.tenant_full_name || t.notSet}</span>
              <span>{booking.tenant_phone || t.notSet}</span>
              <span>
                {[booking.tenant_city, booking.tenant_country]
                  .filter(Boolean)
                  .join(", ") || t.notSet}
              </span>
            </div>
          </div>
        </div>
      )}

      {booking.request_message && (
        <p className="booking-request-message">{booking.request_message}</p>
      )}

      {actionLoading && (
        <p className="booking-action-pending" role="status" aria-live="polite">
          <span className="booking-action-spinner" aria-hidden="true" />
          {t.updatingBookingStatus}
        </p>
      )}
      {actionError && (
        <p className="availability-error" role="alert">{actionError}</p>
      )}
      {!ownerView && booking.status === "completed" && (
        reviewed ? (
          <p className="trust-inline-success" role="status">{t.reviewAlreadyExists}</p>
        ) : (
          <form className="booking-review-form" onSubmit={submitReview}>
            <h4>{t.reviewTitle}</h4>
            <p>{t.reviewPrompt}</p>
            <label>
              {t.reviewRating}
              <select
                value={reviewRating}
                onChange={(event) => setReviewRating(event.target.value)}
              >
                {[5, 4, 3, 2, 1].map((rating) => (
                  <option key={rating} value={rating}>{rating} / 5</option>
                ))}
              </select>
            </label>
            <label>
              {t.reviewComment}
              <textarea
                value={reviewComment}
                onChange={(event) => setReviewComment(event.target.value)}
                minLength={1}
                maxLength={2000}
                required
                placeholder={t.reviewPlaceholder}
              />
            </label>
            {reviewError && <p className="availability-error" role="alert">{reviewError}</p>}
            {reviewMessage && <p className="trust-inline-success" role="status">{reviewMessage}</p>}
            <button className="primary" type="submit" disabled={reviewSubmitting}>
              {reviewSubmitting ? t.requestingBooking : t.submitReview}
            </button>
          </form>
        )
      )}
      <p className="booking-cancellation-note">{t.cancellationRules}</p>

      <div className="rental-booking-actions">
        <button
          className="secondary"
          type="button"
          onClick={() => onViewProperty(property || { id: booking.property_id })}
        >
          {t.bookingProperty}
        </button>
        {(booking.status === "accepted" || booking.status === "completed") && (
          <BookingSummaryButton
            booking={booking}
            propertyTitle={propertyTitle}
            guestName={booking.tenant_full_name || ""}
            lang={lang}
          />
        )}
        <button
          className="secondary"
          type="button"
          disabled={actionLoading}
          onClick={() => onMessage(booking)}
        >
          {t.bookingConversation}
        </button>
        {!ownerView && booking.status === "accepted" && (
          <BookingPaymentButton
            supabase={supabase}
            bookingType="rental"
            bookingId={booking.id}
            status={booking.status}
            currency={booking.currency}
            lang={lang}
          />
        )}
        {ownerView && booking.status === "pending" && (
          <>
            <button
              className="primary"
              type="button"
              disabled={actionLoading}
              onClick={() => onManage(booking, "accept")}
            >
              {t.acceptBooking}
            </button>
            <button
              className="occupancy-cancel-button"
              type="button"
              disabled={actionLoading}
              onClick={() => onManage(booking, "reject")}
            >
              {t.rejectBooking}
            </button>
          </>
        )}
        {ownerView && booking.status === "accepted" && (
          <>
            <button
              className="occupancy-cancel-button"
              type="button"
              disabled={actionLoading}
              onClick={() => onManage(booking, "cancel")}
            >
              {t.cancelBooking}
            </button>
            {canComplete && (
              <button
                className="secondary"
                type="button"
                disabled={actionLoading}
                onClick={() => onManage(booking, "complete")}
              >
                {t.completeBooking}
              </button>
            )}
          </>
        )}
        {!ownerView && booking.status === "pending" && (
          <button
            className="occupancy-cancel-button"
            type="button"
            disabled={actionLoading}
            onClick={() => onManage(booking, "cancel")}
          >
            {t.cancelBookingRequest}
          </button>
        )}
      </div>
    </article>
  );
}

function DashboardTrustCenter({ userId, t, lang = "fr", bookingTrustError, onCompleteProfile }) {
  const isArabic = lang === "ar";
  const [verificationType, setVerificationType] = useState("identity");
  const [verificationPropertyId, setVerificationPropertyId] = useState("");
  const [verificationFiles, setVerificationFiles] = useState([]);
  const [verificationRequests, setVerificationRequests] = useState([]);
  const [identityVerified, setIdentityVerified] = useState(false);
  const [hostApproved, setHostApproved] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminData, setAdminData] = useState(null);
  const [loadedUserId, setLoadedUserId] = useState(null);
  const loading = loadedUserId !== userId;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [adminError, setAdminError] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);

  const loadTrustData = useCallback(async () => {
    if (!userId || !supabase) {
      return;
    }

    try {
      const { data: requestData, error: requestError } = await supabase.rpc(
        "get_my_verification_requests"
      );
      if (requestError) throw requestError;
      setVerificationRequests(requestData || []);
      const { data: profileStatus, error: profileStatusError } = await supabase
        .from("profiles")
        .select("identity_verified_at, verified_at, roles")
        .eq("id", userId)
        .maybeSingle();
      if (profileStatusError) throw profileStatusError;
      const nextIdentityVerified = Boolean(profileStatus?.identity_verified_at);
      const nextHostApproved = Boolean(
        profileStatus?.verified_at
        && Array.isArray(profileStatus?.roles)
        && profileStatus.roles.includes("owner")
      );
      setIdentityVerified(nextIdentityVerified);
      setHostApproved(nextHostApproved);
      if (!nextIdentityVerified || nextHostApproved
        || requestData?.some((request) => request.verification_type === "host" && request.status === "pending")) {
        setVerificationType("identity");
      }
      setError("");
    } catch (loadError) {
      setError(t.trustDataError + loadError.message);
    }

    try {
      const { data: adminResult, error: adminCheckError } = await supabase.rpc(
        "is_platform_admin"
      );
      if (adminCheckError) throw adminCheckError;
      setIsAdmin(Boolean(adminResult));
      setAdminError("");
      if (!adminResult) {
        setAdminData(null);
        return;
      }

      setIsAdmin(true);
      const adminLists = [
        ["users", "admin_list_users"],
        ["properties", "admin_list_properties"],
        ["bookings", "admin_list_bookings"],
        ["reports", "admin_list_reports"],
        ["verifications", "admin_list_verification_requests"],
        ["hotels", "admin_list_hotels"]
      ];
      const listResults = await Promise.all(adminLists.map(async ([key, rpcName]) => {
        const { data, error: listError } = await supabase.rpc(rpcName);
        if (listError) return { key, error: listError.message, data: [] };
        return { key, data: data || [] };
      }));
      const nextAdminData = {
        users: [], properties: [], bookings: [], reports: [], verifications: [], hotels: []
      };
      const failedLists = [];
      for (const result of listResults) {
        nextAdminData[result.key] = result.data;
        if (result.error) failedLists.push(result.key + ": " + result.error);
      }
      setAdminData(nextAdminData);
      setAdminError(failedLists.length
        ? t.adminError + failedLists.join(" · ")
        : "");
    } catch (loadError) {
      setIsAdmin(false);
      setAdminData(null);
      setAdminError(t.adminError + loadError.message);
    } finally {
      setLoadedUserId(userId);
    }
  }, [userId, t.adminError, t.trustDataError]);

  useEffect(() => {
    // Supabase results update state only after asynchronous requests complete.
    // oxlint-disable-next-line react/set-state-in-effect
    loadTrustData();
  }, [loadTrustData]);

  async function submitVerification(event) {
    event.preventDefault();
    if (!supabase) {
      setError(t.verificationSubmitError + t.authUnavailable);
      return;
    }
    const minimumFiles = verificationType === "host" ? 2 : 1;
    if (verificationFiles.length < minimumFiles || verificationFiles.length > 5) {
      setError(t.verificationSubmitError + (verificationType === "host" ? t.verificationHostFilesLimit : t.verificationFilesLimit));
      return;
    }
    if (verificationType === "property" && !verificationPropertyId.trim()) {
      setError(t.verificationSubmitError + t.verificationPropertyId);
      return;
    }
    if (verificationFiles.some((file) => file.size > 20 * 1024 * 1024)) {
      setError(t.verificationUploadError + t.verificationFiles);
      return;
    }

    setSubmitting(true);
    setError("");
    setMessage("");
    const uploadedPaths = [];
    try {
      if (verificationType === "host") {
        const [profileResult, privateResult] = await Promise.all([
          supabase.from("profiles")
            .select("full_name, phone, city, avatar_url")
            .eq("id", userId)
            .maybeSingle(),
          supabase.from("profile_private_details")
            .select("age, birth_year, national_id_number")
            .eq("user_id", userId)
            .maybeSingle()
        ]);
        if (profileResult.error) throw profileResult.error;
        if (privateResult.error) throw privateResult.error;
        const profile = profileResult.data;
        const privateDetails = privateResult.data;
        if (
          !profile?.full_name?.trim()
          || !profile?.phone?.trim()
          || !profile?.city?.trim()
          || !privateDetails?.national_id_number?.trim()
          || privateDetails?.age == null
          || Number(privateDetails.age) < 18
        ) {
          throw new Error(t.verificationProfileIncomplete);
        }
      }
      for (const file of verificationFiles) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const objectPath = `${userId}/verification/${crypto.randomUUID()}-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("locahome-verification")
          .upload(objectPath, file, {
            contentType: file.type || undefined,
            upsert: false
          });
        if (uploadError) throw uploadError;
        uploadedPaths.push(objectPath);
      }

      const { error: requestError } = await supabase.rpc(
        "submit_verification_request",
        {
          p_verification_type: verificationType,
          p_property_id: verificationType === "property"
            ? verificationPropertyId.trim()
            : null,
          p_document_paths: uploadedPaths
        }
      );
      if (requestError) throw requestError;

      setVerificationFiles([]);
      setVerificationPropertyId("");
      setMessage(t.verificationSuccess);
      await loadTrustData();
    } catch (uploadOrRequestError) {
      let detail = uploadOrRequestError.message;
      if (uploadedPaths.length > 0) {
        const { error: cleanupError } = await supabase.storage
          .from("locahome-verification")
          .remove(uploadedPaths);
        if (cleanupError) detail += ` ${cleanupError.message}`;
      }
      setError(t.verificationSubmitError + detail);
    } finally {
      setSubmitting(false);
    }
  }

  async function runAdminAction(rpcName, args) {
    if (!supabase || !isAdmin) return;
    setAdminBusy(true);
    setAdminError("");
    try {
      const { error: actionError } = await supabase.rpc(rpcName, args);
      if (actionError) throw actionError;
      await loadTrustData();
    } catch (actionError) {
      setAdminError(t.adminActionError + actionError.message);
    } finally {
      setAdminBusy(false);
    }
  }

  async function openPrivateDocument(path) {
    if (!supabase || !isAdmin) return;
    setAdminError("");
    const { data, error: signedUrlError } = await supabase.storage
      .from("locahome-verification")
      .createSignedUrl(path, 60);
    if (signedUrlError) {
      setAdminError(t.adminActionError + signedUrlError.message);
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  function updateReport(report, status) {
    const note = window.prompt(t.adminNotePrompt, "");
    if (note === null) return;
    runAdminAction("admin_update_marketplace_report", {
      p_report_id: report.id,
      p_status: status,
      p_review_note: note
    });
  }

  function reviewVerification(request, status) {
    const note = window.prompt(t.adminNotePrompt, "");
    if (note === null) return;
    runAdminAction("admin_review_verification_request", {
      p_request_id: request.id,
      p_status: status,
      p_review_note: note
    });
  }

  function updateUserSuspension(user, suspended) {
    if (suspended && !window.confirm(t.suspensionConfirm)) return;
    const reason = suspended ? window.prompt(t.suspensionPrompt, "") : "";
    if (suspended && !reason?.trim()) return;
    runAdminAction("admin_set_user_suspension", {
      p_user_id: user.user_id,
      p_suspended: suspended,
      p_reason: reason
    });
  }

  function manageAdminBooking(booking, action) {
    if (!window.confirm(t.adminBookingActionConfirm)) return;
    const reason = window.prompt(t.adminBookingReasonPrompt, "");
    if (reason === null) return;
    runAdminAction("admin_manage_rental_booking", {
      p_booking_id: booking.booking_id,
      p_action: action,
      p_reason: reason
    });
  }

  function reviewHotel(hotel, status) {
    const note = window.prompt(t.adminNotePrompt, "");
    if (note === null) return;
    runAdminAction("admin_review_hotel", {
      p_hotel_id: hotel.hotel_id,
      p_status: status,
      p_review_note: note
    });
  }

  function updatePropertyModeration(property, status) {
    if (status === "removed" && !window.confirm(t.propertyRemoveConfirm)) return;
    runAdminAction("admin_set_property_moderation", {
      p_property_id: property.property_id,
      p_status: status
    });
  }

  const [adminSearch, setAdminSearch] = useState("");
  const [adminStatusFilter, setAdminStatusFilter] = useState("all");
  const [adminDateFrom, setAdminDateFrom] = useState("");
  const [adminDateTo, setAdminDateTo] = useState("");
  const filteredAdminRecords = adminData ? Object.fromEntries(
    Object.entries(adminData).map(([key, records]) => [key, records.filter((record) => {
      const query = adminSearch.trim().toLocaleLowerCase();
      const searchableText = Object.values(record || {}).flatMap((value) =>
        Array.isArray(value) ? value : [value]
      ).filter((value) => value != null && typeof value !== "object")
        .join(" ").toLocaleLowerCase();
      const recordStatus = String(
        record.status || record.moderation_status || record.verification_status
        || (key === "users" ? (record.suspended_at ? "suspended" : "active") : "")
      ).toLowerCase();
      const recordDateValue = record.created_at || record.submitted_at || record.updated_at || null;
      const recordDate = recordDateValue ? String(recordDateValue).slice(0, 10) : "";
      const matchesDateFrom = !adminDateFrom || (recordDate && recordDate >= adminDateFrom);
      const matchesDateTo = !adminDateTo || (recordDate && recordDate <= adminDateTo);
      return (!query || searchableText.includes(query))
        && (adminStatusFilter === "all" || recordStatus === adminStatusFilter)
        && matchesDateFrom
        && matchesDateTo;
    })])
  ) : null;

  function openAdminSection(event, sectionId) {
    event.preventDefault();
    const section = document.getElementById(sectionId);
    if (!section) return;
    section.open = true;
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <section className="dashboard-role-section trust-center" id="trust-center">
      <header className="dashboard-heading">
        <div>
          <h3>{t.trustCenter}</h3>
          <p>{t.trustSubtitle}</p>
        </div>
      </header>
      {bookingTrustError && (
        <p className="availability-error" role="alert">{bookingTrustError}</p>
      )}
      {adminError && !isAdmin && (
        <p className="availability-error" role="alert">{adminError}</p>
      )}

      <div className="trust-center-grid">
        <section className="trust-card" aria-labelledby="verification-title">
          <h4 id="verification-title">{t.verificationTitle}</h4>
          <p>{t.verificationPrivateNote}</p>
          <div className="verification-overview" aria-live="polite">
            <div className="verification-overview-item">
              <span className="verification-overview-label">{t.verificationIdentity}</span>
              <strong className={`trust-status ${identityVerified ? "approved" : (verificationRequests.find((request) => request.verification_type === "identity")?.status || "pending")}`}>
                {identityVerified
                  ? t.verificationApproved
                  : (() => {
                    const request = verificationRequests.find((item) => item.verification_type === "identity");
                    return request
                      ? t[`verification${request.status[0].toUpperCase()}${request.status.slice(1)}`]
                      : t.verificationNoRequests;
                  })()}
              </strong>
            </div>
            <div className="verification-overview-item">
              <span className="verification-overview-label">{t.verificationHost}</span>
              <strong className={`trust-status ${hostApproved ? "approved" : (verificationRequests.find((request) => request.verification_type === "host")?.status || "pending")}`}>
                {hostApproved
                  ? t.verificationApproved
                  : (() => {
                    const request = verificationRequests.find((item) => item.verification_type === "host");
                    return request
                      ? t[`verification${request.status[0].toUpperCase()}${request.status.slice(1)}`]
                      : t.verificationNoRequests;
                  })()}
              </strong>
            </div>
          </div>
          <form onSubmit={submitVerification}>
            <label>
              {t.verificationTitle}
              <select
                value={verificationType}
                onChange={(event) => setVerificationType(event.target.value)}
              >
                {identityVerified && !hostApproved && (
                  <option value="host">{t.verificationHost}</option>
                )}
                <option value="identity">{t.verificationIdentity}</option>
                {hostApproved && (
                  <option value="property">{t.verificationProperty}</option>
                )}
              </select>
            </label>
            {identityVerified && !hostApproved && !verificationRequests.some(
              (request) => request.verification_type === "host" && request.status === "pending"
            ) && (
              <div className="verification-host-requirements">
                <p>{t.hostApplicationReady}</p>
                <button
                  className="secondary verification-profile-button"
                  type="button"
                  onClick={() => setVerificationType("host")}
                >
                  {t.verificationHost}
                </button>
              </div>
            )}
            {hostApproved && (
              <p className="trust-inline-success" role="status">{t.hostApplicationApproved}</p>
            )}
            {verificationRequests.some(
              (request) => request.verification_type === "host" && request.status === "pending"
            ) && (
              <p className="verification-host-requirements" role="status">{t.hostApplicationPending}</p>
            )}
            {verificationType === "identity" && (
              <p className="verification-host-requirements">{t.verificationIdentityHint}</p>
            )}
            {verificationType === "host" && identityVerified && !hostApproved && (
              <>
                <p className="verification-host-requirements">{t.verificationHostHint}</p>
                <button className="secondary verification-profile-button" type="button" onClick={onCompleteProfile}>
                  {t.verificationCompleteProfile}
                </button>
              </>
            )}
            {verificationType === "property" && (
              <label>
                {t.verificationPropertyId}
                <input
                  value={verificationPropertyId}
                  onChange={(event) => setVerificationPropertyId(event.target.value)}
                  required
                />
              </label>
            )}
            <label>
              {t.verificationFiles}
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                multiple
                required
                onChange={(event) => setVerificationFiles(
                  [...(event.target.files || [])]
                )}
              />
            </label>
            <p>{t.verificationFilesLimit}</p>
            <button className="primary" type="submit" disabled={submitting}>
              {submitting ? t.requestingBooking : t.verificationSubmit}
            </button>
          </form>

          {loading && <p role="status">{t.loading}</p>}
          {error && <p className="availability-error" role="alert">{error}</p>}
          {message && <p className="trust-inline-success" role="status">{message}</p>}
          <ul className="trust-request-list">
            {!loading && verificationRequests.length === 0 && (
              <li>{t.verificationNoRequests}</li>
            )}
            {verificationRequests.map((request) => (
              <li key={request.id}>
                <span>
                  {request.verification_type === "identity"
                    ? t.verificationIdentity
                    : request.verification_type === "host"
                      ? t.verificationHost
                      : `${t.verificationProperty} · ${request.property_id}`}
                </span>
                <span className={`trust-status ${request.status}`}>
                  {t[`verification${request.status[0].toUpperCase()}${request.status.slice(1)}`]}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {isAdmin && (
          <section className="trust-card admin-trust-card" aria-labelledby="admin-title">
            <div className="admin-trust-heading">
              <div>
                <h4 id="admin-title">{t.adminTitle}</h4>
                <p>{t.adminSubtitle}</p>
              </div>
              <button
                className="secondary"
                type="button"
                disabled={adminBusy || loading}
                onClick={loadTrustData}
              >
                {t.adminRefresh}
              </button>
            </div>
            {adminError && <p className="availability-error" role="alert">{adminError}</p>}
            {(adminBusy || loading) && <p role="status">{t.adminLoading}</p>}

            {adminData && (
              <>
                <section className="superadmin-overview" aria-label={lang === "fr" ? "Vue d'ensemble" : isArabic ? "نظرة عامة" : "Overview"}>
                  <div className="superadmin-overview-heading">
                    <div><h5>{lang === "fr" ? "Vue d’ensemble" : isArabic ? "نظرة عامة" : "Platform overview"}</h5><p>{lang === "fr" ? "Un aperçu rapide de l’activité de LocaHome." : isArabic ? "نظرة سريعة على نشاط منصة LocaHome." : "A quick snapshot of LocaHome activity."}</p></div>
                    <span>{lang === "fr" ? "EN DIRECT" : isArabic ? "مباشر" : "LIVE"}</span>
                  </div>
                  <div className="superadmin-overview-grid">
                    <article><i>♙</i><span><small>{t.adminUsers}</small><strong>{adminData.users.length}</strong></span></article>
                    <article><i>⌂</i><span><small>{t.adminProperties}</small><strong>{adminData.properties.length}</strong></span></article>
                    <article><i>▦</i><span><small>{t.adminHotels}</small><strong>{adminData.hotels.length}</strong></span></article>
                    <article><i>▣</i><span><small>{t.adminBookings}</small><strong>{adminData.bookings.length}</strong></span></article>
                    <article><i>✓</i><span><small>{t.adminVerifications}</small><strong>{adminData.verifications.filter((item) => item.status === "pending").length}</strong><em>{lang === "fr" ? "En attente" : isArabic ? "قيد الانتظار" : "Pending"}</em></span></article>
                    <article><i>⚑</i><span><small>{t.adminReports}</small><strong>{adminData.reports.filter((item) => item.status === "open").length}</strong><em>{lang === "fr" ? "À traiter" : isArabic ? "مفتوحة" : "Open"}</em></span></article>
                  </div>
                </section>
                <nav className="superadmin-shortcuts" aria-label={lang === "fr" ? "Raccourcis d’administration" : isArabic ? "اختصارات الإدارة" : "Admin shortcuts"}>
                  <div className="superadmin-shortcuts-heading">
                    <h5>{lang === "fr" ? "Accès rapide" : isArabic ? "وصول سريع" : "Quick access"}</h5>
                    <p>{lang === "fr" ? "Choisissez une rubrique pour accéder directement à sa gestion." : isArabic ? "اختار القسم باش تمشي مباشرة للتسيير ديالو." : "Choose a section to jump directly to its management."}</p>
                  </div>
                  <div className="superadmin-shortcut-group">
                    <span>{lang === "fr" ? "SÉCURITÉ ET COMMUNAUTÉ" : isArabic ? "الأمان والمجتمع" : "SAFETY & COMMUNITY"}</span>
                    <div className="superadmin-shortcut-grid">
                      <a className="superadmin-shortcut" href="#superadmin-verifications" onClick={(event) => openAdminSection(event, "superadmin-verifications")}><i aria-hidden="true">✓</i><span><strong>{t.adminVerifications}</strong><small>{adminData.verifications.length} · {lang === "fr" ? "Demandes" : isArabic ? "طلبات" : "Requests"}</small></span><b aria-hidden="true">›</b></a>
                      <a className="superadmin-shortcut" href="#superadmin-reports" onClick={(event) => openAdminSection(event, "superadmin-reports")}><i aria-hidden="true">⚑</i><span><strong>{t.adminReports}</strong><small>{adminData.reports.length} · {lang === "fr" ? "Signalements" : isArabic ? "بلاغات" : "Reports"}</small></span><b aria-hidden="true">›</b></a>
                      <a className="superadmin-shortcut" href="#superadmin-users" onClick={(event) => openAdminSection(event, "superadmin-users")}><i aria-hidden="true">♙</i><span><strong>{t.adminUsers}</strong><small>{adminData.users.length} · {lang === "fr" ? "Comptes" : isArabic ? "حسابات" : "Accounts"}</small></span><b aria-hidden="true">›</b></a>
                    </div>
                  </div>
                  <div className="superadmin-shortcut-group">
                    <span>{lang === "fr" ? "GESTION DE LA MARKETPLACE" : isArabic ? "تسيير المنصة" : "MARKETPLACE MANAGEMENT"}</span>
                    <div className="superadmin-shortcut-grid">
                      <a className="superadmin-shortcut" href="#superadmin-properties" onClick={(event) => openAdminSection(event, "superadmin-properties")}><i aria-hidden="true">⌂</i><span><strong>{t.adminProperties}</strong><small>{adminData.properties.length} · {lang === "fr" ? "Annonces" : isArabic ? "إعلانات" : "Listings"}</small></span><b aria-hidden="true">›</b></a>
                      <a className="superadmin-shortcut" href="#superadmin-hotels" onClick={(event) => openAdminSection(event, "superadmin-hotels")}><i aria-hidden="true">▦</i><span><strong>{t.adminHotels}</strong><small>{adminData.hotels.length} · {lang === "fr" ? "Hébergements" : isArabic ? "فنادق" : "Hotels"}</small></span><b aria-hidden="true">›</b></a>
                      <a className="superadmin-shortcut" href="#superadmin-bookings" onClick={(event) => openAdminSection(event, "superadmin-bookings")}><i aria-hidden="true">▣</i><span><strong>{t.adminBookings}</strong><small>{adminData.bookings.length} · {lang === "fr" ? "Réservations" : isArabic ? "حجوزات" : "Bookings"}</small></span><b aria-hidden="true">›</b></a>
                    </div>
                  </div>
                </nav>
                <div className="superadmin-filters" role="search">
                  <label className="superadmin-search-label">
                    <span>{lang === "fr" ? "Rechercher dans l’administration" : isArabic ? "البحث في الإدارة" : "Search administration"}</span>
                    <input
                      type="search"
                      value={adminSearch}
                      onChange={(event) => setAdminSearch(event.target.value)}
                      placeholder={lang === "fr" ? "Nom, e-mail, ville, annonce…" : isArabic ? "الاسم، البريد، المدينة، الإعلان..." : "Name, email, city, listing…"}
                    />
                  </label>
                  <label className="superadmin-status-label">
                    <span>{lang === "fr" ? "Filtrer par statut" : isArabic ? "تصفية حسب الحالة" : "Filter by status"}</span>
                    <select value={adminStatusFilter} onChange={(event) => setAdminStatusFilter(event.target.value)}>
                      <option value="all">{lang === "fr" ? "Tous les statuts" : isArabic ? "كل الحالات" : "All statuses"}</option>
                      <option value="pending">{lang === "fr" ? "En attente" : isArabic ? "قيد الانتظار" : "Pending"}</option>
                      <option value="open">{lang === "fr" ? "Ouvert" : isArabic ? "مفتوح" : "Open"}</option>
                      <option value="reviewing">{lang === "fr" ? "En cours d’examen" : isArabic ? "قيد المراجعة" : "Reviewing"}</option>
                      <option value="resolved">{lang === "fr" ? "Résolu" : isArabic ? "تم الحل" : "Resolved"}</option>
                      <option value="dismissed">{lang === "fr" ? "Rejeté" : isArabic ? "مرفوض" : "Dismissed"}</option>
                      <option value="published">{lang === "fr" ? "Publié" : isArabic ? "منشور" : "Published"}</option>
                      <option value="hidden">{lang === "fr" ? "Masqué" : isArabic ? "مخفي" : "Hidden"}</option>
                      <option value="removed">{lang === "fr" ? "Supprimé" : isArabic ? "محذوف" : "Removed"}</option>
                      <option value="accepted">{lang === "fr" ? "Accepté" : isArabic ? "مقبول" : "Accepted"}</option>
                      <option value="rejected">{lang === "fr" ? "Refusé" : isArabic ? "مرفوض" : "Rejected"}</option>
                      <option value="verified">{lang === "fr" ? "Vérifié" : isArabic ? "موثق" : "Verified"}</option>
                      <option value="suspended">{lang === "fr" ? "Suspendu" : isArabic ? "موقوف" : "Suspended"}</option>
                      <option value="active">{lang === "fr" ? "Actif" : isArabic ? "نشط" : "Active"}</option>
                      <option value="completed">{lang === "fr" ? "Terminé" : isArabic ? "مكتمل" : "Completed"}</option>
                      <option value="cancelled">{lang === "fr" ? "Annulé" : isArabic ? "ملغى" : "Cancelled"}</option>
                    </select>
                  </label>
                  <label className="superadmin-date-label">
                    <span>{lang === "fr" ? "Du" : isArabic ? "من تاريخ" : "From date"}</span>
                    <input type="date" value={adminDateFrom} max={adminDateTo || undefined} onChange={(event) => setAdminDateFrom(event.target.value)} />
                  </label>
                  <label className="superadmin-date-label">
                    <span>{lang === "fr" ? "Au" : isArabic ? "إلى تاريخ" : "To date"}</span>
                    <input type="date" value={adminDateTo} min={adminDateFrom || undefined} onChange={(event) => setAdminDateTo(event.target.value)} />
                  </label>
                  {(adminSearch || adminStatusFilter !== "all" || adminDateFrom || adminDateTo) && (
                    <button className="secondary superadmin-filter-reset" type="button" onClick={() => { setAdminSearch(""); setAdminStatusFilter("all"); setAdminDateFrom(""); setAdminDateTo(""); }}>
                      {lang === "fr" ? "Effacer les filtres" : isArabic ? "مسح التصفية" : "Clear filters"}
                    </button>
                  )}
                </div>
                <div className="admin-trust-sections">
                <details id="superadmin-verifications" className="superadmin-admin-section">
                  <summary className="superadmin-admin-summary"><span>{t.adminVerifications} ({filteredAdminRecords.verifications.length}{(adminSearch || adminStatusFilter !== "all" || adminDateFrom || adminDateTo) ? ` / ${adminData.verifications.length}` : ""})</span><b aria-hidden="true">⌄</b></summary>
                  {filteredAdminRecords.verifications.length === 0 ? <p>{t.adminNoRecords}</p> : (
                    filteredAdminRecords.verifications.map((request) => (
                      <article className="admin-trust-item" key={request.id}>
                        <strong>{request.user_email || request.user_id}</strong>
                        <span>
                          {request.verification_type === "identity"
                            ? t.verificationIdentity
                            : request.verification_type === "host"
                              ? t.verificationHost
                              : t.verificationProperty}
                          {" · "}
                          {t[`verification${request.status[0].toUpperCase()}${request.status.slice(1)}`]}
                        </span>
                        {request.document_paths.map((path) => (
                          <button
                            type="button"
                            className="text-link"
                            key={path}
                            onClick={() => openPrivateDocument(path)}
                          >
                            {t.openDocument}
                          </button>
                        ))}
                        {request.status === "pending" && (
                          <div className="admin-inline-actions">
                            <button
                              className="primary"
                              disabled={adminBusy}
                              onClick={() => reviewVerification(request, "approved")}
                            >
                              {t.verificationApprove}
                            </button>
                            <button
                              className="secondary"
                              disabled={adminBusy}
                              onClick={() => reviewVerification(request, "rejected")}
                            >
                              {t.verificationReject}
                            </button>
                          </div>
                        )}
                      </article>
                    ))
                  )}
                </details>

                <details id="superadmin-reports" className="superadmin-admin-section">
                  <summary className="superadmin-admin-summary"><span>{t.adminReports} ({filteredAdminRecords.reports.length}{(adminSearch || adminStatusFilter !== "all" || adminDateFrom || adminDateTo) ? ` / ${adminData.reports.length}` : ""})</span><b aria-hidden="true">⌄</b></summary>
                  {filteredAdminRecords.reports.length === 0 ? <p>{t.adminNoRecords}</p> : (
                    filteredAdminRecords.reports.map((report) => (
                      <article className="admin-trust-item" key={report.id}>
                        <strong>{report.target_type}: {report.target_property_id || report.target_user_id}</strong>
                        <span>
                          {report.reporter_email}
                          {" · "}
                          {t.reportStatusLabels[report.status]}
                          {" · "}
                          {{
                            fraud: t.reasonFraud,
                            misleading: t.reasonMisleading,
                            safety: t.reasonSafety,
                            harassment: t.reasonHarassment,
                            other: t.reasonOther
                          }[report.reason] || report.reason}
                        </span>
                        <p>{report.description}</p>
                        {report.status === "open" && (
                          <div className="admin-inline-actions">
                            <button
                              className="secondary"
                              disabled={adminBusy}
                              onClick={() => updateReport(report, "reviewing")}
                            >
                              {t.reportReviewing}
                            </button>
                            <button
                              className="primary"
                              disabled={adminBusy}
                              onClick={() => updateReport(report, "resolved")}
                            >
                              {t.reportResolve}
                            </button>
                            <button
                              className="secondary"
                              disabled={adminBusy}
                              onClick={() => updateReport(report, "dismissed")}
                            >
                              {t.reportDismiss}
                            </button>
                          </div>
                        )}
                      </article>
                    ))
                  )}
                </details>

                <details id="superadmin-properties" className="superadmin-admin-section">
                  <summary className="superadmin-admin-summary"><span>{t.adminProperties} ({filteredAdminRecords.properties.length}{(adminSearch || adminStatusFilter !== "all" || adminDateFrom || adminDateTo) ? ` / ${adminData.properties.length}` : ""})</span><b aria-hidden="true">⌄</b></summary>
                  {filteredAdminRecords.properties.length === 0 ? <p>{t.adminNoRecords}</p> : (
                    filteredAdminRecords.properties.map((property) => (
                      <article className="admin-trust-item" key={property.property_id}>
                        <strong>{property.title}</strong>
                        <span>
                          {property.city}
                          {" · "}
                          {t.propertyModerationStatusLabels[property.moderation_status]}
                        </span>
                        <div className="admin-inline-actions">
                          {property.moderation_status !== "published" && (
                            <button
                              className="secondary"
                              disabled={adminBusy}
                              onClick={() => updatePropertyModeration(property, "published")}
                            >
                              {t.propertyPublish}
                            </button>
                          )}
                          {property.moderation_status === "published" && (
                            <button
                              className="secondary"
                              disabled={adminBusy}
                              onClick={() => updatePropertyModeration(property, "hidden")}
                            >
                              {t.propertyHide}
                            </button>
                          )}
                          {property.moderation_status !== "removed" && (
                            <button
                              className="secondary"
                              disabled={adminBusy}
                              onClick={() => updatePropertyModeration(property, "removed")}
                            >
                              {t.propertyRemove}
                            </button>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </details>

                <details id="superadmin-users" className="superadmin-admin-section">
                  <summary className="superadmin-admin-summary"><span>{t.adminUsers} ({filteredAdminRecords.users.length}{(adminSearch || adminStatusFilter !== "all" || adminDateFrom || adminDateTo) ? ` / ${adminData.users.length}` : ""})</span><b aria-hidden="true">⌄</b></summary>
                  {filteredAdminRecords.users.length === 0 ? <p>{t.adminNoRecords}</p> : (
                    filteredAdminRecords.users.map((account) => (
                      <article className="admin-trust-item" key={account.user_id}>
                        <strong>{account.full_name || account.email}</strong>
                        <span>{account.email} · {account.suspended_at ? t.adminSuspend : t.adminUnsuspend}</span>
                        <button
                          className="secondary"
                          type="button"
                          disabled={adminBusy || account.user_id === userId}
                          onClick={() => updateUserSuspension(account, !account.suspended_at)}
                        >
                          {account.suspended_at ? t.adminUnsuspend : t.adminSuspend}
                        </button>
                      </article>
                    ))
                  )}
                </details>

                <details id="superadmin-hotels" className="superadmin-admin-section">
                  <summary className="superadmin-admin-summary"><span>{t.adminHotels} ({filteredAdminRecords.hotels.length}{(adminSearch || adminStatusFilter !== "all" || adminDateFrom || adminDateTo) ? ` / ${adminData.hotels.length}` : ""})</span><b aria-hidden="true">⌄</b></summary>
                  {filteredAdminRecords.hotels.length === 0 ? <p>{t.adminNoRecords}</p> : (
                    filteredAdminRecords.hotels.map((hotel) => (
                      <article className="admin-trust-item" key={hotel.hotel_id}>
                        <strong>{hotel.name}</strong>
                        <span>{hotel.city}, {hotel.country} · {hotel.category} · {hotel.currency}</span>
                        <span>{hotel.verification_status} · {hotel.booking_mode}</span>
                        {hotel.verification_status === "pending" && (
                          <div className="admin-inline-actions">
                            <button className="primary" disabled={adminBusy} onClick={() => reviewHotel(hotel, "verified")}>
                              {t.verificationApprove}
                            </button>
                            <button className="secondary" disabled={adminBusy} onClick={() => reviewHotel(hotel, "rejected")}>
                              {t.verificationReject}
                            </button>
                          </div>
                        )}
                        {hotel.verification_status === "verified" && (
                          <button className="secondary" disabled={adminBusy} onClick={() => reviewHotel(hotel, "suspended")}>
                            {t.adminSuspend}
                          </button>
                        )}
                      </article>
                    ))
                  )}
                </details>

                <details id="superadmin-bookings" className="superadmin-admin-section">
                  <summary className="superadmin-admin-summary"><span>{t.adminBookings} ({filteredAdminRecords.bookings.length}{(adminSearch || adminStatusFilter !== "all" || adminDateFrom || adminDateTo) ? ` / ${adminData.bookings.length}` : ""})</span><b aria-hidden="true">⌄</b></summary>
                  {filteredAdminRecords.bookings.length === 0 ? <p>{t.adminNoRecords}</p> : (
                    filteredAdminRecords.bookings.map((booking) => (
                      <article className="admin-trust-item" key={booking.booking_id}>
                        <strong>{booking.property_title}</strong>
                        <span>
                          {t.bookingStatusLabels[booking.status]}
                          {" · "}
                          {booking.tenant_email}
                          {" · "}
                          {booking.owner_email}
                        </span>
                        <span>
                          {booking.check_in} – {booking.check_out} · {booking.total_price} {booking.currency}
                        </span>
                        {booking.last_status_note && (
                          <span>{t.statusHistoryReason}: {booking.last_status_note}</span>
                        )}
                        <div className="admin-inline-actions">
                          {booking.status === "pending" && (
                            <button
                              className="secondary"
                              disabled={adminBusy}
                              onClick={() => manageAdminBooking(booking, "reject")}
                            >
                              {t.adminRejectBooking}
                            </button>
                          )}
                          {booking.status === "accepted" && (
                            <>
                              <button
                                className="secondary"
                                disabled={adminBusy}
                                onClick={() => manageAdminBooking(booking, "cancel")}
                              >
                                {t.adminCancelBooking}
                              </button>
                              {booking.check_out <= getCurrentDateKey() && (
                                <button
                                  className="secondary"
                                  disabled={adminBusy}
                                  onClick={() => manageAdminBooking(booking, "complete")}
                                >
                                  {t.adminCompleteBooking}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </details>
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </section>
  );
}


function SupportCenter({ userId, t }) {
  const [category, setCategory] = useState("booking");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [tickets, setTickets] = useState([]);
  const [adminTickets, setAdminTickets] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadTickets = useCallback(async () => {
    if (!userId || !supabase) return;
    try {
      const { data, error: ownError } = await supabase.rpc("get_my_support_tickets");
      if (ownError) throw ownError;
      setTickets(data || []);
      const { data: adminFlag, error: adminError } = await supabase.rpc("is_platform_admin");
      if (adminError) throw adminError;
      setIsAdmin(Boolean(adminFlag));
      if (adminFlag) {
        const { data: adminData, error: listError } = await supabase.rpc("admin_list_support_tickets");
        if (listError) throw listError;
        setAdminTickets(adminData || []);
      } else {
        setAdminTickets([]);
      }
      setError("");
    } catch (loadError) {
      setError(t.supportLoadError + loadError.message);
    }
  }, [userId, t.supportLoadError]);

  useEffect(() => { loadTickets(); }, [loadTickets]);

  async function submitTicket(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: submitError } = await supabase.rpc("submit_support_ticket", {
        p_category: category, p_subject: subject, p_message: message
      });
      if (submitError) throw submitError;
      setSubject(""); setMessage("");
      setNotice(t.supportSent);
      await loadTickets();
    } catch (submitError) {
      setError(submitError.message);
    } finally { setBusy(false); }
  }

  async function replyToTicket(ticket, status = "answered") {
    const reply = String(drafts[ticket.id] || "").trim();
    if (!reply || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: replyError } = await supabase.rpc("admin_reply_support_ticket", {
        p_ticket_id: ticket.id, p_reply: reply, p_status: status
      });
      if (replyError) throw replyError;
      setDrafts((current) => ({ ...current, [ticket.id]: "" }));
      setNotice(t.supportReplySent);
      await loadTickets();
    } catch (replyError) {
      setError(replyError.message);
    } finally { setBusy(false); }
  }

  const statusLabel = (status) => status === "answered" ? t.supportStatusAnswered
    : status === "closed" ? t.supportStatusClosed : t.supportStatusOpen;
  const categoryLabel = (value) => ({
    booking: t.supportCategoryBooking, property: t.supportCategoryProperty,
    hotel: t.supportCategoryHotel, account: t.supportCategoryAccount,
    payment: t.supportCategoryPayment, safety: t.supportCategorySafety,
    other: t.supportCategoryOther
  }[value] || value);

  return (
    <section className="trust-card support-center-card" id="support-center">
      <header><h4>{t.supportCenterTitle}</h4><p>{t.supportTicketIntro}</p></header>
      <form className="support-ticket-form" onSubmit={submitTicket}>
        <label>{t.supportCategory}
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            {["booking","property","hotel","account","payment","safety","other"].map((value) =>
              <option key={value} value={value}>{categoryLabel(value)}</option>
            )}
          </select>
        </label>
        <label>{t.supportSubject}
          <input value={subject} onChange={(event) => setSubject(event.target.value)}
            minLength={4} maxLength={160} required />
        </label>
        <label>{t.supportMessage}
          <textarea value={message} onChange={(event) => setMessage(event.target.value)}
            minLength={10} maxLength={4000} rows={4} required />
        </label>
        <button className="primary" type="submit" disabled={busy}>{busy ? t.supportSending : t.supportSend}</button>
      </form>
      {error && <p className="availability-error" role="alert">{error}</p>}
      {notice && <p className="trust-inline-success" role="status">{notice}</p>}
      <div className="support-ticket-list">
        <h5>{t.supportHistory}</h5>
        {tickets.length === 0 ? <p>{t.supportNoTickets}</p> : tickets.map((ticket) =>
          <article className="support-ticket-item" key={ticket.id}>
            <div className="support-ticket-meta"><strong>{ticket.subject}</strong><span>{statusLabel(ticket.status)}</span></div>
            <small>{categoryLabel(ticket.category)} · {new Date(ticket.created_at).toLocaleString()}</small>
            <p>{ticket.message}</p>
            {ticket.admin_reply && <div className="support-ticket-reply"><strong>{t.supportReply}</strong><p>{ticket.admin_reply}</p></div>}
          </article>
        )}
      </div>
      {isAdmin && <div className="support-ticket-list support-admin-inbox">
        <h5>{t.supportAdminInbox} ({adminTickets.length})</h5>
        {adminTickets.map((ticket) => <article className="support-ticket-item" key={ticket.id}>
          <div className="support-ticket-meta"><strong>{ticket.subject}</strong><span>{statusLabel(ticket.status)}</span></div>
          <small>{ticket.user_email} · {categoryLabel(ticket.category)} · {new Date(ticket.created_at).toLocaleString()}</small>
          <p>{ticket.message}</p>
          {ticket.admin_reply && <p className="support-ticket-reply">{ticket.admin_reply}</p>}
          {ticket.status !== "closed" && <>
            <textarea rows={3} maxLength={4000} value={drafts[ticket.id] || ""}
              placeholder={t.supportReplyPlaceholder}
              onChange={(event) => setDrafts((current) => ({ ...current, [ticket.id]: event.target.value }))} />
            <div className="admin-inline-actions">
              <button className="primary" type="button" disabled={busy || !(drafts[ticket.id] || "").trim()}
                onClick={() => replyToTicket(ticket, "answered")}>{t.supportAdminReply}</button>
              <button className="secondary" type="button" disabled={busy || !(drafts[ticket.id] || "").trim()}
                onClick={() => replyToTicket(ticket, "closed")}>{t.supportStatusClosed}</button>
            </div>
          </>}
        </article>)}
      </div>}
    </section>
  );
}


function normalizeProfile(profileData) {
  const roles = Array.isArray(profileData?.roles)
    ? profileData.roles.filter((role) => profileRoles.includes(role))
    : [];

  return {
    ...emptyProfile,
    ...profileData,
    full_name: profileData?.full_name || "",
    phone: profileData?.phone || "",
    country: profileData?.country || "",
    city: profileData?.city || "",
    avatar_url: profileData?.avatar_url || "",
    about_me: profileData?.about_me || "",
    cover_url: profileData?.cover_url || "",
    occupation: profileData?.occupation || "",
    languages: Array.isArray(profileData?.languages) ? profileData.languages.join(", ") : (profileData?.languages || ""),
    roles
  };
}

function filterAndSortProperties(
  propertyList,
  searchTerm,
  listingPurpose,
  filters,
  favoriteIds,
  showFavorites
) {
  const normalizedSearch = searchTerm.trim().toLowerCase();
  const results = propertyList.filter((property) => {
    const matchesText = !normalizedSearch
      || (property.title || "").toLowerCase().includes(normalizedSearch)
      || (property.city || "").toLowerCase().includes(normalizedSearch);
    const matchesPurpose = listingPurpose === "All"
      || (listingPurpose === "rent"
        ? property.type === "Rent"
        : getPropertyPurposeValue(property) === listingPurpose);
    const matchesCountry = filters.country === "All"
      || (filters.country === "Unspecified"
        ? !property.country
        : String(property.country || "").trim().toLocaleLowerCase() === String(filters.country || "").trim().toLocaleLowerCase());
    const normalizedCity = filters.city.trim().toLowerCase();
    const matchesCity = !normalizedCity
      || (property.city || "").toLowerCase().includes(normalizedCity);
    const matchesPropertyType = filters.propertyType === "All"
      || (filters.propertyType === "Unspecified"
        ? !property.property_type
        : property.property_type === filters.propertyType);
    const matchesCurrency = filters.currency === "All"
      || property.currency === filters.currency;
    const price = Number(property.price);
    const area = Number(property.area);
    const bedrooms = Number(property.bedrooms);
    const bathrooms = Number(property.bathrooms);
    const matchesPrice = (
      (filters.minimumPrice === "" || price >= Number(filters.minimumPrice))
      && (filters.maximumPrice === "" || price <= Number(filters.maximumPrice))
    );
    const matchesArea = (
      (filters.minimumArea === "" || area >= Number(filters.minimumArea))
      && (filters.maximumArea === "" || area <= Number(filters.maximumArea))
    );
    const matchesBedrooms = filters.minimumBedrooms === ""
      || bedrooms >= Number(filters.minimumBedrooms);
    const matchesBathrooms = filters.minimumBathrooms === ""
      || bathrooms >= Number(filters.minimumBathrooms);
    const matchesFavorites = !showFavorites
      || favoriteIds.some((id) => String(id) === String(property.id));

    return matchesText
      && matchesPurpose
      && matchesCountry
      && matchesCity
      && matchesPropertyType
      && matchesCurrency
      && matchesPrice
      && matchesArea
      && matchesBedrooms
      && matchesBathrooms
      && matchesFavorites;
  });

  return results.sort((first, second) => {
    if (filters.sort === "priceAscending" || filters.sort === "priceDescending") {
      if (filters.currency === "All") {
        const currencyOrder = (first.currency || "").localeCompare(
          second.currency || ""
        );
        if (currencyOrder !== 0) return currencyOrder;
      }
      const typeOrder = String(first.type || "").localeCompare(
        String(second.type || "")
      );
      if (typeOrder !== 0) return typeOrder;
      const periodOrder = String(
        first.type === "Rent" ? getPropertyRentalPeriod(first) : ""
      ).localeCompare(
        String(second.type === "Rent" ? getPropertyRentalPeriod(second) : "")
      );
      if (periodOrder !== 0) return periodOrder;

      const difference = (Number(first.price) || 0) - (Number(second.price) || 0);
      return filters.sort === "priceAscending" ? difference : -difference;
    }

    const firstDate = Date.parse(first.created_at || "") || Number(first.id) || 0;
    const secondDate = Date.parse(second.created_at || "") || Number(second.id) || 0;
    return secondDate - firstDate;
  });
}

function PropertyCard({
  property,
  reviewSummary,
  favorite,
  availabilityInfo,
  onToggleFavorite,
  onSelect,
  formatPrice,
  lang,
  t
}) {
  const images = getPropertyImageUrls(property);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const image = images[activeImageIndex] || images[0];
  const countryName = property.country || "";
  const purposeName = getPropertyPurposeLabel(property, t);

  return (
    <article
      className="property-card property-card-clickable"
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      role="link"
      tabIndex={0}
      aria-label={`${t.view}: ${property.title}`}
    >
      <div className="property-image">
        {image ? (
          <img
            src={image}
            alt={property.title}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="property-image-placeholder" role="img" aria-label={t.noImage}>
            <span aria-hidden="true">⌂</span>
            <small>{t.noImage}</small>
          </div>
        )}
        <div className="property-badges">
          <span className="property-type">{purposeName}</span>
          {property.property_type && (
            <span className="property-category">
              {t.propertyTypeNames[property.property_type] || property.property_type}
            </span>
          )}
        </div>
        {images.length > 1 && (
          <>
            <button
              className="property-image-arrow property-image-prev"
              type="button"
              aria-label={t.photoPrevious}
              onClick={(event) => {
                event.stopPropagation();
                setActiveImageIndex((current) => (current - 1 + images.length) % images.length);
              }}
            >‹</button>
            <button
              className="property-image-arrow property-image-next"
              type="button"
              aria-label={t.photoNext}
              onClick={(event) => {
                event.stopPropagation();
                setActiveImageIndex((current) => (current + 1) % images.length);
              }}
            >›</button>
            <div className="property-image-dots" aria-label={`${activeImageIndex + 1} / ${images.length}`}>
              {images.slice(0, 5).map((_, index) => (
                <span key={index} className={index === activeImageIndex % 5 ? "active" : ""} />
              ))}
            </div>
          </>
        )}
        <button
          className={`heart-btn ${favorite ? "active" : ""}`}
          type="button"
          aria-label={favorite ? t.removeFavoriteLabel : t.addFavoriteLabel}
          aria-pressed={favorite}
          onClick={(event) => {
            event.stopPropagation();
            onToggleFavorite();
          }}
        >
          {favorite ? "♥" : "♡"}
        </button>
      </div>

      <div className="property-info">
        <p className="city">
          <span aria-hidden="true">⌖</span>{" "}
          {[property.city, countryName].filter(Boolean).join(", ")}
        </p>
        <h3>{property.title}</h3>
        {(property.is_verified || reviewSummary) && (
          <div className="property-card-trust">
            {property.is_verified && (
              <span className="trust-status approved">{t.propertyVerified}</span>
            )}
            {reviewSummary && (
              <span className="property-card-rating">
                ★ {reviewSummary.average_rating}
                <small>({reviewSummary.review_count} {t.reviewCount})</small>
              </span>
            )}
          </div>
        )}
        <AvailabilitySummary availability={availabilityInfo} lang={lang} t={t} />
        <div className="property-features">
          <span>▱ {property.area} m²</span>
          <span>⌂ {property.bedrooms} {t.beds}</span>
          <span>♧ {property.bathrooms} {t.baths}</span>
        </div>
        <div className="property-footer">
          <strong>{formatPropertyPrice(property, formatPrice, t)}</strong>
          <button className="view-btn" type="button" onClick={(event) => { event.stopPropagation(); onSelect(); }}>
            {t.view} <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </article>
  );
}

function getPropertyImageUrls(property) {
  const candidates = [
    property?.image,
    ...(Array.isArray(property?.images) ? property.images : [])
  ];

  return [...new Set(candidates
    .filter((image) => typeof image === "string")
    .map((image) => image.trim())
    .filter((image) => {
      if (!image) return false;
      try {
        const parsedUrl = new URL(image, window.location.origin);
        return ["http:", "https:"].includes(parsedUrl.protocol);
      } catch {
        return false;
      }
    }))];
}

async function attachPublicMapCoordinates(supabase, properties = []) {
  const rows = Array.isArray(properties) ? properties : [];
  const ids = rows.map((item) => Number(item.id)).filter((id) => Number.isSafeInteger(id) && id > 0);
  if (!supabase || ids.length === 0) return rows.map((item) => ({ ...item, latitude: null, longitude: null }));
  const { data, error } = await supabase.rpc("get_public_property_map_points", { p_property_ids: ids });
  if (error) throw error;
  const points = new Map((data || []).map((point) => [String(point.property_id), point]));
  return rows.map((item) => {
    const point = points.get(String(item.id));
    return { ...item, latitude: point?.latitude ?? null, longitude: point?.longitude ?? null };
  });
}

function getVerifiedCoordinates(property) {
  if (
    property.latitude === null
    || property.latitude === undefined
    || property.longitude === null
    || property.longitude === undefined
    || String(property.latitude).trim() === ""
    || String(property.longitude).trim() === ""
  ) {
    return null;
  }

  const latitude = Number(property.latitude);
  const longitude = Number(property.longitude);
  if (
    !Number.isFinite(latitude)
    || !Number.isFinite(longitude)
    || latitude < -90
    || latitude > 90
    || longitude < -180
    || longitude > 180
  ) {
    return null;
  }
  return { latitude, longitude };
}

function PropertyDetailPage({
  property,
  loading,
  error,
  notFound,
  similarProperties,
  similarLoading,
  similarError,
  propertyReviewSummaries = {},
  availability,
  occupancyPeriods,
  availabilityLoading,
  availabilityError,
  onRetryAvailability,
  user,
  favorite,
  favorites,
  userId,
  contactError,
  contactPreview,
  onContinueContact,
  onCloseContactPreview,
  shareMessage,
  conversationOpening,
  lang,
  t,
  formatPrice,
  onBack,
  onRetry,
  onToggleFavorite,
  onContact,
  onViewHostProfile,
  onShare,
  onCopyLink,
  onSelectSimilar,
  onRequireLogin,
  onRequestBooking,
  onVerifyIdentity,
  onSubmitReport
}) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [propertyReviews, setPropertyReviews] = useState([]);
  const [reviewSummary, setReviewSummary] = useState(null);
  const [ownerVerified, setOwnerVerified] = useState(false);
  const [propertyReviewsLoading, setPropertyReviewsLoading] = useState(true);
  const [propertyReviewsError, setPropertyReviewsError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState("property");
  const [reportReason, setReportReason] = useState("other");
  const [reportDescription, setReportDescription] = useState("");
  const [reportSending, setReportSending] = useState(false);
  const [reportMessage, setReportMessage] = useState("");
  const [reportError, setReportError] = useState("");
  const images = property ? getPropertyImageUrls(property) : [];
  const activeImageIndexSafe = images.length
    ? activeImageIndex % images.length
    : 0;
  const coordinates = property ? getVerifiedCoordinates(property) : null;

  useEffect(() => {
    if (!property?.id || !supabase) {
      console.debug("PropertyDetailPage: Skipping review load - property.id:", property?.id, "supabase:", Boolean(supabase));
      return undefined;
    }

    let active = true;
    async function loadPropertyReviews() {
      try {
        console.debug("PropertyDetailPage: Starting review load for property", property.id);
        const [reviewsResult, summaryResult, ownerVerificationResult] = await Promise.all([
          supabase.rpc("get_property_reviews", {
            p_property_id: String(property.id),
            p_limit: 20
          }),
          supabase
            .from("property_review_summaries")
            .select("average_rating, review_count")
            .eq("property_id", String(property.id))
            .maybeSingle(),
          property.owner_id
            ? supabase
              .from("verified_profile_ids")
              .select("id")
              .eq("id", property.owner_id)
              .maybeSingle()
            : Promise.resolve({ data: null, error: null })
        ]);
        console.debug("PropertyDetailPage: Review results loaded");
        if (reviewsResult.error) {
          console.error("PropertyDetailPage: Reviews RPC error", reviewsResult.error);
          throw reviewsResult.error;
        }
        if (summaryResult.error) {
          console.error("PropertyDetailPage: Summary query error", summaryResult.error);
          throw summaryResult.error;
        }
        if (ownerVerificationResult.error) {
          console.error("PropertyDetailPage: Verification query error", ownerVerificationResult.error);
          throw ownerVerificationResult.error;
        }
        if (!active) return;
        console.debug("PropertyDetailPage: Setting review state");
        setPropertyReviews(reviewsResult.data || []);
        setReviewSummary(summaryResult.data || null);
        setOwnerVerified(Boolean(ownerVerificationResult.data));
        setPropertyReviewsError("");
        console.debug("PropertyDetailPage: Review load complete");      } catch (error) {
        console.error("PropertyDetailPage: Review load error:", error);
        if (active) {
          setPropertyReviews([]);
          setReviewSummary(null);
          setPropertyReviewsError(t.trustDataError + (error?.message ?? String(error)));
        }
      } finally {
        if (active) setPropertyReviewsLoading(false);
      }
    }
    loadPropertyReviews();
    return () => {
      active = false;
    };
  }, [property?.id, property?.owner_id, t.trustDataError]);

  useEffect(() => {
    if (!fullscreen) return undefined;
    function handleGalleryKeys(event) {
      if (event.key === "Escape") setFullscreen(false);
      if (event.key === "ArrowLeft") {
        setActiveImageIndex((current) => (current + images.length - 1) % images.length);
      }
      if (event.key === "ArrowRight") {
        setActiveImageIndex((current) => (current + 1) % images.length);
      }
    }

    window.addEventListener("keydown", handleGalleryKeys);
    return () => window.removeEventListener("keydown", handleGalleryKeys);
  }, [fullscreen, images.length]);

  function showPreviousImage() {
    setActiveImageIndex((current) => (current + images.length - 1) % images.length);
  }

  function showNextImage() {
    setActiveImageIndex((current) => (current + 1) % images.length);
  }

  async function submitReport(event) {
    event.preventDefault();
    setReportSending(true);
    setReportError("");
    setReportMessage("");
    try {
      const submitted = await onSubmitReport({
        targetType: reportTarget,
        propertyId: reportTarget === "property" ? String(property.id) : null,
        targetUserId: reportTarget === "account" ? property.owner_id : null,
        reason: reportReason,
        description: reportDescription
      });
      if (!submitted) return;
      setReportMessage(t.reportSuccess);
      setReportDescription("");
      setReportOpen(false);
    } catch (error) {
      setReportError(t.reportError + error.message);
    } finally {
      setReportSending(false);
    }
  }

  const mapUrl = coordinates
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${coordinates.longitude - 0.01}%2C${coordinates.latitude - 0.01}%2C${coordinates.longitude + 0.01}%2C${coordinates.latitude + 0.01}&layer=mapnik&marker=${coordinates.latitude}%2C${coordinates.longitude}`
    : null;
  const countryName = property?.country || "";
  const purposeName = property ? getPropertyPurposeLabel(property, t) : "";
  const rentalPeriod = property?.type === "Rent"
    ? getPropertyRentalPeriod(property)
    : null;
  const hasShortTermRentalDetails = ["daily", "weekly"].includes(rentalPeriod)
    && Boolean(
      property?.availability_start
      || property?.availability_end
      || property?.check_in_time
      || property?.check_out_time
    );
  const propertyTypeName = property?.property_type
    ? t.propertyTypeNames[property.property_type] || property.property_type
    : t.unspecified;

  return (
    <section className="property-detail-page">
      <div className="detail-container">
        <div className="detail-back-row">
          <button className="detail-back-button" type="button" onClick={onBack}>
            <span aria-hidden="true">←</span> {t.backToListings}
          </button>
        </div>

        {loading ? (
          <div className="detail-state-card" role="status">
            <span className="detail-loader" aria-hidden="true" />
            <p>{t.detailLoading}</p>
          </div>
        ) : error ? (
          <div className="detail-state-card" role="alert">
            <span className="detail-state-icon" aria-hidden="true">!</span>
            <h1>{t.propertyPage}</h1>
            <p>{error}</p>
            <button className="secondary" type="button" onClick={onRetry}>
              {t.tryAgain}
            </button>
          </div>
        ) : notFound || !property ? (
          <div className="detail-state-card" role="status">
            <span className="detail-state-icon" aria-hidden="true">⌂</span>
            <h1>{t.detailNotFound}</h1>
            <button className="primary" type="button" onClick={onBack}>
              {t.backToListings}
            </button>
          </div>
        ) : (
          <>
            <header className="property-detail-heading">
              <div className="detail-heading-copy">
                <div className="detail-badges">
                  <span className="detail-purpose-badge">{purposeName}</span>
                  <span className="detail-category-badge">{propertyTypeName}</span>
                  {property.is_verified && (
                    <span className="detail-verified-badge">{t.propertyVerified}</span>
                  )}
                  {ownerVerified && (
                    <span className="detail-verified-badge">{t.profileVerified}</span>
                  )}
                </div>
                <h1>{property.title}</h1>
                <p className="detail-location">
                  <span aria-hidden="true">⌖</span>
                  {[property.city, countryName].filter(Boolean).join(", ") || t.unspecified}
                </p>
                <AvailabilitySummary availability={availability} lang={lang} t={t} />
              </div>
              <div className="detail-heading-actions">
                <button
                  className={`detail-icon-action ${favorite ? "active" : ""}`}
                  type="button"
                  aria-label={favorite ? t.removeFavoriteLabel : t.addFavoriteLabel}
                  aria-pressed={favorite}
                  onClick={onToggleFavorite}
                >
                  {favorite ? "♥" : "♡"}
                </button>
                <button className="detail-share-action" type="button" onClick={onShare}>
                  <span aria-hidden="true">↗</span>{t.shareProperty}
                </button>
              </div>
            </header>

            <div className="property-detail-layout">
              <div className="detail-primary-column">
                <section className="detail-gallery" aria-label={t.gallery}>
                  <div className="detail-gallery-main">
                    {images.length > 0 ? (
                      <>
                        <img
                          src={images[activeImageIndexSafe]}
                          alt={`${property.title} — ${activeImageIndexSafe + 1}`}
                        />
                        <button
                          className="gallery-fullscreen-button"
                          type="button"
                          aria-label={t.openFullscreen}
                          onClick={() => setFullscreen(true)}
                        >
                          ⛶
                        </button>
                        {images.length > 1 && (
                          <div className="gallery-controls">
                            <button type="button" aria-label={t.previousPhoto} onClick={showPreviousImage}>
                              ‹
                            </button>
                            <span>{activeImageIndexSafe + 1} / {images.length}</span>
                            <button type="button" aria-label={t.nextPhoto} onClick={showNextImage}>
                              ›
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="detail-gallery-empty" role="img" aria-label={t.noImage}>
                        <span aria-hidden="true">⌂</span>
                        <p>{t.noImage}</p>
                      </div>
                    )}
                  </div>
                  {images.length > 1 && (
                    <div className="detail-thumbnails" aria-label={t.gallery}>
                      {images.map((image, index) => (
                        <button
                          className={`detail-thumbnail ${index === activeImageIndexSafe ? "active" : ""}`}
                          type="button"
                          key={image}
                          aria-label={`${t.gallery} ${index + 1}`}
                          aria-pressed={index === activeImageIndexSafe}
                          onClick={() => setActiveImageIndex(index)}
                        >
                          <img src={image} alt="" loading="lazy" />
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <section className="detail-information-card">
                  <h2>{t.overview}</h2>
                  <p className="detail-description">
                    {property.description?.trim() || t.noDescription}
                  </p>
                  <div className="detail-specifications">
                    <div>
                      <span>{t.listingPurpose}</span>
                      <strong>{purposeName || t.unspecified}</strong>
                    </div>
                    {rentalPeriod && (
                      <div>
                        <span>{t.rentalPeriod}</span>
                        <strong>{t.rentalPeriods[rentalPeriod]}</strong>
                      </div>
                    )}
                    <div>
                      <span>{t.propertyType}</span>
                      <strong>{propertyTypeName}</strong>
                    </div>
                    <div>
                      <span>{t.area}</span>
                      <strong>{property.area ? `${property.area} m²` : t.unspecified}</strong>
                    </div>
                    <div>
                      <span>{t.bedrooms}</span>
                      <strong>{property.bedrooms ?? t.unspecified}</strong>
                    </div>
                    <div>
                      <span>{t.bathrooms}</span>
                      <strong>{property.bathrooms ?? t.unspecified}</strong>
                    </div>
                    <div>
                      <span>{t.country}</span>
                      <strong>{countryName || t.unspecified}</strong>
                    </div>
                  </div>
                  {Array.isArray(property.amenities) && property.amenities.length > 0 && (
                    <div className="listing-amenities">
                      <h3>{t.amenitiesAndServices}</h3>
                      <div className="listing-amenities-grid">
                        {property.amenities.map((amenity) => (
                          <span className="listing-amenity-chip" key={amenity}>{amenityLabel(amenity, lang)}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                <section className="detail-reviews-card" aria-labelledby="property-reviews-title">
                  <div className="detail-section-heading">
                    <div>
                      <p className="eyebrow">{t.trustCenter}</p>
                      <h2 id="property-reviews-title">{t.propertyReviews}</h2>
                    </div>
                    {reviewSummary && (
                      <p className="review-summary">
                        <strong aria-label={`${reviewSummary.average_rating} / 5`}>
                          ★ {reviewSummary.average_rating}
                        </strong>
                        <span>{reviewSummary.review_count} · {t.ratingSummary}</span>
                      </p>
                    )}
                  </div>
                  {propertyReviewsLoading ? (
                    <p role="status">{t.loading}</p>
                  ) : propertyReviewsError ? (
                    <p className="availability-error" role="alert">{propertyReviewsError}</p>
                  ) : propertyReviews.length ? (
                    <div className="property-review-list">
                      {propertyReviews.map((review) => (
                        <article key={review.id} className="property-review">
                          <span aria-label={`${review.rating} / 5`}>
                            {"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}
                          </span>
                          <p>{review.comment}</p>
                          <time dateTime={review.created_at}>
                            {formatListingDate(review.created_at.slice(0, 10), lang)}
                          </time>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>{t.noReviews}</p>
                  )}
                </section>

                {property.type === "Rent" && (
                  <section className="detail-availability-card">
                    <AvailabilitySummary availability={availability} lang={lang} t={t} />
                    {availabilityLoading ? (
                      <p className="availability-state" role="status">{t.loadingAvailability}</p>
                    ) : availabilityError ? (
                      <div className="availability-load-error">
                        <p className="availability-error" role="alert">
                          {t.availabilityLoadError}{availabilityError}
                        </p>
                        <button className="secondary" type="button" onClick={onRetryAvailability}>
                          {t.tryAgain}
                        </button>
                      </div>
                    ) : (
                      <AvailabilityCalendar
                        periods={occupancyPeriods.filter(
                          (period) => String(period.property_id) === String(property.id)
                        )}
                        temporarilyUnavailable={availability?.status === "unconfirmed"}
                        lang={lang}
                        t={t}
                      />
                    )}
                  </section>
                )}

                {hasShortTermRentalDetails && (
                  <section className="detail-stay-card">
                    <h2>{t.availability}</h2>
                    <dl>
                      {property.availability_start && (
                        <div>
                          <dt>{t.availableFrom}</dt>
                          <dd>{formatListingDate(property.availability_start, lang)}</dd>
                        </div>
                      )}
                      {property.availability_end && (
                        <div>
                          <dt>{t.availableUntil}</dt>
                          <dd>{formatListingDate(property.availability_end, lang)}</dd>
                        </div>
                      )}
                      {property.check_in_time && (
                        <div>
                          <dt>{t.checkIn}</dt>
                          <dd>{String(property.check_in_time).slice(0, 5)}</dd>
                        </div>
                      )}
                      {property.check_out_time && (
                        <div>
                          <dt>{t.checkOut}</dt>
                          <dd>{String(property.check_out_time).slice(0, 5)}</dd>
                        </div>
                      )}
                    </dl>
                  </section>
                )}

                <section className="detail-map-card">
                  <div className="detail-section-heading">
                    <div>
                      <p className="eyebrow">{t.propertyPage}</p>
                      <h2>{t.map}</h2>
                    </div>
                    <p className="detail-map-location">
                      {[property.city, countryName].filter(Boolean).join(", ") || t.unspecified}
                    </p>
                  </div>
                  {mapUrl ? (
                    <>
                      <p className="detail-map-verified">{t.mapVerified}</p>
                      <iframe
                        title={`${t.map}: ${property.city || property.title}`}
                        src={mapUrl}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    </>
                  ) : (
                    <p className="detail-map-unavailable">{t.mapUnavailable}</p>
                  )}
                </section>
              </div>

              <aside className="detail-sidebar">
                <div className="detail-contact-card">
                  <p>{t.price}</p>
                  <strong className="detail-price">
                    {formatPropertyPrice(property, formatPrice, t)}
                  </strong>
                  <div className="detail-sidebar-specs">
                    <span>{property.area ? `${property.area} m²` : t.unspecified}</span>
                    <span>{property.bedrooms ?? t.unspecified} {t.beds}</span>
                    <span>{property.bathrooms ?? t.unspecified} {t.baths}</span>
                  </div>
                  <button
                    className="primary detail-contact-button"
                    type="button"
                    disabled={
                      conversationOpening
                      || !property.owner_id
                      || property.owner_id === userId
                    }
                    onClick={() => onContact(property)}
                  >
                    {conversationOpening ? t.contactingOwner : t.contactOwner}
                  </button>
                  {contactPreview?.property?.id === property.id && (
                    <div className="contact-preview-card" role="status">
                      <div className="contact-preview-property">
                        {getPropertyImageUrls(property)[0] ? (
                          <img src={getPropertyImageUrls(property)[0]} alt={property.title || t.unknownProperty} />
                        ) : (
                          <div className="contact-preview-image-fallback">⌂</div>
                        )}
                        <div>
                          <strong>{property.title || t.unknownProperty}</strong>
                          <span>{[property.city, property.country].filter(Boolean).join(", ")}</span>
                          <b>{formatPropertyPrice(property, formatPrice, t)}</b>
                        </div>
                      </div>
                      <div className="contact-preview-host">
                        {contactPreview.ownerProfile?.avatar_url ? (
                          <img
                            className="contact-preview-host-avatar"
                            src={contactPreview.ownerProfile.avatar_url}
                            alt=""
                            loading="lazy"
                          />
                        ) : (
                          <span className="contact-preview-host-avatar-fallback" aria-hidden="true">
                            {(contactPreview.ownerProfile?.full_name || (t.hostLabel)).trim().charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div>
                          <strong>{contactPreview.ownerProfile?.full_name || (t.hostLabel)}</strong>
                          <span>{t.hostMessageAvailable}</span>
                        </div>
                      </div>
                      <div className="contact-preview-actions">
                        <button className="primary" type="button" onClick={onContinueContact}>
                          {t.openConversation}
                        </button>
                        <button className="secondary" type="button" onClick={onCloseContactPreview}>
                          {t.close}
                        </button>
                      </div>
                    </div>
                  )}
                  {property.owner_id && (
                    <button
                      className="secondary detail-contact-button"
                      type="button"
                      onClick={() => onViewHostProfile?.(property.owner_id)}
                    >
                      {t.viewHostProfile}
                    </button>
                  )}
                  {!property.owner_id && (
                    <p className="detail-contact-note">{t.ownerUnavailable}</p>
                  )}
                  {property.owner_id && property.owner_id === userId && (
                    <p className="detail-contact-note">{t.ownProperty}</p>
                  )}
                  {contactError && <p className="detail-contact-error" role="alert">{contactError}</p>}
                  <div className="detail-secondary-actions">
                    <button className="secondary" type="button" onClick={onCopyLink}>
                      {t.copyLink}
                    </button>
                    <button className="secondary" type="button" onClick={onToggleFavorite}>
                      {favorite ? t.removeFavoriteLabel : t.addFavoriteLabel}
                    </button>
                  </div>
                  {shareMessage && <p className="detail-share-status" role="status">{shareMessage}</p>}
                  {user && property.owner_id !== userId && (
                    <button
                      className="text-link detail-report-toggle"
                      type="button"
                      aria-expanded={reportOpen}
                      onClick={() => setReportOpen((current) => !current)}
                    >
                      {t.reportProperty} / {t.reportAccount}
                    </button>
                  )}
                </div>
                {reportOpen && (
                  <form className="detail-report-form" onSubmit={submitReport}>
                    <label>
                      {t.reportTarget}
                      <select
                        value={reportTarget}
                        onChange={(event) => setReportTarget(event.target.value)}
                      >
                        <option value="property">{t.reportTargetProperty}</option>
                        <option value="account" disabled={!property.owner_id}>
                          {t.reportTargetAccount}
                        </option>
                      </select>
                    </label>
                    <label>
                      {t.reportReason}
                      <select
                        value={reportReason}
                        onChange={(event) => setReportReason(event.target.value)}
                      >
                        <option value="fraud">{t.reasonFraud}</option>
                        <option value="misleading">{t.reasonMisleading}</option>
                        <option value="safety">{t.reasonSafety}</option>
                        <option value="harassment">{t.reasonHarassment}</option>
                        <option value="other">{t.reasonOther}</option>
                      </select>
                    </label>
                    <label>
                      {t.reportDescription}
                      <textarea
                        value={reportDescription}
                        onChange={(event) => setReportDescription(event.target.value)}
                        minLength={10}
                        maxLength={2000}
                        required
                        placeholder={t.reportPlaceholder}
                      />
                    </label>
                    {reportError && <p className="availability-error" role="alert">{reportError}</p>}
                    <button className="secondary" type="submit" disabled={reportSending}>
                      {t.reportSubmit}
                    </button>
                  </form>
                )}
                {reportMessage && <p className="trust-inline-success" role="status">{reportMessage}</p>}
                {property.type === "Rent"
                  && property.owner_id
                  && property.owner_id !== userId && (
                  <RentalBookingForm
                    property={property}
                    periods={occupancyPeriods.filter(
                      (period) => String(period.property_id) === String(property.id)
                    )}
                    availability={availability}
                    availabilityLoading={availabilityLoading}
                    availabilityError={availabilityError}
                    onRetryAvailability={onRetryAvailability}
                    user={user}
                    lang={lang}
                    t={t}
                    onRequireLogin={onRequireLogin}
                    onRequestBooking={onRequestBooking}
                    onVerifyIdentity={onVerifyIdentity}
                  />
                )}
              </aside>
            </div>

            <section className="detail-similar-section">
              <div className="detail-section-heading">
                <div>
                  <p className="eyebrow">{t.explore}</p>
                  <h2>{t.similarProperties}</h2>
                </div>
              </div>
              {similarLoading ? (
                <p className="detail-similar-empty" role="status">{t.loading}</p>
              ) : similarError ? (
                <p className="detail-similar-empty" role="alert">
                  {t.propertiesLoadError}{similarError}
                </p>
              ) : similarProperties.length > 0 ? (
                <div className="property-grid">
                  {similarProperties.map((similarProperty) => (
                    <PropertyCard
                      key={similarProperty.id}
                      property={similarProperty}
                      reviewSummary={propertyReviewSummaries[String(similarProperty.id)]}
                      favorite={favorites.includes(String(similarProperty.id))}
                      availabilityInfo={getAvailabilityInfo(
                        similarProperty,
                        occupancyPeriods,
                        availabilityLoading,
                        availabilityError
                      )}
                      onToggleFavorite={() => onToggleFavorite(similarProperty)}
                      onSelect={() => onSelectSimilar(similarProperty)}
                      formatPrice={formatPrice}
                      lang={lang}
                      t={t}
                    />
                  ))}
                </div>
              ) : (
                <p className="detail-similar-empty">{t.noSimilarProperties}</p>
              )}
            </section>
          </>
        )}
      </div>

      {fullscreen && images.length > 0 && (
        <div
          className="gallery-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={t.gallery}
          onClick={() => setFullscreen(false)}
        >
          <div className="gallery-lightbox-content" onClick={(event) => event.stopPropagation()}>
            <button
              className="gallery-lightbox-close"
              type="button"
              aria-label={t.closeGallery}
              onClick={() => setFullscreen(false)}
            >
              ×
            </button>
            {images.length > 1 && (
              <button
                className="gallery-lightbox-arrow previous"
                type="button"
                aria-label={t.previousPhoto}
                onClick={showPreviousImage}
              >
                ‹
              </button>
            )}
            <img src={images[activeImageIndexSafe]} alt={`${property?.title || ""} — ${activeImageIndexSafe + 1}`} />
            {images.length > 1 && (
              <button
                className="gallery-lightbox-arrow next"
                type="button"
                aria-label={t.nextPhoto}
                onClick={showNextImage}
              >
                ›
              </button>
            )}
            <p>{activeImageIndexSafe + 1} / {images.length}</p>
          </div>
        </div>
      )}
    </section>
  );
}

function getPublicProfileIdFromPath() {
  const match = window.location.pathname.match(/^\/profile\/([^/]*)\/?$/);
  if (!match) return null;
  try { return decodeURIComponent(match[1]); } catch { return match[1]; }
}

function getPropertyIdFromPath() {
  const match = window.location.pathname.match(/^\/properties\/([^/]*)\/?$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function App() {
  const [lang, setLang] = useState(() => {
    const storedLanguage = localStorage.getItem("locahome_language")
      || localStorage.getItem("myhabitra_language")
      || "fr";
    return ["fr", "en", "ar", "de", "es", "it"].includes(storedLanguage) ? storedLanguage : "fr";
  });
  // Keep newly added interface copy visible in every locale while translations
  // are completed: missing keys fall back to French instead of rendering blank.
  const t = lang === "fr"
    ? translations.fr
    : { ...translations.fr, ...(translations[lang] || {}) };
  const isArabic = lang === "ar";
  const authRedirectParams = new URLSearchParams(
    `${window.location.search.slice(1)}&${window.location.hash.slice(1)}`
  );
  const hasPasswordRecoveryError = (
    authRedirectParams.has("error") || authRedirectParams.has("error_code")
  );
  // Supabase can return a recovery link as either an implicit-flow hash
  // (type=recovery) or a PKCE query parameter (code=...). Open the password
  // form immediately instead of waiting for the auth event to arrive.
  const hasPasswordRecoveryLink = (
    authRedirectParams.get("flow") === "password-recovery" ||
    authRedirectParams.get("type") === "recovery"
  );

  const [user, setUser] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    const menu = document.getElementById("mobile-primary-navigation");
    const trigger = document.querySelector(".mobile-nav-toggle");
    document.body.style.overflow = "hidden";

    // Move keyboard focus into the opened drawer and return it to the trigger
    // when the drawer closes, without scrolling the page unexpectedly.
    const firstAction = menu?.querySelector(
      'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled])'
    );
    firstAction?.focus({ preventScroll: true });

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
      trigger?.focus({ preventScroll: true });
    };
  }, [mobileNavOpen]);
  const [appView, setAppView] = useState(() => {
    const requestedView = window.location.hash.slice(1);
    return ["legal-terms", "legal-privacy", "legal-cancellation"].includes(requestedView)
      ? requestedView
      : "home";
  });
  // Always close the mobile drawer after switching to a different app view.
  // This prevents the backdrop from dimming the destination page after navigation.
  useEffect(() => {
    setMobileNavOpen(false);
  }, [appView]);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState(() =>
    hasPasswordRecoveryError
      ? "reset-request"
      : hasPasswordRecoveryLink
        ? "update-password"
        : "login"
  );
  const [showAuth, setShowAuth] = useState(
    hasPasswordRecoveryError || hasPasswordRecoveryLink
  );
  const [authEmail, setAuthEmail] = useState("");
  const [authPhone, setAuthPhone] = useState("+212");
  const [authPhoneOtp, setAuthPhoneOtp] = useState("");
  const [authPhoneMode, setAuthPhoneMode] = useState(false);
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [authPassword, setAuthPassword] = useState("");
  const [authPasswordConfirm, setAuthPasswordConfirm] = useState("");
  const [authMessage, setAuthMessage] = useState(() =>
    hasPasswordRecoveryError ? t.passwordRecoveryExpired : ""
  );
  const [authLoading, setAuthLoading] = useState(false);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState("");
  const avatarPreviewRef = useRef(null);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState("");
  const coverPreviewRef = useRef(null);
  const [conversationProfiles, setConversationProfiles] = useState({});
  const [conversationProfilesError, setConversationProfilesError] = useState("");
  const [profile, setProfile] = useState(null);
  const [profileDraft, setProfileDraft] = useState(emptyProfile);
  const [privateProfileDraft, setPrivateProfileDraft] = useState({ birth_year: "", age: "", national_id_number: "", bank_account_holder: "", bank_name: "", bank_country: "", bank_rib: "", bank_iban: "", bank_swift: "" });
  const [showBankAccountNumbers, setShowBankAccountNumbers] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [publicProfileEnabled, setPublicProfileEnabled] = useState(true);
  const [privacySaving, setPrivacySaving] = useState(false);
  const [notificationPreferences, setNotificationPreferences] = useState({ in_app_messages: true, in_app_bookings: true });
  const [notificationPreferencesLoading, setNotificationPreferencesLoading] = useState(false);
  const [notificationPreferenceSaving, setNotificationPreferenceSaving] = useState("");
  const [notificationPreferencesMessage, setNotificationPreferencesMessage] = useState("");
  const [emailEditorOpen, setEmailEditorOpen] = useState(false);
  const [emailDraft, setEmailDraft] = useState("");
  const [emailChanging, setEmailChanging] = useState(false);
  const [accountDeletionOpen, setAccountDeletionOpen] = useState(false);
  const [accountDeletionPhrase, setAccountDeletionPhrase] = useState("");
  const [accountDeletionLoading, setAccountDeletionLoading] = useState(false);
  const [accountDeletionMessage, setAccountDeletionMessage] = useState("");
  const [dataExportLoading, setDataExportLoading] = useState(false);
  const [dataExportMessage, setDataExportMessage] = useState("");

  const calculatedProfileAge = privateProfileDraft.birth_year
    ? new Date().getFullYear() - Number(privateProfileDraft.birth_year)
    : "";

  const [conversations, setConversations] = useState([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [selectedConversationId, setSelectedConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [messageSending, setMessageSending] = useState(false);
  const [conversationOpening, setConversationOpening] = useState(false);
  const [messageError, setMessageError] = useState("");
  const [contactError, setContactError] = useState("");
  const [contactPreview, setContactPreview] = useState(null);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [realtimeFallback, setRealtimeFallback] = useState(false);
  const [conversationRefreshTick, setConversationRefreshTick] = useState(0);
  const [messageRefreshTick, setMessageRefreshTick] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [notificationsOwnerId, setNotificationsOwnerId] = useState(null);
  const [notificationUnreadCount, setNotificationUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsUpdating, setNotificationsUpdating] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const [notificationPanelOpen, setNotificationPanelOpen] = useState(false);
  const [notificationRefreshTick, setNotificationRefreshTick] = useState(0);
  const [globalSignOutLoading, setGlobalSignOutLoading] = useState(false);
  const [tenantBookings, setTenantBookings] = useState([]);
  const [ownerBookings, setOwnerBookings] = useState([]);
  const [bookingStatusHistory, setBookingStatusHistory] = useState({});
  const [reviewedBookingIds, setReviewedBookingIds] = useState([]);
  const [trustDataError, setTrustDataError] = useState("");
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState("");
  const [bookingRefreshTick, setBookingRefreshTick] = useState(0);
  const [reservationStatusFilter, setReservationStatusFilter] = useState("all");
  const [reservationSearch, setReservationSearch] = useState("");
  const [bookingActionLoadingId, setBookingActionLoadingId] = useState(null);
  const [bookingActionErrors, setBookingActionErrors] = useState({});
  const [focusedBookingId, setFocusedBookingId] = useState(null);
  const [focusedHotelId, setFocusedHotelId] = useState(null);
  const messageHistoryRef = useRef(null);
  const assistantHistoryRef = useRef(null);
  const latestMessageIdRef = useRef(null);
  const activeConversationIdRef = useRef(null);
  const notificationMenuRef = useRef(null);

  const [properties, setProperties] = useState([]);
  const [liveProperties, setLiveProperties] = useState([]);
  const [propertyReviewSummaries, setPropertyReviewSummaries] = useState({});
  const [propertyReviewSummaryError, setPropertyReviewSummaryError] = useState("");
  const [reviewRefreshTick, setReviewRefreshTick] = useState(0);
  const [searchResults, setSearchResults] = useState([]);
  const [searchResultCount, setSearchResultCount] = useState(0);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [occupancyPeriods, setOccupancyPeriods] = useState([]);
  const [acceptedBookingDates, setAcceptedBookingDates] = useState([]);
  const [occupancyLoading, setOccupancyLoading] = useState(false);
  const [occupancyError, setOccupancyError] = useState("");
  const [occupancyRefreshTick, setOccupancyRefreshTick] = useState(0);
  const [occupancyLoadedKey, setOccupancyLoadedKey] = useState("");
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("locahome_favorites")
          ?? localStorage.getItem("myhabitra_favorites")
          ?? "[]"
      );
      return Array.isArray(saved)
        ? [...new Set(saved.filter((id) => id !== null && id !== undefined && String(id).trim() !== "").map(String))]
        : [];
    } catch {
      return [];
    }
  });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [advancedFilters, setAdvancedFilters] = useState(defaultSearchFilters);
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [searchMapOpen, setSearchMapOpen] = useState(false);
  const [tenantStayMapOpen, setTenantStayMapOpen] = useState(false);
  const [mapSearchBounds, setMapSearchBounds] = useState(null);
  const [showFavorites, setShowFavorites] = useState(false);
  const [propertyRouteId, setPropertyRouteId] = useState(getPropertyIdFromPath);
  const [publicProfileId, setPublicProfileId] = useState(getPublicProfileIdFromPath);
  const [myProfileRoute, setMyProfileRoute] = useState(() => window.location.pathname === "/my-profile");
  const [detailProperty, setDetailProperty] = useState(null);
  const [detailLoading, setDetailLoading] = useState(() => {
    const propertyId = getPropertyIdFromPath();
    return propertyId !== null && propertyId !== "";
  });
  const [detailError, setDetailError] = useState("");
  const [detailNotFound, setDetailNotFound] = useState(false);
  const [detailRefreshTick, setDetailRefreshTick] = useState(0);
  const [shareStatus, setShareStatus] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showListingPreview, setShowListingPreview] = useState(false);
  const [editingPropertyId, setEditingPropertyId] = useState(null);
  const [propertyPhotos, setPropertyPhotos] = useState([]);
  const [propertyPhotoUrlDraft, setPropertyPhotoUrlDraft] = useState("");
  const [propertyFormError, setPropertyFormError] = useState("");
  const [propertySaving, setPropertySaving] = useState(false);
  const [deletingPropertyId, setDeletingPropertyId] = useState(null);
  const [propertyDeleteError, setPropertyDeleteError] = useState("");
  const [propertyDeleteNotice, setPropertyDeleteNotice] = useState("");
  const propertyPhotoPreviewUrlsRef = useRef(new Set());
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [heroSearchSubmitted, setHeroSearchSubmitted] = useState(false);
  const [heroLocation, setHeroLocation] = useState("");
  const [heroCheckIn, setHeroCheckIn] = useState("");
  const [heroCheckOut, setHeroCheckOut] = useState("");
  const [heroGuests, setHeroGuests] = useState("2");
  const [heroChildren, setHeroChildren] = useState("0");
  const [heroPurpose, setHeroPurpose] = useState("All");
  const [heroPropertyType, setHeroPropertyType] = useState("All");
  const [heroBudget, setHeroBudget] = useState("");
  const [heroCurrency, setHeroCurrency] = useState("MAD");
  const [assistantMessages, setAssistantMessages] = useState([]);
  const [assistantDraft, setAssistantDraft] = useState("");
  const [assistantTask, setAssistantTask] = useState(null);
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantBudget, setAssistantBudget] = useState("");
  const [assistantBudgetCurrency, setAssistantBudgetCurrency] = useState("MAD");
  const [assistantBudgetCity, setAssistantBudgetCity] = useState("");
  const [assistantCity, setAssistantCity] = useState("");
  const [assistantEstimate, setAssistantEstimate] = useState({
    city: "",
    purpose: "Rent",
    rentalPeriod: "monthly",
    propertyType: "All",
    area: "",
    currency: "USD"
  });
  const [comparisonSelection, setComparisonSelection] = useState([]);

  const [form, setForm] = useState(emptyPropertyForm);
  const [mapLocation, setMapLocation] = useState({ latitude: null, longitude: null });
  const userId = user?.id;

  useEffect(() => () => {
    if (avatarPreviewRef.current) URL.revokeObjectURL(avatarPreviewRef.current);
    propertyPhotoPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const occupancyPropertyIds = [...new Map(
    [...liveProperties, ...properties, ...(detailProperty ? [detailProperty] : [])]
      .filter((property) => property?.id !== null && property?.id !== undefined)
      .map((property) => [String(property.id), property.id])
  ).values()];
  const occupancyPropertyIdsKey = occupancyPropertyIds
    .map((propertyId) => String(propertyId))
    .join("|");
  const availabilityLoadingForCurrentProperties = Boolean(supabase)
    && occupancyPropertyIdsKey !== ""
    && (occupancyLoading || occupancyLoadedKey !== occupancyPropertyIdsKey);

  useEffect(() => {
    if (!authReady || window.location.hash !== "#trust-center") return;
    if (!user) {
      setAuthMode("login");
      setShowAuth(true);
      return;
    }
    setMyProfileRoute(false);
    setAppView("manage-trust");
    window.setTimeout(() => {
      const section = document.getElementById("trust-center");
      if (section) {
        section.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        document.getElementById("dashboard")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 220);
  }, [authReady, user]);

  useEffect(() => {
    localStorage.setItem("locahome_language", lang);
    localStorage.removeItem("myhabitra_language");
    document.documentElement.lang = ({ fr: "fr-FR", en: "en", ar: "ar-MA", de: "de-DE", es: "es-ES", it: "it-IT" })[lang] || "fr-FR";
    document.documentElement.dir = isArabic ? "rtl" : "ltr";
  }, [lang, isArabic]);

  useEffect(() => {
    const isPropertyPage = propertyRouteId !== null;
    const isProfilePage = publicProfileId !== null;
    const pageTitles = {
      fr: { hotels:"Hôtels et riads | LocaHome", explore:"Explorer les locations | LocaHome", "manage-hotels":"Gérer votre hôtel | LocaHome", "legal-terms":"Conditions d’utilisation | LocaHome", "legal-privacy":"Confidentialité | LocaHome", "legal-cancellation":"Politique d’annulation | LocaHome", profile:"Profil public | LocaHome", home:"LocaHome — Trouvez votre séjour, partout" },
      en: { hotels:"Hotels & Riads | LocaHome", explore:"Explore rentals | LocaHome", "manage-hotels":"Manage your hotel | LocaHome", "legal-terms":"Terms of use | LocaHome", "legal-privacy":"Privacy | LocaHome", "legal-cancellation":"Cancellation policy | LocaHome", profile:"Public profile | LocaHome", home:"LocaHome — Find your place, anywhere" },
      ar: { hotels:"الفنادق والرياض | LocaHome", explore:"استكشف أماكن الإقامة | LocaHome", "manage-hotels":"إدارة الفندق | LocaHome", "legal-terms":"شروط الاستخدام | LocaHome", "legal-privacy":"الخصوصية | LocaHome", "legal-cancellation":"سياسة الإلغاء | LocaHome", profile:"الملف العام | LocaHome", home:"LocaHome — اعثر على إقامتك في كل مكان" },
      de: { hotels:"Hotels & Riads | LocaHome", explore:"Unterkünfte entdecken | LocaHome", "manage-hotels":"Hotel verwalten | LocaHome", "legal-terms":"Nutzungsbedingungen | LocaHome", "legal-privacy":"Datenschutz | LocaHome", "legal-cancellation":"Stornierungsbedingungen | LocaHome", profile:"Öffentliches Profil | LocaHome", home:"LocaHome — Finden Sie Ihre Unterkunft" },
      es: { hotels:"Hoteles y riads | LocaHome", explore:"Explorar alquileres | LocaHome", "manage-hotels":"Gestionar hotel | LocaHome", "legal-terms":"Condiciones de uso | LocaHome", "legal-privacy":"Privacidad | LocaHome", "legal-cancellation":"Política de cancelación | LocaHome", profile:"Perfil público | LocaHome", home:"LocaHome — Encuentra tu alojamiento" },
      it: { hotels:"Hotel e riad | LocaHome", explore:"Esplora gli alloggi | LocaHome", "manage-hotels":"Gestisci hotel | LocaHome", "legal-terms":"Condizioni d’uso | LocaHome", "legal-privacy":"Privacy | LocaHome", "legal-cancellation":"Politica di cancellazione | LocaHome", profile:"Profilo pubblico | LocaHome", home:"LocaHome — Trova il tuo alloggio" }
    };
    const viewTitles = pageTitles[lang] || pageTitles.fr;
    const pageTitle = isPropertyPage && detailProperty?.title
      ? `${detailProperty.title} | LocaHome`
      : isProfilePage
        ? (viewTitles.profile)
        : (viewTitles[appView] || viewTitles.home);
    const propertyDescription = detailProperty?.description?.replace(/\s+/g, " ").trim().slice(0, 300);
    const description = isPropertyPage && propertyDescription ? propertyDescription : t.heroDesc;
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    const propertyImage = isPropertyPage && detailProperty ? getPropertyImageUrls(detailProperty)[0] : "";
    const imageUrl = propertyImage
      ? new URL(propertyImage, window.location.origin).toString()
      : `${window.location.origin}/brand/locahome-dark.svg`;
    const locale = ({ fr:"fr_FR", en:"en_US", ar:"ar_MA", de:"de_DE", es:"es_ES", it:"it_IT" })[lang] || "fr_FR";

    document.title = pageTitle;
    const setMeta = (selector, attribute, value) => {
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement("meta");
        document.head.appendChild(element);
      }
      element.setAttribute(attribute, value);
    };
    setMeta('meta[name="description"]', "name", "description");
    document.head.querySelector('meta[name="description"]')?.setAttribute("content", description);
    setMeta('meta[property="og:title"]', "property", "og:title");
    document.head.querySelector('meta[property="og:title"]')?.setAttribute("content", pageTitle);
    setMeta('meta[property="og:description"]', "property", "og:description");
    document.head.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
    setMeta('meta[property="og:url"]', "property", "og:url");
    document.head.querySelector('meta[property="og:url"]')?.setAttribute("content", canonicalUrl);
    setMeta('meta[property="og:type"]', "property", "og:type");
    document.head.querySelector('meta[property="og:type"]')?.setAttribute("content", isPropertyPage ? "product" : "website");
    setMeta('meta[property="og:locale"]', "property", "og:locale");
    document.head.querySelector('meta[property="og:locale"]')?.setAttribute("content", locale);
    setMeta('meta[name="twitter:title"]', "name", "twitter:title");
    document.head.querySelector('meta[name="twitter:title"]')?.setAttribute("content", pageTitle);
    setMeta('meta[name="twitter:description"]', "name", "twitter:description");
    document.head.querySelector('meta[name="twitter:description"]')?.setAttribute("content", description);
    setMeta('meta[name="twitter:image"]', "name", "twitter:image");
    document.head.querySelector('meta[name="twitter:image"]')?.setAttribute("content", imageUrl);
    setMeta('meta[property="og:image"]', "property", "og:image");
    document.head.querySelector('meta[property="og:image"]')?.setAttribute("content", imageUrl);

    const canonical = document.head.querySelector('link[rel="canonical"]') || document.createElement("link");
    canonical.rel = "canonical";
    canonical.href = canonicalUrl;
    if (!canonical.isConnected) document.head.appendChild(canonical);
  }, [propertyRouteId, publicProfileId, detailProperty, t.heroDesc, lang, appView]);

  useEffect(() => {
    function syncPropertyRoute() {
      const propertyId = getPropertyIdFromPath();
      setPublicProfileId(getPublicProfileIdFromPath());
      setMyProfileRoute(window.location.pathname === "/my-profile");
      setPropertyRouteId(propertyId);
      setDetailProperty(null);
      setDetailLoading(propertyId !== null && propertyId !== "");
      setDetailError("");
      setDetailNotFound(false);
      setContactError("");
      setShareStatus("");
      const requestedView = window.location.hash.slice(1);
      setAppView(["legal-terms", "legal-privacy", "legal-cancellation"].includes(requestedView)
        ? requestedView
        : "home");
    }

    window.addEventListener("popstate", syncPropertyRoute);
    return () => window.removeEventListener("popstate", syncPropertyRoute);
  }, []);

  useEffect(() => {
    if (
      propertyRouteId === null
      || propertyRouteId === ""
      || !supabase
    ) {
      console.debug("PropertyDetailPage loader: Skipping - propertyRouteId:", propertyRouteId, "supabase:", Boolean(supabase));
      return undefined;
    }

    let active = true;
    async function loadPropertyDetail() {
      try {
        console.debug("Loading property detail for ID:", propertyRouteId);
        const { data, error } = await supabase
          .from("properties")
          .select(PROPERTY_SELECT_FIELDS)
          .eq("id", propertyRouteId)
          .maybeSingle();

        console.debug("Property detail loaded, data:", data?.id, "error:", error?.message);
        if (error) throw error;
        if (!active) return;
        if (!data) {
          console.debug("Property not found for ID:", propertyRouteId);
          setDetailProperty(null);
          setDetailNotFound(true);
          setDetailError("");
          return;
        }

        console.debug("Setting detail property:", data.id);
        const [mappedDetail] = await attachPublicMapCoordinates(supabase, [data]);
        if (!active) return;
        setDetailProperty(mappedDetail);
        setDetailNotFound(false);
        setDetailError("");
      } catch (error) {
        console.error("Property detail load error:", error);
        if (active) {
          setDetailProperty(null);
          setDetailNotFound(false);
          setDetailError(t.detailLoadError + (error?.message ?? String(error)));
        }
      } finally {
        if (active) setDetailLoading(false);
      }
    }

    loadPropertyDetail();
    return () => {
      active = false;
    };
  }, [
    propertyRouteId,
    detailRefreshTick,
    t.detailLoadError
  ]);

  useEffect(() => {
    if (!notificationPanelOpen) return undefined;

    function closeOnOutsideClick(event) {
      if (!notificationMenuRef.current?.contains(event.target)) {
        setNotificationPanelOpen(false);
      }
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") setNotificationPanelOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [notificationPanelOpen]);

  // Authentication session
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let mounted = true;
    let authEventReceived = false;

    // Subscribe before reading the persisted session so an auth event cannot
    // be overwritten by a slower, stale getSession() response.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      authEventReceived = true;
      if (!mounted) return;
      setUser(session?.user ?? null);
      setAuthReady(true);
      if (event === "PASSWORD_RECOVERY") {
        setAuthMode("update-password");
        setAuthMessage("");
        setShowAuth(true);
      }
    });

    supabase.auth.getSession()
      .then(({ data: sessionData, error }) => {
        if (!mounted) return;
        if (error) {
          console.error("Auth session error:", error.message);
          if (!authEventReceived) setUser(null);
          setAuthReady(true);
          return;
        }
        if (!authEventReceived) {
          setUser(sessionData.session?.user ?? null);
        }
        setAuthReady(true);
      })
      .catch((err) => {
        if (!mounted) return;
        console.error("Auth session failed:", err.message ?? String(err));
        if (!authEventReceived) setUser(null);
        setAuthReady(true);
      });

    return () => {
      mounted = false;
      data?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId || !supabase) {
      setProfile(null);
      setProfileDraft(emptyProfile);
      setPrivateProfileDraft({ birth_year: "", age: "", national_id_number: "", bank_account_holder: "", bank_name: "", bank_country: "", bank_rib: "", bank_iban: "", bank_swift: "" });
      setProfileLoading(false);
      setProfileEditing(false);
      setProfileMessage("");
      return;
    }

    let active = true;
    setProfileLoading(true);
    setProfileMessage("");

    async function loadProfile() {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, full_name, phone, country, city, avatar_url, cover_url, about_me, occupation, languages, roles, verified_at, identity_verified_at")
          .eq("id", userId)
          .maybeSingle();

        if (error) throw error;
        if (!active) return;

        const loadedProfile = normalizeProfile(data);
        setProfile(data ? loadedProfile : null);
        setProfileDraft(loadedProfile);
        // Private identity details are optional and must never block the main profile.
        const { data: privateData, error: privateError } = await supabase
          .from("profile_private_details")
          .select("age, birth_year, national_id_number, bank_account_holder, bank_name, bank_country, bank_rib, bank_iban, bank_swift")
          .eq("user_id", userId)
          .maybeSingle();
        if (active) {
          if (privateError) {
            console.warn("Private profile details could not be loaded:", privateError.message);
            setPrivateProfileDraft({ birth_year: "", age: "", national_id_number: "", bank_account_holder: "", bank_name: "", bank_country: "", bank_rib: "", bank_iban: "", bank_swift: "" });
          } else {
            const birthYear = privateData?.birth_year == null
              ? (privateData?.age == null ? "" : String(new Date().getFullYear() - Number(privateData.age)))
              : String(privateData.birth_year);
            setPrivateProfileDraft({
              birth_year: birthYear,
              age: birthYear ? String(new Date().getFullYear() - Number(birthYear)) : "",
              national_id_number: privateData?.national_id_number || "",
              bank_account_holder: privateData?.bank_account_holder || "",
              bank_name: privateData?.bank_name || "",
              bank_country: privateData?.bank_country || "",
              bank_rib: privateData?.bank_rib || "",
              bank_iban: privateData?.bank_iban || "",
              bank_swift: privateData?.bank_swift || ""
            });
          }
        }
      } catch (error) {
        if (active) setProfileMessage(t.profileLoadError + error.message);
      } finally {
        if (active) setProfileLoading(false);
      }
    }

    loadProfile();
    return () => {
      active = false;
    };
  }, [userId, t.profileLoadError]);

  useEffect(() => {
    let active = true;
    async function loadNotificationPreferences() {
      if (!userId || !supabase) return;
      setNotificationPreferencesLoading(true);
      const { data, error } = await supabase
        .from("user_notification_preferences")
        .select("in_app_messages,in_app_bookings")
        .eq("user_id", userId)
        .maybeSingle();
      if (!active) return;
      if (error) {
        setNotificationPreferencesMessage(
          isArabic ? "تعذر تحميل إعدادات الإشعارات." : lang === "fr" ? "Impossible de charger les préférences." : "Could not load notification preferences."
        );
      } else if (data) {
        setNotificationPreferences({
          in_app_messages: data.in_app_messages !== false,
          in_app_bookings: data.in_app_bookings !== false
        });
      }
      setNotificationPreferencesLoading(false);
    }
    loadNotificationPreferences();
    return () => { active = false; };
  }, [userId, supabase, isArabic, lang]);

  useEffect(() => {
    let active = true;
    async function loadPrivacySetting() {
      if (!userId || !profile?.roles?.includes("owner")) return;
      const { data, error } = await supabase
        .from("host_settings")
        .select("public_profile")
        .eq("user_id", userId)
        .maybeSingle();
      if (!active) return;
      if (error) {
        console.warn("Profile privacy setting could not be loaded:", error.message);
        return;
      }
      setPublicProfileEnabled(data?.public_profile !== false);
    }
    loadPrivacySetting();
    return () => { active = false; };
  }, [userId, profile?.roles]);


  useEffect(() => {
    if (profileEditing) {
      document.getElementById("profile-editor")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  }, [profileEditing]);

  // Load properties
  useEffect(() => {
    async function load() {
      if (!supabase) {
        console.debug("Properties loader: supabase not available");
        setLoading(false);
        return;
      }

      try {
        console.debug("Loading properties from Supabase");
        const { data, error } = await supabase
          .from("properties")
          .select(PROPERTY_SELECT_FIELDS)
          .order("created_at", { ascending: false });

        console.debug("Properties loaded, count:", data?.length, "error:", error?.message);
        if (error) throw error;

        const initialProperties = await attachPublicMapCoordinates(supabase, data || []);
        const activeProperties = initialProperties.filter((property) => !property.owner_archived_at);
        console.debug("Setting live properties, count:", activeProperties.length);
        setLiveProperties(activeProperties);
        setProperties(initialProperties);
        const initialResults = filterAndSortProperties(
          activeProperties,
          "",
          "All",
          defaultSearchFilters,
          [],
          false
        );
        setSearchResults(initialResults);
        setSearchResultCount(initialResults.length);
      } catch (error) {
        console.error("Supabase error:", error.message);
        setMessage(error.message);
        setProperties([]);
        setLiveProperties([]);
        setSearchResults([]);
        setSearchResultCount(0);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  useEffect(() => {
    if (!supabase || occupancyPropertyIdsKey === "") {
      setOccupancyPeriods([]);
      setAcceptedBookingDates([]);
      setOccupancyLoading(false);
      setOccupancyError("");
      setOccupancyLoadedKey(occupancyPropertyIdsKey);
      return undefined;
    }

    let active = true;
    setOccupancyLoading(true);
    setOccupancyError("");

    async function loadOccupancyPeriods() {
      try {
        const propertyIds = occupancyPropertyIdsKey.split("|");
        console.debug("Loading occupancy for properties:", propertyIds.slice(0, 3), `... (total: ${propertyIds.length})`);
        const [occupancyResult, acceptedBookingsResult] = await Promise.all([
          supabase
            .from("property_occupancy_periods")
            .select(userId
              ? "id, property_id, start_date, end_date"
              : "property_id, start_date, end_date")
            .in("property_id", propertyIds),
          supabase
            .from("accepted_booking_dates")
            .select("property_id, start_date, end_date")
            .in("property_id", propertyIds)
        ]);

        console.debug("Occupancy results - occupancy:", occupancyResult.data?.length, "accepted:", acceptedBookingsResult.data?.length);
        if (occupancyResult.error) {
          console.error("Occupancy query error:", occupancyResult.error);
          throw occupancyResult.error;
        }
        if (acceptedBookingsResult.error) {
          console.error("Accepted bookings query error:", acceptedBookingsResult.error);
          throw acceptedBookingsResult.error;
        }
        if (active) {
          setOccupancyPeriods(occupancyResult.data || []);
          setAcceptedBookingDates(acceptedBookingsResult.data || []);
          setOccupancyLoadedKey(occupancyPropertyIdsKey);
        }
      } catch (error) {
        if (active) {
          setOccupancyPeriods([]);
          setAcceptedBookingDates([]);
          setOccupancyError(error.message);
          setOccupancyLoadedKey(occupancyPropertyIdsKey);
        }
      } finally {
        if (active) setOccupancyLoading(false);
      }
    }

    loadOccupancyPeriods();
    return () => {
      active = false;
    };
  }, [occupancyPropertyIdsKey, occupancyRefreshTick, userId]);

  useEffect(() => {
    if (loading) return undefined;

    const invalidPriceRange = advancedFilters.minimumPrice !== ""
      && advancedFilters.maximumPrice !== ""
      && Number(advancedFilters.minimumPrice) > Number(advancedFilters.maximumPrice);
    const invalidAreaRange = advancedFilters.minimumArea !== ""
      && advancedFilters.maximumArea !== ""
      && Number(advancedFilters.minimumArea) > Number(advancedFilters.maximumArea);

    if (invalidPriceRange || invalidAreaRange) {
      setSearchResults([]);
      setSearchResultCount(0);
      setSearchLoading(false);
      setSearchError(t.invalidRange);
      return undefined;
    }

    const hasSearchCriteria = Boolean(
      search.trim()
      || filter !== "All"
      || advancedFilters.country !== "All"
      || advancedFilters.city.trim()
      || advancedFilters.propertyType !== "All"
      || advancedFilters.currency !== "All"
      || advancedFilters.minimumPrice !== ""
      || advancedFilters.maximumPrice !== ""
      || advancedFilters.minimumArea !== ""
      || advancedFilters.maximumArea !== ""
      || advancedFilters.minimumBedrooms !== ""
      || advancedFilters.minimumBathrooms !== ""
      || advancedFilters.sort !== "newest"
      || showFavorites
    );

    if (!hasSearchCriteria) {
      const results = filterAndSortProperties(
        properties,
        "",
        "All",
        defaultSearchFilters,
        favorites,
        false
      );
      setSearchResults(results);
      setSearchResultCount(results.length);
      setSearchLoading(false);
      setSearchError("");
      return undefined;
    }

    if (!supabase) {
      const results = filterAndSortProperties(
        properties,
        search,
        filter,
        advancedFilters,
        favorites,
        showFavorites
      );
      setSearchResults(results);
      setSearchResultCount(results.length);
      setSearchLoading(false);
      setSearchError("");
      return undefined;
    }

    let active = true;
    const timeout = window.setTimeout(async () => {
      setSearchLoading(true);
      setSearchError("");

      try {
        if (showFavorites && favorites.length === 0) {
          setSearchResults([]);
          setSearchResultCount(0);
          return;
        }

        let query = supabase
          .from("properties")
          .select(
            "id, title, city, country, location_verified, property_type, type, rental_period, availability_status, availability_start, availability_end, check_in_time, check_out_time, price, area, bedrooms, bathrooms, max_guests, currency, image, description, owner_id, created_at",
            { count: "exact" }
          )
          .is("owner_archived_at", null);

        const searchTerm = search.trim();
        if (searchTerm) {
          const escapedSearchTerm = searchTerm
            .replace(/\\/g, "\\\\")
            .replace(/"/g, "\\\"");
          query = query.or(
            `title.ilike."%${escapedSearchTerm}%",city.ilike."%${escapedSearchTerm}%"`
          );
        }
        if (filter === "rent") {
          query = query.eq("type", "Rent");
        } else if (rentalPeriodValues.includes(filter)) {
          query = query
            .eq("type", "Rent")
            .eq("rental_period", filter);
        }
        if (advancedFilters.country === "Unspecified") {
          query = query.is("country", null);
        } else if (advancedFilters.country !== "All") {
          query = query.ilike("country", advancedFilters.country.trim());
        }
        if (advancedFilters.city.trim()) {
          query = query.ilike("city", `%${advancedFilters.city.trim()}%`);
        }
        if (advancedFilters.propertyType === "Unspecified") {
          query = query.is("property_type", null);
        } else if (advancedFilters.propertyType !== "All") {
          query = query.eq("property_type", advancedFilters.propertyType);
        }
        if (advancedFilters.currency !== "All") {
          query = query.eq("currency", advancedFilters.currency);
        }
        if (advancedFilters.minimumPrice !== "") {
          query = query.gte("price", Number(advancedFilters.minimumPrice));
        }
        if (advancedFilters.maximumPrice !== "") {
          query = query.lte("price", Number(advancedFilters.maximumPrice));
        }
        if (advancedFilters.minimumArea !== "") {
          query = query.gte("area", Number(advancedFilters.minimumArea));
        }
        if (advancedFilters.maximumArea !== "") {
          query = query.lte("area", Number(advancedFilters.maximumArea));
        }
        if (advancedFilters.minimumBedrooms !== "") {
          query = query.gte("bedrooms", Number(advancedFilters.minimumBedrooms));
        }
        if (advancedFilters.minimumBathrooms !== "") {
          query = query.gte("bathrooms", Number(advancedFilters.minimumBathrooms));
        }
        if (showFavorites) query = query.in("id", favorites);

        if (advancedFilters.sort === "newest") {
          query = query
            .order("created_at", { ascending: false, nullsFirst: false })
            .order("id", { ascending: false });
        } else {
          if (advancedFilters.currency === "All") {
            query = query.order("currency", { ascending: true });
          }
          query = query
            .order("type", { ascending: true })
            .order("rental_period", { ascending: true, nullsFirst: true })
            .order("price", {
              ascending: advancedFilters.sort === "priceAscending"
            })
            .order("created_at", { ascending: false, nullsFirst: false });
        }

        const { data, count, error } = await query;
        if (error) throw error;
        if (!active) return;
        const mappedResults = await attachPublicMapCoordinates(supabase, data || []);
        if (!active) return;

        setSearchResults(mappedResults);
        setSearchResultCount(count ?? data?.length ?? 0);
      } catch (error) {
        if (!active) return;
        setSearchResults([]);
        setSearchResultCount(0);
        setSearchError(t.searchError + error.message);
      } finally {
        if (active) setSearchLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [
    loading,
    properties,
    search,
    filter,
    advancedFilters,
    favorites,
    showFavorites,
    t.invalidRange,
    t.searchError
  ]);

  // Keep guest favorites separate from each signed-in account, and migrate legacy
  // device favorites into the current account only once.
  useEffect(() => {
    let active = true;

    if (!user?.id || !supabase) {
      let guestIds = [];
      try {
        const saved = JSON.parse(
          localStorage.getItem("locahome_favorites")
            ?? localStorage.getItem("myhabitra_favorites")
            ?? "[]"
        );
        if (Array.isArray(saved)) guestIds = [...new Set(saved.map(String))];
      } catch {
        guestIds = [];
      }
      setFavorites((current) => (
        current.length === guestIds.length
        && current.every((id, index) => id === guestIds[index])
          ? current
          : guestIds
      ));
      return () => { active = false; };
    }

    async function syncAccountFavorites() {
      const accountStorageKey = `locahome_favorites_user_${user.id}`;
      try {
        const readIds = (key) => {
          try {
            const parsed = JSON.parse(localStorage.getItem(key) || "[]");
            return Array.isArray(parsed)
              ? [...new Set(parsed.filter((id) => id !== null && id !== undefined && String(id).trim() !== "").map(String))]
              : [];
          } catch {
            return [];
          }
        };

        const accountIds = readIds(accountStorageKey);
        const guestIds = readIds("locahome_favorites").concat(readIds("myhabitra_favorites"));
        const localIds = [...new Set([...accountIds, ...guestIds])];
        const propertyIds = localIds.filter((id) => /^\d+$/.test(id)).map(Number);
        const hotelIds = localIds.filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id));

        const [savedResult, propertiesResult, hotelsResult] = await Promise.all([
          supabase.from("user_favorites").select("entity_type, entity_id").eq("user_id", user.id),
          propertyIds.length
            ? supabase.from("properties").select("id").in("id", propertyIds)
            : Promise.resolve({ data: [], error: null }),
          hotelIds.length
            ? supabase.from("hotels").select("id").in("id", hotelIds)
            : Promise.resolve({ data: [], error: null })
        ]);

        if (savedResult.error) throw savedResult.error;
        if (propertiesResult.error) throw propertiesResult.error;
        if (hotelsResult.error) throw hotelsResult.error;
        if (!active) return;

        const existing = savedResult.data || [];
        const existingKeys = new Set(existing.map((item) => `${item.entity_type}:${item.entity_id}`));
        const validLocalRows = [
          ...(propertiesResult.data || []).map((item) => ({
            user_id: user.id,
            entity_type: "property",
            entity_id: String(item.id)
          })),
          ...(hotelsResult.data || []).map((item) => ({
            user_id: user.id,
            entity_type: "hotel",
            entity_id: String(item.id)
          }))
        ];
        const rowsToInsert = validLocalRows.filter(
          (item) => !existingKeys.has(`${item.entity_type}:${item.entity_id}`)
        );

        if (rowsToInsert.length) {
          const { error: insertError } = await supabase.from("user_favorites").insert(rowsToInsert);
          if (insertError && insertError.code !== "23505") throw insertError;
        }

        const mergedIds = [...new Set([
          ...existing.map((item) => String(item.entity_id)),
          ...validLocalRows.map((item) => item.entity_id)
        ])];

        if (!active) return;
        localStorage.setItem(accountStorageKey, JSON.stringify(mergedIds));
        localStorage.removeItem("locahome_favorites");
        localStorage.removeItem("myhabitra_favorites");
        setFavorites(mergedIds);
      } catch (error) {
        console.warn("Account favorites could not be synchronized:", error?.message || error);
      }
    }

    syncAccountFavorites();
    return () => { active = false; };
  }, [user?.id, supabase]);

  useEffect(() => {
    if (!supabase) {
      return undefined;
    }

    let active = true;
    async function loadPropertyReviewSummaries() {
      const { data, error } = await supabase
        .from("property_review_summaries")
        .select("property_id, average_rating, review_count")
        .limit(1000);
      if (!active) return;
      if (error) {
        setPropertyReviewSummaries({});
        setPropertyReviewSummaryError(error.message);
        return;
      }
      setPropertyReviewSummaries((data || []).reduce((result, summary) => {
        result[String(summary.property_id)] = summary;
        return result;
      }, {}));
      setPropertyReviewSummaryError("");
    }

    loadPropertyReviewSummaries();
    return () => {
      active = false;
    };
  }, [reviewRefreshTick]);

  useEffect(() => {
    if (!userId || !supabase) {
      setConversations([]);
      setConversationsLoading(false);
      setSelectedConversationId(null);
      setMessages([]);
      setMessagesLoading(false);
      setUnreadCounts({});
      setMessageError("");
      setRealtimeFallback(false);
      setNotifications([]);
      setNotificationsOwnerId(null);
      setNotificationUnreadCount(0);
      setNotificationsLoading(false);
      setNotificationsError("");
      setNotificationPanelOpen(false);
      return;
    }

    let active = true;
    const channel = supabase
      .channel(`locahome-messaging-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        () => setConversationRefreshTick((current) => current + 1)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        () => {
          setConversationRefreshTick((current) => current + 1);
          setMessageRefreshTick((current) => current + 1);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => {
          setNotificationRefreshTick((current) => current + 1);
          setBookingRefreshTick((current) => current + 1);
          setOccupancyRefreshTick((current) => current + 1);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rental_bookings" },
        () => {
          setBookingRefreshTick((current) => current + 1);
          setOccupancyRefreshTick((current) => current + 1);
        }
      )
      .subscribe((status) => {
        if (!active) return;
        if (status === "SUBSCRIBED") {
          setRealtimeFallback(false);
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setRealtimeFallback(true);
        }
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [userId, supabase]);

  // Poll only when Supabase Realtime is unavailable. This keeps messaging and
  // booking screens fresh without sending redundant queries every few seconds.
  useEffect(() => {
    if (!userId || !supabase || !realtimeFallback) return undefined;

    const fallbackPoll = window.setInterval(() => {
      setConversationRefreshTick((current) => current + 1);
      setMessageRefreshTick((current) => current + 1);
      setNotificationRefreshTick((current) => current + 1);
      setBookingRefreshTick((current) => current + 1);
      setOccupancyRefreshTick((current) => current + 1);
    }, 15000);

    return () => window.clearInterval(fallbackPoll);
  }, [userId, supabase, realtimeFallback]);

  useEffect(() => {
    if (!userId || !supabase) return;

    let active = true;
    setNotificationsLoading(true);

    async function loadNotifications() {
      try {
        const [notificationResult, unreadResult] = await Promise.all([
          supabase
            .from("notifications")
            .select("*")
            .eq("recipient_id", userId)
            .order("created_at", { ascending: false })
            .limit(50),
          supabase
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .eq("recipient_id", userId)
            .is("read_at", null)
        ]);

        if (notificationResult.error) throw notificationResult.error;
        if (unreadResult.error) throw unreadResult.error;
        if (!active) return;

        setNotifications(notificationResult.data || []);
        setNotificationsOwnerId(userId);
        setNotificationUnreadCount(unreadResult.count || 0);
        setNotificationsError("");
      } catch (error) {
        if (active) {
          setNotificationsError(t.notificationsLoadError + error.message);
        }
      } finally {
        if (active) setNotificationsLoading(false);
      }
    }

    loadNotifications();
    return () => {
      active = false;
    };
  }, [userId, notificationRefreshTick, t.notificationsLoadError]);

  useEffect(() => {
    if (!userId || !supabase) {
      setTenantBookings([]);
      setOwnerBookings([]);
      setBookingsLoading(false);
      setBookingsError("");
      return undefined;
    }

    let active = true;
    setBookingsLoading(true);

    async function loadBookings() {
      try {
        const [tenantSettled, ownerSettled] = await Promise.allSettled([
          supabase
            .from("rental_bookings")
            .select("id, property_id, tenant_id, conversation_id, check_in, check_out, rental_period, unit_price, total_price, currency, request_message, status, created_at, updated_at")
            .eq("tenant_id", userId)
            .order("created_at", { ascending: false }),
          supabase.rpc("get_owner_rental_bookings")
        ]);

        // The renter's list is the primary view. A rejected host-side RPC
        // (including a network-level rejection) must not cancel its result.
        if (tenantSettled.status === "rejected") throw tenantSettled.reason;
        const tenantResult = tenantSettled.value;
        if (tenantResult.error) throw tenantResult.error;
        const ownerResult = ownerSettled.status === "fulfilled"
          ? ownerSettled.value
          : { data: null, error: ownerSettled.reason || new Error("Owner reservations could not be loaded.") };
        if (!active) return;

        // Keep the renter's own reservations independent from host-side
        // loading. A failure in the optional owner RPC/fallback must never
        // discard bookings that were already loaded successfully for the renter.
        let ownerRows = ownerResult.error ? [] : (ownerResult.data || []);
        let ownerLoadError = ownerResult.error || null;
        if (ownerRows.length === 0) {
          const { data: ownedProperties, error: ownedPropertiesError } = await supabase
            .from("properties")
            .select("id")
            .eq("owner_id", userId);

          if (ownedPropertiesError) {
            ownerLoadError = ownedPropertiesError;
          } else {
            const ownedPropertyIds = (ownedProperties || []).map((property) => property.id);

            if (ownedPropertyIds.length > 0) {
              const { data: directOwnerBookings, error: directOwnerBookingsError } = await supabase
                .from("rental_bookings")
                .select("id, property_id, tenant_id, conversation_id, check_in, check_out, rental_period, unit_price, total_price, currency, request_message, status, created_at, updated_at")
                .in("property_id", ownedPropertyIds)
                .order("created_at", { ascending: false });

              if (directOwnerBookingsError) {
                ownerLoadError = directOwnerBookingsError;
              } else {
                ownerRows = directOwnerBookings || [];
                ownerLoadError = null;

                const tenantIds = [...new Set(ownerRows.map((booking) => booking.tenant_id).filter(Boolean))];
                if (tenantIds.length > 0) {
                  const { data: tenantProfiles } = await supabase
                    .from("profiles")
                    .select("id, full_name, phone, country, city, avatar_url")
                    .in("id", tenantIds);
                  const profilesById = new Map((tenantProfiles || []).map((profile) => [profile.id, profile]));
                  ownerRows = ownerRows.map((booking) => ({
                    ...booking,
                    booking_id: booking.id,
                    tenant_full_name: profilesById.get(booking.tenant_id)?.full_name || "",
                    tenant_phone: profilesById.get(booking.tenant_id)?.phone || "",
                    tenant_country: profilesById.get(booking.tenant_id)?.country || "",
                    tenant_city: profilesById.get(booking.tenant_id)?.city || "",
                    tenant_avatar_url: profilesById.get(booking.tenant_id)?.avatar_url || ""
                  }));
                }
              }
            } else {
              ownerRows = [];
              ownerLoadError = null;
            }
          }
        }

        setTenantBookings(tenantResult.data || []);
        setOwnerBookings(ownerRows.map((booking) => ({
          ...booking,
          id: booking.booking_id || booking.id
        })));
        setBookingsError(ownerLoadError
          ? t.bookingLoadError + ownerLoadError.message
          : "");
      } catch (error) {
        if (active) setBookingsError(t.bookingLoadError + error.message);
      } finally {
        if (active) setBookingsLoading(false);
      }
    }

    loadBookings();
    return () => {
      active = false;
    };
  }, [userId, bookingRefreshTick, t.bookingLoadError]);

  // Keep the host's incoming requests fresh while the reservations page is open.
  useEffect(() => {
    if (appView !== "manage-reservations" || !userId) return undefined;
    const refreshTimer = window.setInterval(() => {
      setBookingRefreshTick((current) => current + 1);
    }, 20000);
    return () => window.clearInterval(refreshTimer);
  }, [appView, userId]);

  useEffect(() => {
    if (!userId || !supabase) {
      // Clear user-scoped data when the signed-in account changes.
      // oxlint-disable-next-line react/set-state-in-effect
      setBookingStatusHistory({});
      setReviewedBookingIds([]);
      setTrustDataError("");
      return undefined;
    }

    const bookingIds = [...new Set(
      [...tenantBookings, ...ownerBookings].map((booking) => booking.id)
    )];
    if (bookingIds.length === 0) {
      setBookingStatusHistory({});
      setReviewedBookingIds([]);
      setTrustDataError("");
      return undefined;
    }

    let active = true;
    async function loadBookingTrustData() {
      const [historyResult, reviewsResult] = await Promise.all([
        supabase
          .from("rental_booking_status_history")
          .select("id, booking_id, new_status, change_note, changed_at")
          .in("booking_id", bookingIds)
          .order("changed_at", { ascending: true }),
        supabase.rpc("get_my_property_reviews")
      ]);
      if (!active) return;

      const errors = [];
      if (historyResult.error) {
        setBookingStatusHistory({});
        errors.push(historyResult.error.message);
      } else {
        setBookingStatusHistory((historyResult.data || []).reduce((result, entry) => {
          result[entry.booking_id] = [...(result[entry.booking_id] || []), entry];
          return result;
        }, {}));
      }

      if (reviewsResult.error) {
        setReviewedBookingIds([]);
        errors.push(reviewsResult.error.message);
      } else {
        setReviewedBookingIds((reviewsResult.data || []).map((review) => review.booking_id));
      }
      setTrustDataError(errors.length ? t.trustDataError + errors.join(" · ") : "");
    }

    loadBookingTrustData();
    return () => {
      active = false;
    };
  }, [userId, tenantBookings, ownerBookings, t.trustDataError]);

  useEffect(() => {
    if (!focusedBookingId) return;
    const bookingExists = [...tenantBookings, ...ownerBookings].some(
      (booking) => String(booking.id) === focusedBookingId
    );
    if (!bookingExists || propertyRouteId !== null) return;

    window.requestAnimationFrame(() => {
      document.getElementById(`booking-${focusedBookingId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    });
  }, [focusedBookingId, tenantBookings, ownerBookings, propertyRouteId]);

  useEffect(() => {
    if (!userId || !supabase) return;

    let active = true;
    setConversationsLoading(true);

    async function loadConversations() {
      try {
        const { data, error } = await supabase
          .from("conversations")
          .select("id, property_id, participant_one_id, participant_two_id, created_at, updated_at")
          .or(`participant_one_id.eq.${userId},participant_two_id.eq.${userId}`)
          .order("updated_at", { ascending: false });

        if (error) throw error;
        if (!active) return;

        const loadedConversations = data || [];
        setConversations(loadedConversations);
        setConversationProfiles({});
        setConversationProfilesError("");
        if (loadedConversations.length === 0) {
          setUnreadCounts({});
          return;
        }

        const { data: unreadMessages, error: unreadError } = await supabase
          .from("messages")
          .select("conversation_id")
          .in("conversation_id", loadedConversations.map((item) => item.id))
          .neq("sender_id", userId)
          .is("read_at", null);

        if (unreadError) throw unreadError;
        if (!active) return;

        const counts = (unreadMessages || []).reduce((result, message) => {
          result[message.conversation_id] =
            (result[message.conversation_id] || 0) + 1;
          return result;
        }, {});
        setUnreadCounts(counts);
        setMessageError("");
      } catch (error) {
        if (active) {
          setMessageError(t.conversationLoadError + error.message);
        }
      } finally {
        if (active) setConversationsLoading(false);
      }
    }

    loadConversations();
    return () => {
      active = false;
    };
  }, [userId, conversationRefreshTick, t.conversationLoadError]);

  useEffect(() => {
    if (!userId || !selectedConversationId || !supabase) {
      activeConversationIdRef.current = null;
      setMessages([]);
      setMessagesLoading(false);
      return;
    }

    if (activeConversationIdRef.current !== selectedConversationId) {
      activeConversationIdRef.current = selectedConversationId;
      setMessages([]);
      setMessageError("");
    }

    let active = true;
    setMessagesLoading(true);

    async function loadMessages() {
      try {
        const { data, error } = await supabase
          .from("messages")
          .select("id, conversation_id, sender_id, body, created_at, read_at")
          .eq("conversation_id", selectedConversationId)
          .order("created_at", { ascending: true });

        if (error) throw error;
        if (!active) return;

        setMessages(data || []);

        const hasUnreadIncoming = (data || []).some(
          (item) => item.sender_id !== userId && !item.read_at
        );
        if (hasUnreadIncoming) {
          const { error: readError } = await supabase
            .from("messages")
            .update({ read_at: new Date().toISOString() })
            .eq("conversation_id", selectedConversationId)
            .neq("sender_id", userId)
            .is("read_at", null);

          if (readError) throw readError;
          if (!active) return;
          setUnreadCounts((current) => ({
            ...current,
            [selectedConversationId]: 0
          }));
        }

        setMessageError("");
      } catch (error) {
        if (active) setMessageError(t.messageLoadError + error.message);
      } finally {
        if (active) setMessagesLoading(false);
      }
    }

    loadMessages();
    return () => {
      active = false;
    };
  }, [
    userId,
    selectedConversationId,
    messageRefreshTick,
    t.messageLoadError
  ]);

  useEffect(() => {
    if (!userId || !supabase || conversations.length === 0) {
      return;
    }

    let active = true;
    async function loadConversationProfiles() {
      try {
        const { data, error } = await supabase.rpc(
          "get_my_conversation_participant_profiles"
        );
        if (error) throw error;
        if (!active) return;

        setConversationProfiles((data || []).reduce((result, participant) => {
          result[participant.conversation_id] = participant;
          return result;
        }, {}));
        setConversationProfilesError("");
      } catch (error) {
        if (!active) return;
        setConversationProfiles({});
        setConversationProfilesError(t.conversationProfilesError + error.message);
      }
    }

    loadConversationProfiles();
    return () => {
      active = false;
    };
  }, [userId, conversations, t.conversationProfilesError]);

  useEffect(() => {
    if (messages.length === 0) {
      latestMessageIdRef.current = null;
      return;
    }

    const latestMessageId = messages[messages.length - 1].id;
    if (
      latestMessageId !== latestMessageIdRef.current
      && messageHistoryRef.current
    ) {
      messageHistoryRef.current.scrollTop =
        messageHistoryRef.current.scrollHeight;
    }
    latestMessageIdRef.current = latestMessageId;
  }, [messages]);

  useEffect(() => {
    const history = assistantHistoryRef.current;
    if (history) history.scrollTop = history.scrollHeight;
  }, [assistantMessages, assistantTask, assistantBusy]);

  function requireLogin() {
    if (user) return true;
    setAuthMode("login");
    setAuthMessage(t.accountRequired);
    setShowAuth(true);
    return false;
  }

  async function submitMarketplaceReport({
    targetType,
    propertyId: reportedPropertyId,
    targetUserId,
    reason,
    description
  }) {
    if (!requireLogin()) return false;
    if (!supabase) throw new Error(t.authUnavailable);
    const { error } = await supabase.rpc("submit_marketplace_report", {
      p_target_type: targetType,
      p_property_id: reportedPropertyId,
      p_target_user_id: targetUserId,
      p_reason: reason,
      p_description: description
    });
    if (error) throw error;
    return true;
  }

  async function handlePhoneOtp(e) {
    e.preventDefault();
    if (authLoading) return;
    if (!supabase) {
      setAuthMessage(t.authUnavailable);
      return;
    }

    const phone = authPhone.trim().replace(/[\s()-]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      setAuthMessage(lang === "ar"
        ? "أدخل رقم هاتف دولياً صحيحاً مع رمز الدولة، مثال +212600000000."
        : lang === "fr"
          ? "Saisissez un numéro international valide avec l’indicatif du pays, par exemple +212600000000."
          : "Enter a valid international phone number including country code, e.g. +212600000000.");
      return;
    }

    setAuthLoading(true);
    setAuthMessage("");
    try {
      if (!phoneOtpSent) {
        const { error } = await supabase.auth.signInWithOtp({
          phone,
          options: { shouldCreateUser: true }
        });
        if (error) throw error;
        setAuthPhone(phone);
        setPhoneOtpSent(true);
        setAuthMessage(lang === "ar"
          ? "تم إرسال رمز التحقق عبر SMS. أدخل الرمز المكوّن من 6 أرقام."
          : lang === "fr"
            ? "Code SMS envoyé. Saisissez le code à 6 chiffres."
            : "SMS code sent. Enter the 6-digit verification code.");
      } else {
        const token = authPhoneOtp.replace(/\D/g, "");
        if (!/^\d{6}$/.test(token)) {
          setAuthMessage(lang === "ar"
            ? "رمز التحقق يجب أن يتكون من 6 أرقام."
            : lang === "fr"
              ? "Le code de vérification doit contenir 6 chiffres."
              : "The verification code must contain 6 digits.");
          return;
        }
        const { data, error } = await supabase.auth.verifyOtp({
          phone,
          token,
          type: "sms"
        });
        if (error) throw error;
        if (!data?.session || !data?.user) {
          throw new Error("Phone verification did not return an authenticated session.");
        }
        // The auth.users trigger creates the matching profile row; keep its
        // contact phone synchronized without making profile sync block login.
        const { error: profilePhoneError } = await supabase
          .from("profiles")
          .update({ phone })
          .eq("id", data.user.id);
        if (profilePhoneError) {
          console.warn("Verified phone could not be copied to profile:", profilePhoneError.message);
        }
        setUser(data.user);
        setShowAuth(false);
        setAuthPhoneOtp("");
        setPhoneOtpSent(false);
        setAuthPhoneMode(false);
      }
    } catch (error) {
      const errorText = String(error?.message || "");
      if (/rate limit|too many requests|over_sms_send_rate_limit/i.test(errorText)) {
        setAuthMessage(lang === "ar"
          ? "تم طلب رموز كثيرة. انتظر قليلاً ثم حاول مجدداً."
          : lang === "fr"
            ? "Trop de demandes. Attendez un peu avant de réessayer."
            : "Too many code requests. Please wait before trying again.");
      } else {
        setAuthMessage(t.authError + errorText);
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function resendPhoneOtp() {
    if (authLoading || !supabase || !phoneOtpSent) return;
    setAuthLoading(true);
    setAuthMessage("");
    try {
      const { error } = await supabase.auth.signInWithOtp({
        phone: authPhone.trim().replace(/[\s()-]/g, ""),
        options: { shouldCreateUser: true }
      });
      if (error) throw error;
      setAuthPhoneOtp("");
      setAuthMessage(lang === "ar"
        ? "تم إرسال رمز جديد."
        : lang === "fr"
          ? "Un nouveau code a été envoyé."
          : "A new code has been sent.");
    } catch (error) {
      setAuthMessage(t.authError + String(error?.message || error));
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleAuth(e) {
    e.preventDefault();

    if (authLoading) return;

    if (!supabase) {
      setAuthMessage(t.authUnavailable);
      return;
    }
    setAuthLoading(true);
    setAuthMessage("");

    try {
      if (authMode === "reset-request") {
        const redirectUrl = new URL("/", window.location.origin);
        redirectUrl.searchParams.set("flow", "password-recovery");
        const redirectTo = redirectUrl.toString();
        const { error } = await supabase.auth.resetPasswordForEmail(
          authEmail.trim(),
          { redirectTo }
        );
        if (error) throw error;
        setAuthMessage(t.passwordResetSent);
        return;
      }

      const needsStrongPassword = authMode === "signup" || authMode === "update-password";
      if (needsStrongPassword) {
        const strongPassword =
          authPassword.length >= 10 &&
          /[a-z]/.test(authPassword) &&
          /[A-Z]/.test(authPassword) &&
          /\d/.test(authPassword) &&
          /[^A-Za-z0-9]/.test(authPassword);
        if (!strongPassword) {
          setAuthMessage(t.strongPasswordRequirements);
          return;
        }
      } else if (authPassword.length < 6) {
        setAuthMessage(t.passwordTooShort);
        return;
      }

      if (authMode === "update-password") {
        if (authPassword !== authPasswordConfirm) {
          setAuthMessage(t.passwordMismatch);
          return;
        }
        const { error } = await supabase.auth.updateUser({
          password: authPassword
        });
        if (error) throw error;
        setAuthMessage(t.passwordUpdated);
        setAuthPassword("");
        setAuthPasswordConfirm("");
        window.history.replaceState(null, "", window.location.pathname);
        setTimeout(() => setShowAuth(false), 1600);
      } else if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword
        });

        if (error) throw error;

        if (data.session) {
          setUser(data.user);
          setShowAuth(false);
        } else {
          setAuthMessage(t.checkEmail);
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: authEmail.trim(),
          password: authPassword
        });

        if (error) throw error;
        setUser(data.user);
        setShowAuth(false);
      }

      setAuthPassword("");
    } catch (error) {
      const errorText = String(error?.message || "");
      if (/email rate limit exceeded|over_email_send_rate_limit/i.test(errorText)) {
        setAuthMessage(t.authEmailRateLimited);
      } else {
        setAuthMessage(t.authError + errorText);
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout(scope = "local") {
    if (!supabase) return;
    if (scope === "global") setGlobalSignOutLoading(true);

    try {
      const { error } = await supabase.auth.signOut({ scope });
      if (error) throw error;

      setUser(null);
      setShowForm(false);
      setProfileEditing(false);
      setAuthMessage("");
      setMyProfileRoute(false);
      setPublicProfileId(null);
      setPropertyRouteId(null);
      setDetailProperty(null);
      setSelectedConversationId(null);
      setNotificationPanelOpen(false);
      setMobileNavOpen(false);
      setAppView("home");
      window.history.replaceState(null, "", "/");
      window.scrollTo({ top: 0, behavior: "auto" });
    } catch (error) {
      setAuthMessage(
        t.signOutFailed
      );
      console.error("LocaHome sign-out failed:", error);
    } finally {
      if (scope === "global") setGlobalSignOutLoading(false);
    }
  }

  function editProfile() {
    setShowBankAccountNumbers(false);
    clearAvatarPreview();
    clearCoverPreview();
    setAvatarFile(null);
    setCoverFile(null);
    const normalizedProfile = normalizeProfile(profile);
    const approvedHost = Boolean(profile?.identity_verified_at && profile?.verified_at && profile?.roles?.includes("owner"));
    setProfileDraft(approvedHost ? { ...normalizedProfile, roles: ["owner"] } : normalizedProfile);
    setProfileMessage("");
    setProfileEditing(true);
  }

  function cancelProfileEdit() {
    setShowBankAccountNumbers(false);
    clearAvatarPreview();
    clearCoverPreview();
    setAvatarFile(null);
    setCoverFile(null);
    setProfileEditing(false);
  }

  function clearAvatarPreview() {
    if (avatarPreviewRef.current) {
      URL.revokeObjectURL(avatarPreviewRef.current);
      avatarPreviewRef.current = null;
    }
    setAvatarPreviewUrl("");
  }

  function clearCoverPreview() {
    if (coverPreviewRef.current) {
      URL.revokeObjectURL(coverPreviewRef.current);
      coverPreviewRef.current = null;
    }
    setCoverPreviewUrl("");
  }

  function handleCoverFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!getImageFileExtension(file)) { setProfileMessage(t.unsupportedImage); return; }
    if (file.size > 10 * 1024 * 1024) { setProfileMessage(t.imageTooLarge); return; }
    clearCoverPreview();
    const previewUrl = URL.createObjectURL(file);
    coverPreviewRef.current = previewUrl;
    setCoverPreviewUrl(previewUrl);
    setCoverFile(file);
    setProfileMessage("");
  }

  function removeCoverPhoto() {
    clearCoverPreview();
    setCoverFile(null);
    setProfileDraft((current) => ({ ...current, cover_url: "" }));
    setProfileMessage("");
  }

  function handleAvatarFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!getImageFileExtension(file)) {
      setProfileMessage(t.unsupportedImage);
      return;
    }
    if (file.size > MAX_IMAGE_FILE_SIZE) {
      setProfileMessage(t.imageTooLarge);
      return;
    }

    clearAvatarPreview();
    const previewUrl = URL.createObjectURL(file);
    avatarPreviewRef.current = previewUrl;
    setAvatarPreviewUrl(previewUrl);
    setAvatarFile(file);
    setProfileMessage("");
  }

  function removeAvatarPhoto() {
    clearAvatarPreview();
    setAvatarFile(null);
    setProfileDraft((current) => ({ ...current, avatar_url: "" }));
    setProfileMessage("");
  }

  function openProfileEditor() {
    setShowBankAccountNumbers(false);
    setProfileEditing(false);
    setMyProfileRoute(true);
    setPublicProfileId(null);
    setPropertyRouteId(null);
    setDetailProperty(null);
    setMobileNavOpen(false);
    window.history.pushState(null, "", "/my-profile");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function openIdentityVerification() {
    openProfileEditor();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.getElementById("trust-center")?.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      });
    });
  }

  async function requestEmailChange(event) {
    event.preventDefault();
    const nextEmail = emailDraft.trim().toLowerCase();
    if (!user?.id || !supabase || !nextEmail) return;
    if (nextEmail === String(user.email || "").trim().toLowerCase()) {
      setProfileMessage(isArabic
        ? "هذا هو البريد الإلكتروني الحالي."
        : lang === "fr" ? "C’est déjà votre adresse e-mail actuelle." : "That is already your current email address.");
      return;
    }
    setEmailChanging(true);
    setProfileMessage("");
    try {
      const { error } = await supabase.auth.updateUser(
        { email: nextEmail },
        { emailRedirectTo: `${window.location.origin}/my-profile` }
      );
      if (error) throw error;
      setEmailEditorOpen(false);
      setEmailDraft("");
      setProfileMessage(isArabic
        ? "طلب تغيير البريد تسجل. أكد البريد الجديد من الرابط اللي غادي يوصلك."
        : lang === "fr"
          ? "Demande enregistrée. Confirmez la nouvelle adresse avec le lien reçu par e-mail."
          : "Email change requested. Confirm the new address using the link sent to your inbox.");
    } catch (error) {
      setProfileMessage(
        (isArabic ? "تعذر تغيير البريد: " : lang === "fr" ? "Impossible de changer l’e-mail : " : "Could not change email: ")
        + (error?.message || String(error))
      );
    } finally {
      setEmailChanging(false);
    }
  }

  async function submitAccountDeletionRequest(event) {
    event.preventDefault();
    if (!user?.id || !supabase || accountDeletionPhrase.trim() !== "DELETE") return;
    setAccountDeletionLoading(true);
    setAccountDeletionMessage("");
    try {
      const subject = "Account deletion request";
      const message = [
        "I request permanent deletion of my LocaHome account and associated personal data.",
        "Please review active and historical bookings, listings, payments, refunds, verification records and legal retention requirements before processing.",
        "I understand this is a request for review and my account remains active until the request is approved and processed."
      ].join("\n");
      const { data, error } = await supabase.rpc("submit_support_ticket", {
        p_category: "account",
        p_subject: subject,
        p_message: message
      });
      if (error) throw error;
      if (!data) throw new Error("The deletion request could not be confirmed.");
      setAccountDeletionPhrase("");
      setAccountDeletionOpen(false);
      setAccountDeletionMessage(isArabic
        ? "تسجل طلب حذف الحساب بنجاح. الحساب باقي فعال حتى يراجع فريق الدعم الحجوزات والمدفوعات والالتزامات القانونية ويتواصل معك."
        : lang === "fr"
          ? "Votre demande de suppression est enregistrée. Le compte reste actif pendant la vérification des réservations, paiements et obligations légales par le support."
          : "Your deletion request has been submitted. Your account stays active while support reviews bookings, payments and legal retention requirements.");
    } catch (error) {
      setAccountDeletionMessage(
        (isArabic ? "تعذر إرسال الطلب: " : lang === "fr" ? "Impossible d’envoyer la demande : " : "Could not submit the request: ")
        + (error?.message || String(error))
      );
    } finally {
      setAccountDeletionLoading(false);
    }
  }

  async function exportMyData() {
    if (!user?.id || !supabase || dataExportLoading) return;
    setDataExportLoading(true);
    setDataExportMessage("");
    try {
      const [profileResult, privateResult, propertiesResult, tenantBookingsResult, ownerBookingsResult, guestHotelBookingsResult, ownerHotelBookingsResult, hotelsResult, preferencesResult, notificationsResult, conversationsResult] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("profile_private_details").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("properties").select("*").eq("owner_id", user.id),
        supabase.from("rental_bookings").select("*").eq("tenant_id", user.id),
        supabase.from("rental_bookings").select("*, properties!inner(owner_id)").eq("properties.owner_id", user.id),
        supabase.from("hotel_bookings").select("*").eq("guest_id", user.id),
        supabase.from("hotel_bookings").select("*, hotels!inner(owner_id)").eq("hotels.owner_id", user.id),
        supabase.from("hotels").select("*").eq("owner_id", user.id),
        supabase.from("user_notification_preferences").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("notifications").select("*").eq("recipient_id", user.id),
        supabase.from("conversations").select("*").or(`participant_one_id.eq.${user.id},participant_two_id.eq.${user.id}`)
      ]);
      const initialResults = [profileResult, privateResult, propertiesResult, tenantBookingsResult, ownerBookingsResult, guestHotelBookingsResult, ownerHotelBookingsResult, hotelsResult, preferencesResult, notificationsResult, conversationsResult];
      const failedInitial = initialResults.find((result) => result.error);
      if (failedInitial?.error) throw failedInitial.error;

      const conversationIds = (conversationsResult.data || []).map((conversation) => conversation.id);
      const rentalBookingIds = [...new Set([
        ...(tenantBookingsResult.data || []).map((booking) => booking.id),
        ...(ownerBookingsResult.data || []).map((booking) => booking.id)
      ])];
      const [messagesResult, bookingHistoryResult] = await Promise.all([
        conversationIds.length
          ? supabase.from("messages").select("*").in("conversation_id", conversationIds).order("created_at", { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        rentalBookingIds.length
          ? supabase.from("rental_booking_status_history").select("*").in("booking_id", rentalBookingIds).order("changed_at", { ascending: true })
          : Promise.resolve({ data: [], error: null })
      ]);
      if (messagesResult.error) throw messagesResult.error;
      if (bookingHistoryResult.error) throw bookingHistoryResult.error;

      const exportPayload = {
        product: "LocaHome",
        export_type: "personal_data",
        exported_at: new Date().toISOString(),
        account: {
          id: user.id,
          email: user.email || null,
          created_at: user.created_at || null,
          last_sign_in_at: user.last_sign_in_at || null,
          user_metadata: user.user_metadata || {}
        },
        profile: profileResult.data || null,
        private_profile_details: privateResult.data || null,
        rental_listings_owned: propertiesResult.data || [],
        rental_bookings_as_tenant: tenantBookingsResult.data || [],
        rental_bookings_as_property_owner: ownerBookingsResult.data || [],
        rental_booking_status_history: bookingHistoryResult.data || [],
        hotels_owned: hotelsResult.data || [],
        hotel_bookings_as_guest: guestHotelBookingsResult.data || [],
        hotel_bookings_as_hotel_owner: ownerHotelBookingsResult.data || [],
        conversations: conversationsResult.data || [],
        conversation_messages: messagesResult.data || [],
        notifications_received: notificationsResult.data || [],
        notification_preferences: preferencesResult.data || null
      };
      const json = JSON.stringify(exportPayload, null, 2);
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = `locahome-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      setDataExportMessage(
        isArabic ? "تم تجهيز ملف بياناتك وتنزيله." : lang === "fr" ? "Votre fichier de données a été préparé et téléchargé." : "Your personal data file has been prepared and downloaded."
      );
    } catch (error) {
      setDataExportMessage(
        (isArabic ? "تعذر تصدير البيانات: " : lang === "fr" ? "Export impossible : " : "Could not export data: ")
        + (error?.message || String(error))
      );
    } finally {
      setDataExportLoading(false);
    }
  }

  async function saveNotificationPreference(key, nextValue) {
    if (!user?.id || !supabase || !["in_app_messages", "in_app_bookings"].includes(key)) return;
    const previousValue = notificationPreferences[key];
    setNotificationPreferences((current) => ({ ...current, [key]: Boolean(nextValue) }));
    setNotificationPreferenceSaving(key);
    setNotificationPreferencesMessage("");
    try {
      const { error } = await supabase.from("user_notification_preferences").upsert(
        {
          user_id: user.id,
          [key]: Boolean(nextValue),
          updated_at: new Date().toISOString()
        },
        { onConflict: "user_id" }
      );
      if (error) throw error;
      setNotificationPreferencesMessage(
        isArabic ? "تم حفظ إعدادات الإشعارات." : lang === "fr" ? "Préférences enregistrées." : "Notification preferences saved."
      );
    } catch (error) {
      setNotificationPreferences((current) => ({ ...current, [key]: previousValue }));
      setNotificationPreferencesMessage(
        (isArabic ? "تعذر حفظ الإعداد: " : lang === "fr" ? "Impossible d’enregistrer : " : "Could not save setting: ")
        + (error?.message || String(error))
      );
    } finally {
      setNotificationPreferenceSaving("");
    }
  }

  async function savePublicProfileVisibility(nextValue) {
    if (!user?.id || !supabase) {
      setProfileMessage(isArabic
        ? "تعذر الاتصال بالخادم. حاول مرة أخرى."
        : lang === "fr"
          ? "Connexion au serveur impossible. Réessayez."
          : "Unable to connect to the server. Please try again.");
      return;
    }

    setPrivacySaving(true);
    setProfileMessage("");
    try {
      const { error } = await supabase.from("host_settings").upsert(
        { user_id: user.id, public_profile: Boolean(nextValue) },
        { onConflict: "user_id" }
      );
      if (error) throw error;
      setPublicProfileEnabled(Boolean(nextValue));
      setProfileMessage(isArabic
        ? "تم حفظ إعداد الخصوصية."
        : lang === "fr"
          ? "Paramètre de confidentialité enregistré."
          : "Privacy setting saved.");
    } catch (error) {
      setProfileMessage(
        (isArabic
          ? "تعذر حفظ إعداد الخصوصية: "
          : lang === "fr"
            ? "Impossible d’enregistrer le paramètre : "
            : "Could not save privacy setting: ")
        + (error?.message || String(error))
      );
    } finally {
      setPrivacySaving(false);
    }
  }

  function renderProfileSection() {
    // Profile completion measures profile information only. Account and identity
    // verification are shown separately in the security/trust sections.
    const profileCompletionItems = [
      { key: "name", done: Boolean(profile?.full_name?.trim()), label: isArabic ? "الاسم الكامل" : lang === "fr" ? "Nom complet" : "Full name" },
      { key: "phone", done: Boolean(profile?.phone?.trim()), label: isArabic ? "رقم الهاتف" : lang === "fr" ? "Téléphone" : "Phone number" },
      { key: "country", done: Boolean(profile?.country?.trim()), label: isArabic ? "البلد" : lang === "fr" ? "Pays" : "Country" },
      { key: "city", done: Boolean(profile?.city?.trim()), label: isArabic ? "المدينة" : lang === "fr" ? "Ville" : "City" },
      { key: "avatar", done: Boolean(profile?.avatar_url?.trim()), label: isArabic ? "الصورة الشخصية" : lang === "fr" ? "Photo de profil" : "Profile photo" },
      { key: "cover", done: Boolean(profile?.cover_url?.trim()), label: isArabic ? "صورة الغلاف" : lang === "fr" ? "Photo de couverture" : "Cover photo" },
      { key: "occupation", done: Boolean(profile?.occupation?.trim()), label: isArabic ? "المهنة" : lang === "fr" ? "Profession" : "Occupation" },
      { key: "languages", done: Boolean(profile?.languages?.length), label: isArabic ? "اللغات" : lang === "fr" ? "Langues" : "Languages" },
      { key: "bio", done: Boolean(profile?.about_me?.trim()), label: isArabic ? "نبذة عني" : lang === "fr" ? "Présentation" : lang === "es" ? "Presentación" : lang === "it" ? "Presentazione" : lang === "de" ? "Kurzvorstellung" : "About me" },
      { key: "birth", done: Boolean(privateProfileDraft.birth_year), label: isArabic ? "سنة الازدياد" : lang === "fr" ? "Année de naissance" : "Birth year" }
    ];
    const completedProfileItems = profileCompletionItems.filter((item) => item.done).length;
    const profileCompletionPercent = Math.round((completedProfileItems / profileCompletionItems.length) * 100);
    return (
              <section className="dashboard-role-section dashboard-profile-section" id="profile-settings">
                <div className="dashboard-heading profile-page-heading">
                  <h3>{t.profileSettings}</h3>
                  <p>{isArabic ? "نظّم معلوماتك وإعدادات حسابك في أقسام واضحة. اضغط على أي قسم لفتحه وتحديث بياناتك." : lang === "fr" ? "Retrouvez toutes vos informations et préférences dans des rubriques claires. Appuyez sur une rubrique pour l’ouvrir et modifier vos données." : "Manage your personal details and account preferences in clear sections. Select any section to open it and update your information."}</p>
                </div>

                <details className="profile-accordion">
                  <summary className="profile-accordion-summary"><span className="profile-category-icon" aria-hidden="true">◎</span><span><strong>{isArabic ? "معلوماتك الشخصية" : lang === "fr" ? "Vos informations" : "Your information"}</strong><small>{isArabic ? "الاسم والصور والعنوان والبيانات الشخصية" : lang === "fr" ? "Nom, photos et informations personnelles" : "Name, photos and personal details"}</small></span><span className="profile-accordion-chevron" aria-hidden="true">⌄</span></summary>
                <div className="profile-card" id="profile-personal-info">
                  <div className="profile-avatar">
                    <UserAvatar
                      url={profile?.avatar_url}
                      name={profile?.full_name || user.email}
                      className="profile-avatar-photo"
                      unknownLabel={t.profile}
                    />
                  </div>
                  <div className="profile-card-info">
                    <h3>{profile?.full_name || user.email}</h3>
                    {profile?.verified_at && (
                      <span className="trust-status approved">{t.profileVerified}</span>
                    )}
                    {profile?.identity_verified_at && (
                      <span className="trust-status approved">
                        {t.identityVerified}
                      </span>
                    )}
                    {profile?.about_me && <p className="profile-card-bio">{profile.about_me}</p>}
                    <div className="profile-card-details">
                      <p><span>{t.phone}</span><strong>{profile?.phone || t.notSet}</strong></p>
                      <p>
                        <span>{t.country}</span>
                        <strong>{profile?.country || t.notSet}</strong>
                      </p>
                      <p><span>{t.city}</span><strong>{profile?.city || t.notSet}</strong></p>
                      <p><span>{t.age}</span><strong>{calculatedProfileAge || t.notSet}</strong></p>
                      <p><span>{t.nationalId}</span><strong>{privateProfileDraft.national_id_number ? "••••••" : t.notSet}</strong></p>
                      <p><span>{t.currency}</span><strong>{marketCurrency}</strong></p>
                    </div>
                    <div className="profile-role-chips">
                      {userRoles.length > 0
                        ? userRoles.map((role) => (
                          <span className="profile-role-chip" key={role}>
                            {t.roleNames[role]}
                          </span>
                        ))
                        : <span>{t.rolesRequired}</span>}
                    </div>
                  </div>
                  <button className="secondary" type="button" onClick={() => navigateToPublicProfile(user.id)}>
                    {t.viewPublicProfile}
                  </button>
                  <button className="secondary" type="button" onClick={editProfile}>
                    {t.editProfile}
                  </button>
                </div>

                </details>
                <details className="profile-accordion">
                  <summary className="profile-accordion-summary"><span className="profile-category-icon" aria-hidden="true">▤</span><span><strong>{isArabic ? "الإحداثيات البنكية" : lang === "fr" ? "Coordonnées bancaires" : "Bank details"}</strong><small>{isArabic ? "RIB وIBAN ومعلومات الحساب البنكي" : lang === "fr" ? "RIB, IBAN et compte bancaire" : "RIB, IBAN and bank account"}</small></span><span className="profile-accordion-chevron" aria-hidden="true">⌄</span></summary>
                <div id="profile-bank-details" className="profile-bank-details">
                  <HostSettings supabase={supabase} user={user} lang={lang} bankOnly />
                </div>


                </details>
                <details className="profile-accordion">
                  <summary className="profile-accordion-summary"><span className="profile-category-icon" aria-hidden="true">✓</span><span><strong>{isArabic ? "توثيق وأمان الحساب" : lang === "fr" ? "Valider votre compte" : "Verify and secure your account"}</strong><small>{isArabic ? "البريد والهاتف وكلمة المرور" : lang === "fr" ? "E-mail, téléphone et mot de passe" : "Email, phone and password"}</small></span><span className="profile-accordion-chevron" aria-hidden="true">⌄</span></summary>
                <section className="profile-account-security" id="profile-account-security" aria-labelledby="profile-account-security-title">
                  <div className="profile-account-security-copy">
                    <span className="profile-completion-eyebrow">{isArabic ? "أمان الحساب" : lang === "fr" ? "SÉCURITÉ DU COMPTE" : "ACCOUNT SECURITY"}</span>
                    <h4 id="profile-account-security-title">{isArabic ? "بيانات الدخول والحماية" : lang === "fr" ? "Connexion et protection" : "Sign-in and protection"}</h4>
                    <div className="profile-account-meta">
                      <p>
                        <span>{isArabic ? "البريد الإلكتروني" : lang === "fr" ? "Adresse e-mail" : "Email address"}</span>
                        <strong>{user.email || "—"}</strong>
                      </p>
                      <p>
                        <span>{isArabic ? "حالة البريد" : lang === "fr" ? "Vérification de l’e-mail" : "Email verification"}</span>
                        <strong className={user.email_confirmed_at || user.confirmed_at ? "profile-security-confirmed" : "profile-security-pending"}>
                          {user.email_confirmed_at || user.confirmed_at
                            ? (isArabic ? "مؤكد" : lang === "fr" ? "Confirmé" : "Verified")
                            : (isArabic ? "غير مؤكد" : lang === "fr" ? "Non confirmé" : "Not verified")}
                        </strong>
                      </p>
                      <p>
                        <span>{isArabic ? "تاريخ إنشاء الحساب" : lang === "fr" ? "Compte créé le" : "Account created"}</span>
                        <strong>{user.created_at ? new Date(user.created_at).toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB") : "—"}</strong>
                      </p>
                      <p>
                        <span>{isArabic ? "تأكيد الهاتف" : lang === "fr" ? "Vérification du téléphone" : "Phone verification"}</span>
                        <strong className={user.phone_confirmed_at ? "profile-security-confirmed" : "profile-security-pending"}>
                          {user.phone_confirmed_at
                            ? (isArabic ? "مؤكد" : lang === "fr" ? "Confirmé" : "Verified")
                            : (isArabic ? "غير مؤكد" : lang === "fr" ? "Non confirmé" : "Not verified")}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <div className="profile-security-actions">
                    <button
                      className="secondary profile-security-action"
                      type="button"
                      onClick={() => {
                        setEmailDraft(user.email || "");
                        setEmailEditorOpen((open) => !open);
                      }}
                    >
                      {isArabic ? "تغيير البريد الإلكتروني" : lang === "fr" ? "Changer l’e-mail" : "Change email"}
                    </button>
                    {!user.phone_confirmed_at && (
                      <button
                        className="secondary profile-security-action"
                        type="button"
                        onClick={() => {
                          setAuthMode("login");
                          setAuthPhone(profile?.phone || "+212");
                          setAuthPhoneOtp("");
                          setAuthPhoneMode(true);
                          setPhoneOtpSent(false);
                          setAuthMessage("");
                          setShowAuth(true);
                        }}
                      >
                        {isArabic ? "تأكيد رقم الهاتف" : lang === "fr" ? "Vérifier le téléphone" : "Verify phone"}
                      </button>
                    )}
                    <button
                      className="secondary profile-security-action"
                      type="button"
                      onClick={() => {
                        setAuthPhoneMode(false);
                        setAuthEmail(user.email || "");
                        setAuthMode("reset-request");
                        setAuthMessage("");
                        setShowAuth(true);
                      }}
                    >
                      {isArabic ? "تغيير كلمة المرور" : lang === "fr" ? "Réinitialiser le mot de passe" : "Reset password"}
                    </button>
                    <button
                      className="secondary profile-security-action"
                      type="button"
                      disabled={globalSignOutLoading}
                      onClick={() => {
                        const confirmed = window.confirm(
                          isArabic
                            ? "غادي تخرج من الحساب فكل الأجهزة. واش متأكد؟"
                            : lang === "fr"
                              ? "Vous serez déconnecté de tous les appareils. Continuer ?"
                              : "This will sign you out on all devices. Continue?"
                        );
                        if (confirmed) handleLogout("global");
                      }}
                    >
                      {globalSignOutLoading
                        ? (isArabic ? "جارٍ تسجيل الخروج..." : lang === "fr" ? "Déconnexion..." : "Signing out...")
                        : (isArabic ? "الخروج من جميع الأجهزة" : lang === "fr" ? "Déconnecter tous les appareils" : "Sign out all devices")}
                    </button>
                  </div>
                  {emailEditorOpen && (
                    <form className="profile-email-change" onSubmit={requestEmailChange}>
                      <label htmlFor="profile-new-email">
                        {isArabic ? "البريد الإلكتروني الجديد" : lang === "fr" ? "Nouvelle adresse e-mail" : "New email address"}
                      </label>
                      <input
                        id="profile-new-email"
                        type="email"
                        autoComplete="email"
                        required
                        maxLength="254"
                        value={emailDraft}
                        disabled={emailChanging}
                        onChange={(event) => setEmailDraft(event.target.value)}
                      />
                      <div className="profile-security-actions">
                        <button className="primary profile-security-action" type="submit" disabled={emailChanging}>
                          {emailChanging
                            ? (isArabic ? "كيتم الإرسال..." : lang === "fr" ? "Envoi..." : "Sending...")
                            : (isArabic ? "إرسال رابط التأكيد" : lang === "fr" ? "Envoyer le lien de confirmation" : "Send confirmation link")}
                        </button>
                        <button className="secondary profile-security-action" type="button" disabled={emailChanging} onClick={() => setEmailEditorOpen(false)}>
                          {t.close}
                        </button>
                      </div>
                      <small className="profile-role-hint">
                        {isArabic ? "غادي يبقى البريد الحالي حتى تأكد العنوان الجديد." : lang === "fr" ? "Votre adresse actuelle reste active jusqu’à la confirmation de la nouvelle." : "Your current email remains active until the new address is confirmed."}
                      </small>
                    </form>
                  )}
                </section>


                </details>
                <details className="profile-accordion">
                  <summary className="profile-accordion-summary"><span className="profile-category-icon" aria-hidden="true">♧</span><span><strong>{isArabic ? "الإشعارات" : lang === "fr" ? "Notifications" : "Notifications"}</strong><small>{isArabic ? "اختيارات تنبيهات الرسائل والحجوزات" : lang === "fr" ? "Préférences des messages et réservations" : "Message and booking alert preferences"}</small></span><span className="profile-accordion-chevron" aria-hidden="true">⌄</span></summary>
                <section className="profile-privacy-card profile-notification-preferences" aria-labelledby="profile-notification-preferences-title">
                  <div className="profile-privacy-copy">
                    <span className="profile-completion-eyebrow">{isArabic ? "التنبيهات" : lang === "fr" ? "NOTIFICATIONS" : "NOTIFICATIONS"}</span>
                    <h4 id="profile-notification-preferences-title">{isArabic ? "تحكم فإشعارات الحساب" : lang === "fr" ? "Gérer les notifications du compte" : "Manage account notifications"}</h4>
                    <p>{isArabic ? "اختار واش بغيتي توصلك تنبيهات الرسائل وطلبات الحجز داخل LocaHome." : lang === "fr" ? "Choisissez les notifications à recevoir dans LocaHome pour les messages et les réservations." : "Choose which message and booking alerts you receive inside LocaHome."}</p>
                  </div>
                  <div className="profile-notification-options">
                    <label className="profile-privacy-toggle">
                      <span>{isArabic ? "إشعارات الرسائل" : lang === "fr" ? "Notifications des messages" : "Message notifications"}</span>
                      <input
                        type="checkbox"
                        checked={notificationPreferences.in_app_messages}
                        disabled={notificationPreferencesLoading || notificationPreferenceSaving === "in_app_messages"}
                        onChange={(event) => saveNotificationPreference("in_app_messages", event.target.checked)}
                      />
                    </label>
                    <label className="profile-privacy-toggle">
                      <span>{isArabic ? "إشعارات الحجوزات" : lang === "fr" ? "Notifications des réservations" : "Booking notifications"}</span>
                      <input
                        type="checkbox"
                        checked={notificationPreferences.in_app_bookings}
                        disabled={notificationPreferencesLoading || notificationPreferenceSaving === "in_app_bookings"}
                        onChange={(event) => saveNotificationPreference("in_app_bookings", event.target.checked)}
                      />
                    </label>
                  </div>
                  {notificationPreferencesLoading && <p className="profile-role-hint" role="status">{isArabic ? "كيتم تحميل الإعدادات..." : lang === "fr" ? "Chargement des préférences..." : "Loading preferences..."}</p>}
                  {notificationPreferencesMessage && <p className="profile-message" role="status">{notificationPreferencesMessage}</p>}
                </section>


                </details>
                <details className="profile-accordion">
                  <summary className="profile-accordion-summary"><span className="profile-category-icon" aria-hidden="true">⇩</span><span><strong>{isArabic ? "بياناتك وخصوصيتك" : lang === "fr" ? "Vos données et confidentialité" : "Your data and privacy"}</strong><small>{isArabic ? "تنزيل بياناتك والتحكم في الخصوصية" : lang === "fr" ? "Téléchargement et confidentialité" : "Data export and privacy controls"}</small></span><span className="profile-accordion-chevron" aria-hidden="true">⌄</span></summary>
                <section className="profile-privacy-card profile-data-section" aria-labelledby="profile-data-export-title">
                  <div className="profile-privacy-copy">
                    <span className="profile-completion-eyebrow">{isArabic ? "بياناتك وخصوصيتك" : lang === "fr" ? "VOS DONNÉES" : "YOUR DATA"}</span>
                    <h4 id="profile-data-export-title">{isArabic ? "تنزيل نسخة من بياناتك" : lang === "fr" ? "Télécharger vos données" : "Download your data"}</h4>
                    <p>{isArabic
                      ? "حمّل نسخة JSON من معلومات حسابك وملفك الشخصي وتفاصيلك الخاصة وإعلاناتك وحجوزاتك كمكتري وكمضيف، وبيانات الفنادق والتقييمات والإشعارات والرسائل التي أرسلتها."
                      : lang === "fr"
                        ? "Téléchargez une copie JSON de votre compte, profil, informations privées, annonces, réservations comme locataire et hôte, données hôtelières, avis, notifications et messages envoyés."
                        : "Download a JSON copy of your account, profile, private details, listings, tenant and host bookings, hotel data, reviews, notifications and messages you sent."}</p>
                  </div>
                  <button className="secondary profile-security-action" type="button" onClick={exportMyData} disabled={dataExportLoading}>
                    {dataExportLoading
                      ? (isArabic ? "كيتم تجهيز الملف..." : lang === "fr" ? "Préparation..." : "Preparing file...")
                      : (isArabic ? "تنزيل بياناتي" : lang === "fr" ? "Télécharger mes données" : "Download my data")}
                  </button>
                  {dataExportMessage && <p className="profile-message" role="status">{dataExportMessage}</p>}
                </section>


                </details>
                <details className="profile-accordion">
                  <summary className="profile-accordion-summary"><span className="profile-category-icon" aria-hidden="true">⚙</span><span><strong>{isArabic ? "إدارة الحساب" : lang === "fr" ? "Gestion du compte" : "Account management"}</strong><small>{isArabic ? "طلبات وإعدادات الحساب" : lang === "fr" ? "Demandes et paramètres du compte" : "Account requests and settings"}</small></span><span className="profile-accordion-chevron" aria-hidden="true">⌄</span></summary>
                <section className="profile-privacy-card profile-delete-account-card" aria-labelledby="profile-delete-account-title">
                  <div className="profile-privacy-copy">
                    <span className="profile-completion-eyebrow">{isArabic ? "إدارة الحساب" : lang === "fr" ? "GESTION DU COMPTE" : "ACCOUNT MANAGEMENT"}</span>
                    <h4 id="profile-delete-account-title">{isArabic ? "طلب حذف الحساب" : lang === "fr" ? "Demander la suppression du compte" : "Request account deletion"}</h4>
                    <p>{isArabic
                      ? "طلب الحذف نهائي. قبل المعالجة، فريق الدعم خاصو يراجع الحجوزات الجارية والمدفوعات والمبالغ المستحقة والوثائق اللي خاص الاحتفاظ بها قانونياً. الحساب ما غاديش يتحذف مباشرة."
                      : lang === "fr"
                        ? "La suppression est définitive. Avant traitement, le support doit vérifier les réservations en cours, paiements, montants dus et documents soumis à conservation légale. Le compte ne sera pas supprimé immédiatement."
                        : "Deletion is permanent. Before processing, support must review active bookings, payments, outstanding balances and records that must be retained by law. Your account will not be deleted immediately."}</p>
                  </div>
                  <button className="secondary profile-security-action" type="button" onClick={() => {
                    setAccountDeletionOpen((open) => !open);
                    setAccountDeletionPhrase("");
                    setAccountDeletionMessage("");
                  }}>
                    {accountDeletionOpen
                      ? t.close
                      : (isArabic ? "متابعة طلب الحذف" : lang === "fr" ? "Continuer la demande" : "Continue deletion request")}
                  </button>
                  {accountDeletionOpen && (
                    <form className="profile-email-change" onSubmit={submitAccountDeletionRequest}>
                      <label htmlFor="profile-delete-confirm">{isArabic ? "اكتب DELETE للتأكيد" : lang === "fr" ? "Saisissez DELETE pour confirmer" : "Type DELETE to confirm"}</label>
                      <input
                        id="profile-delete-confirm"
                        type="text"
                        autoComplete="off"
                        maxLength="6"
                        value={accountDeletionPhrase}
                        disabled={accountDeletionLoading}
                        onChange={(event) => setAccountDeletionPhrase(event.target.value)}
                        required
                      />
                      <button className="secondary profile-security-action" type="submit" disabled={accountDeletionLoading || accountDeletionPhrase.trim() !== "DELETE"}>
                        {accountDeletionLoading
                          ? (isArabic ? "جارٍ إرسال الطلب..." : lang === "fr" ? "Envoi..." : "Submitting...")
                          : (isArabic ? "إرسال طلب الحذف للدعم" : lang === "fr" ? "Envoyer la demande au support" : "Submit deletion request")}
                      </button>
                    </form>
                  )}
                  {accountDeletionMessage && <p className="profile-message" role="status">{accountDeletionMessage}</p>}
                </section>


                </details>
                {profile?.roles?.includes("owner") && (
                  <details className="profile-accordion">
                    <summary className="profile-accordion-summary"><span className="profile-category-icon" aria-hidden="true">◉</span><span><strong>{isArabic ? "الخصوصية" : lang === "fr" ? "Confidentialité" : "Privacy"}</strong><small>{isArabic ? "التحكم في ظهور ملفك العام" : lang === "fr" ? "Visibilité du profil public" : "Public profile visibility"}</small></span><span className="profile-accordion-chevron" aria-hidden="true">⌄</span></summary>
                  <section className="profile-privacy-card" aria-labelledby="profile-privacy-title">
                    <div className="profile-privacy-copy">
                      <span className="profile-completion-eyebrow">{isArabic ? "الخصوصية" : lang === "fr" ? "CONFIDENTIALITÉ" : "PRIVACY"}</span>
                      <h4 id="profile-privacy-title">{isArabic ? "التحكم في ظهور ملفك العام" : lang === "fr" ? "Visibilité de votre profil public" : "Public profile visibility"}</h4>
                      <p>{isArabic ? "إلا فعلتي هاد الاختيار، الناس يقدرو يشوفو معلوماتك العامة والإعلانات المنشورة ديالك. معلومات الاتصال والهوية والحساب البنكي كتبقى خاصة." : lang === "fr" ? "Autorisez les visiteurs à consulter votre profil public et vos annonces. Vos coordonnées, documents d’identité et informations bancaires restent privés." : "Let visitors view your public profile and published listings. Your contact details, identity documents and bank information remain private."}</p>
                    </div>
                    <label className="profile-privacy-toggle">
                      <input
                        type="checkbox"
                        checked={publicProfileEnabled}
                        disabled={privacySaving}
                        onChange={(event) => savePublicProfileVisibility(event.target.checked)}
                      />
                      <span>{privacySaving ? (isArabic ? "كيحفظ..." : lang === "fr" ? "Enregistrement..." : "Saving...") : publicProfileEnabled ? (isArabic ? "الملف ظاهر للعموم" : lang === "fr" ? "Profil public activé" : "Public profile on") : (isArabic ? "الملف مخفي" : lang === "fr" ? "Profil masqué" : "Profile hidden")}</span>
                    </label>
                  </section>
                  </details>
                )}

                <details className="profile-accordion">
                  <summary className="profile-accordion-summary"><span className="profile-category-icon" aria-hidden="true">◔</span><span><strong>{isArabic ? "اكتمال الملف الشخصي" : lang === "fr" ? "Complétude du profil" : "Profile completion"}</strong><small>{isArabic ? "النسبة والمعلومات الناقصة" : lang === "fr" ? "Progression et informations manquantes" : "Progress and missing details"}</small></span><span className="profile-accordion-chevron" aria-hidden="true">⌄</span></summary>
                <section className="profile-completion-card" aria-labelledby="profile-completion-title">
                  <div className="profile-completion-heading">
                    <div>
                      <span className="profile-completion-eyebrow">{isArabic ? "ملفك الشخصي" : lang === "fr" ? "VOTRE PROFIL" : "YOUR PROFILE"}</span>
                      <h4 id="profile-completion-title">{isArabic ? "اكمل ملفك الشخصي" : lang === "fr" ? "Complétez votre profil" : "Complete your profile"}</h4>
                      <p>{isArabic ? "الملف المكتمل كيساعد الملاك والمكترين يتواصلو بثقة." : lang === "fr" ? "Un profil complet aide les propriétaires et les locataires à échanger en confiance." : "A complete profile helps owners and renters connect with confidence."}</p>
                  <small className="profile-role-hint">{isArabic ? "اكتمال المعلومات منفصل عن توثيق الهاتف والهوية والبريد." : lang === "fr" ? "Le profil et les vérifications du compte sont suivis séparément." : "Profile details are counted separately from phone, email and identity verification."}</small>
                    </div>
                    <strong className="profile-completion-value">{profileCompletionPercent}%</strong>
                  </div>
                  <div className="profile-completion-track" role="progressbar" aria-label={isArabic ? "اكتمال الملف الشخصي" : lang === "fr" ? "Profil complété" : "Profile completion"} aria-valuemin="0" aria-valuemax="100" aria-valuenow={profileCompletionPercent}>
                    <span style={{ width: `${profileCompletionPercent}%` }} />
                  </div>
                  <div className="profile-completion-list">
                    {profileCompletionItems.map((item) => (
                      <span className={item.done ? "is-complete" : ""} key={item.key}>
                        <span aria-hidden="true">{item.done ? "✓" : "○"}</span>{item.label}
                      </span>
                    ))}
                  </div>
                  {profileCompletionPercent < 100 && (
                    <button className="secondary profile-completion-action" type="button" onClick={editProfile}>
                      {isArabic ? "اكمل معلوماتك" : lang === "fr" ? "Compléter mes informations" : "Complete my details"}
                      <span aria-hidden="true">→</span>
                    </button>
                  )}
                </section>


                </details>
                <details className="profile-accordion">
                  <summary className="profile-accordion-summary"><span className="profile-category-icon" aria-hidden="true">↗</span><span><strong>{isArabic ? "أرباح المضيف" : lang === "fr" ? "Versements du propriétaire" : "Host payouts"}</strong><small>{isArabic ? "الحساب البنكي واستلام الأرباح" : lang === "fr" ? "Compte bancaire et versements" : "Bank account and payouts"}</small></span><span className="profile-accordion-chevron" aria-hidden="true">⌄</span></summary>
                <section className="payout-bank-card" aria-labelledby="payout-bank-card-title">
                    <div className="payout-bank-card-icon" aria-hidden="true">↗</div>
                    <div className="payout-bank-card-content">
                      <span className="payout-bank-eyebrow">{isArabic ? "حساب المضيف" : lang === "fr" ? "ESPACE HÔTE" : "HOST ACCOUNT"}</span>
                      <h4 id="payout-bank-card-title">{isArabic ? "الحساب البنكي واستلام الأرباح" : lang === "fr" ? "Compte bancaire et versements" : "Bank account & payouts"}</h4>
                      <p>{privateProfileDraft.bank_rib || privateProfileDraft.bank_iban
                        ? (isArabic ? "المعلومات البنكية مسجلة بشكل خاص. يمكنك مراجعتها أو تحديثها في أي وقت." : lang === "fr" ? "Vos coordonnées bancaires sont enregistrées en privé. Vous pouvez les modifier à tout moment." : "Your bank details are saved privately. You can review or update them at any time.")
                        : (isArabic ? "أضف حسابك البنكي باش تكون واجد لاستلام مستحقاتك من LocaHome." : lang === "fr" ? "Ajoutez votre compte bancaire pour préparer la réception de vos revenus LocaHome." : "Add your bank account to get ready to receive your LocaHome payouts.")}</p>
                      <div className="payout-bank-card-footer">
                        <span className={privateProfileDraft.bank_rib || privateProfileDraft.bank_iban ? "payout-bank-status is-saved" : "payout-bank-status"}>
                          <span aria-hidden="true">{privateProfileDraft.bank_rib || privateProfileDraft.bank_iban ? "✓" : "•"}</span>
                          {privateProfileDraft.bank_rib || privateProfileDraft.bank_iban
                            ? (isArabic ? "معلومات مسجلة" : lang === "fr" ? "Coordonnées enregistrées" : "Details saved")
                            : (isArabic ? "لم تتم الإضافة بعد" : lang === "fr" ? "À compléter" : "Not added yet")}
                        </span>
                        <button className="payout-bank-action" type="button" onClick={() => {
                          const bankAccordion = document.getElementById("profile-bank-details")?.closest("details");
                          if (bankAccordion) bankAccordion.open = true;
                          window.requestAnimationFrame(() => {
                            document.getElementById("profile-bank-details")?.scrollIntoView({ behavior: "smooth", block: "center" });
                          });
                        }}>
                          {isArabic ? "إضافة أو تعديل الحساب" : lang === "fr" ? "Ajouter ou modifier" : "Add or manage"}
                          <span aria-hidden="true">→</span>
                        </button>
                      </div>
                    </div>
                  </section>


                </details>
                <details className="profile-accordion">
                  <summary className="profile-accordion-summary"><span className="profile-category-icon" aria-hidden="true">✓</span><span><strong>{isArabic ? "مركز الثقة والتوثيق" : lang === "fr" ? "Centre de confiance" : "Trust and verification center"}</strong><small>{isArabic ? "التوثيق والثقة والتقييمات" : lang === "fr" ? "Vérification, confiance et avis" : "Verification, trust and reviews"}</small></span><span className="profile-accordion-chevron" aria-hidden="true">⌄</span></summary>
                <DashboardTrustCenter
                  userId={userId}
                  t={t}
                  lang={lang}
                  bookingTrustError={[
                    trustDataError,
                    propertyReviewSummaryError
                  ].filter(Boolean).join(" · ")}
                  onCompleteProfile={openProfileEditor}
                />


                </details>
                {profileLoading && <p role="status">{t.loading}</p>}
                {profileMessage && (
                  <p className="profile-message" role="status">{profileMessage}</p>
                )}

                {profileEditing && (
                  <details className="profile-accordion profile-editor-accordion">
                    <summary className="profile-accordion-summary"><span className="profile-category-icon" aria-hidden="true">✎</span><span><strong>{isArabic ? "تعديل معلوماتك" : lang === "fr" ? "Modifier mes informations" : "Edit my information"}</strong><small>{isArabic ? "تعديل البيانات والصور والمعلومات الشخصية" : lang === "fr" ? "Modifier vos données, photos et informations personnelles" : "Update your details, photos and personal information"}</small></span><span className="profile-accordion-chevron" aria-hidden="true">⌄</span></summary>
                  <form
                    className="property-form profile-form"
                    id="profile-editor"
                    onSubmit={saveProfile}
                  >
                    <h3>{t.myProfile}</h3>
                    <label htmlFor="profile-name">{t.profileName} *</label>
                    <input
                      id="profile-name"
                      type="text"
                      autoComplete="name"
                      minLength="2"
                      maxLength="120"
                      required
                      value={profileDraft.full_name}
                      onChange={(e) => setProfileDraft({
                        ...profileDraft,
                        full_name: e.target.value
                      })}
                    />

                    <div className="form-row">
                      <div>
                        <label htmlFor="profile-phone">{t.phone}</label>
                        <input
                          id="profile-phone"
                          type="tel"
                          autoComplete="tel"
                          inputMode="tel"
                          maxLength="40"
                          value={profileDraft.phone}
                          onChange={(e) => setProfileDraft({
                            ...profileDraft,
                            phone: e.target.value
                          })}
                        />
                      </div>
                      <div>
                        <label htmlFor="profile-country">{t.country}</label>
                        <input
                          id="profile-country"
                          type="text"
                          autoComplete="country-name"
                          maxLength="100"
                          value={profileDraft.country}
                          placeholder={t.countryPlaceholder}
                          onChange={(e) => setProfileDraft({
                            ...profileDraft,
                            country: e.target.value
                          })}
                        />
                      </div>
                    </div>

                    <div className="form-row">
                      <div>
                        <label htmlFor="profile-birth-year">{t.birthYear}</label>
                        <input
                          id="profile-birth-year"
                          type="number"
                          min={Math.max(1900, new Date().getFullYear() - 120)}
                          max={new Date().getFullYear() - 18}
                          step="1"
                          inputMode="numeric"
                          placeholder="1998"
                          value={privateProfileDraft.birth_year}
                          onChange={(e) => setPrivateProfileDraft((current) => ({
                            ...current,
                            birth_year: e.target.value,
                            age: e.target.value ? String(new Date().getFullYear() - Number(e.target.value)) : ""
                          }))}
                        />
                        <small className="profile-role-hint" aria-live="polite">
                          {isArabic ? "العمر التقريبي" : lang === "fr" ? "Âge estimé" : "Approximate age"}: {calculatedProfileAge || t.notSet}
                        </small>
                      </div>
                      <div>
                        <label htmlFor="profile-national-id">{t.nationalId}</label>
                        <input
                          id="profile-national-id"
                          type="password"
                          autoComplete="off"
                          maxLength="40"
                          value={privateProfileDraft.national_id_number}
                          onChange={(e) => setPrivateProfileDraft((current) => ({ ...current, national_id_number: e.target.value }))}
                        />
                      </div>
                    </div>
                    {profileDraft.roles.includes("owner") && (
                      <fieldset className="profile-role-list profile-bank-section" id="profile-bank-section">
                        <legend>{t.bankDetailsTitle}</legend>
                        <button className="secondary profile-bank-visibility" type="button"
                          aria-pressed={showBankAccountNumbers}
                          onClick={() => setShowBankAccountNumbers((visible) => !visible)}>
                          {showBankAccountNumbers ? t.hideBankDetails : t.showBankDetails}
                        </button>
                        <p className="profile-role-hint">{t.bankDetailsHint}</p>
                        <div className="form-row">
                          <div>
                            <label htmlFor="profile-bank-holder">{t.bankAccountHolder}</label>
                            <input id="profile-bank-holder" type="text" autoComplete="name" maxLength="120"
                              value={privateProfileDraft.bank_account_holder}
                              onChange={(e) => setPrivateProfileDraft((current) => ({ ...current, bank_account_holder: e.target.value }))} />
                          </div>
                          <div>
                            <label htmlFor="profile-bank-name">{t.bankName}</label>
                            <input id="profile-bank-name" type="text" autoComplete="off" maxLength="120"
                              value={privateProfileDraft.bank_name}
                              onChange={(e) => setPrivateProfileDraft((current) => ({ ...current, bank_name: e.target.value }))} />
                          </div>
                        </div>
                        <div className="form-row">
                          <div>
                            <label htmlFor="profile-bank-country">{t.bankCountry}</label>
                            <input id="profile-bank-country" type="text" autoComplete="country-name" maxLength="80"
                              value={privateProfileDraft.bank_country}
                              onChange={(e) => setPrivateProfileDraft((current) => ({ ...current, bank_country: e.target.value }))} />
                          </div>
                          <div>
                            <label htmlFor="profile-bank-rib">{t.bankRib}</label>
                            <input id="profile-bank-rib" type={showBankAccountNumbers ? "text" : "password"} inputMode="numeric" autoComplete="off" maxLength="32"
                              value={privateProfileDraft.bank_rib}
                              onChange={(e) => setPrivateProfileDraft((current) => ({ ...current, bank_rib: e.target.value }))} />
                          </div>
                        </div>
                        <div className="form-row">
                          <div>
                            <label htmlFor="profile-bank-iban">{t.bankIban}</label>
                            <input id="profile-bank-iban" type={showBankAccountNumbers ? "text" : "password"} autoComplete="off" maxLength="34"
                              value={privateProfileDraft.bank_iban}
                              onChange={(e) => setPrivateProfileDraft((current) => ({ ...current, bank_iban: e.target.value }))} />
                          </div>
                          <div>
                            <label htmlFor="profile-bank-swift">{t.bankSwift}</label>
                            <input id="profile-bank-swift" type={showBankAccountNumbers ? "text" : "password"} autoComplete="off" maxLength="11"
                              value={privateProfileDraft.bank_swift}
                              onChange={(e) => setPrivateProfileDraft((current) => ({ ...current, bank_swift: e.target.value.toUpperCase() }))} />
                          </div>
                        </div>
                      </fieldset>
                    )}
                    <p className="profile-role-hint">{t.privateDetailsNote}</p>

                    <section className="profile-cover-editor">
                      <div className="profile-cover-preview" style={{ backgroundImage: (coverPreviewUrl || profileDraft.cover_url) ? `url("${coverPreviewUrl || profileDraft.cover_url}")` : "none" }}>
                        {!(coverPreviewUrl || profileDraft.cover_url) && <span>{isArabic ? "أضف صورة غلاف لحسابك" : lang === "fr" ? "Ajoutez une photo de couverture" : "Add a profile cover photo"}</span>}
                      </div>
                      <div className="profile-cover-controls">
                        <label htmlFor="profile-cover-file">{isArabic ? "صورة الغلاف" : lang === "fr" ? "Photo de couverture" : "Cover photo"}</label>
                        <input id="profile-cover-file" type="file" accept="image/jpeg,image/png,image/webp" disabled={profileSaving} onChange={handleCoverFileChange} />
                        {(coverPreviewUrl || profileDraft.cover_url) && <button className="secondary" type="button" disabled={profileSaving} onClick={removeCoverPhoto}>{isArabic ? "حذف الغلاف" : lang === "fr" ? "Supprimer la couverture" : "Remove cover"}</button>}
                        <small className="profile-role-hint">{isArabic ? "JPG أو PNG أو WebP، حتى 10 ميغابايت." : "JPG, PNG or WebP · 10 MB max"}</small>
                      </div>
                    </section>
                    <div className="form-row">
                      <div>
                        <label htmlFor="profile-occupation">{isArabic ? "المهنة أو النشاط" : lang === "fr" ? "Profession ou activité" : "Occupation"}</label>
                        <input id="profile-occupation" type="text" maxLength="100" value={profileDraft.occupation} onChange={(e) => setProfileDraft((current) => ({ ...current, occupation: e.target.value }))} />
                      </div>
                      <div>
                        <label htmlFor="profile-languages">{isArabic ? "اللغات التي تتحدثها" : lang === "fr" ? "Langues parlées" : "Languages spoken"}</label>
                        <input id="profile-languages" type="text" maxLength="160" placeholder="العربية, Français, English" value={profileDraft.languages} onChange={(e) => setProfileDraft((current) => ({ ...current, languages: e.target.value }))} />
                      </div>
                    </div>
                    <label htmlFor="profile-about-me">{isArabic ? "نبذة عني" : lang === "fr" ? "À propos de moi" : lang === "es" ? "Sobre mí" : lang === "it" ? "Su di me" : lang === "de" ? "Über mich" : "About me"}</label>
                    <textarea
                      id="profile-about-me"
                      rows={4}
                      maxLength={500}
                      value={profileDraft.about_me}
                      placeholder={isArabic ? "عرّف بنفسك باختصار..." : lang === "fr" ? "Présentez-vous en quelques mots..." : lang === "es" ? "Preséntate en pocas palabras..." : lang === "it" ? "Presentati in poche parole..." : lang === "de" ? "Stellen Sie sich kurz vor..." : "Introduce yourself in a few words..."}
                      onChange={(e) => setProfileDraft((current) => ({ ...current, about_me: e.target.value }))}
                    />
                    <small className="profile-role-hint">{profileDraft.about_me.length}/500 · {isArabic ? "ستظهر هذه النبذة في ملفك العام." : lang === "fr" ? "Cette présentation sera visible sur votre profil public." : lang === "es" ? "Esta presentación aparecerá en tu perfil público." : lang === "it" ? "Questa presentazione apparirà sul tuo profilo pubblico." : lang === "de" ? "Diese Beschreibung erscheint in Ihrem öffentlichen Profil." : "This introduction will appear on your public profile."}</small>

                    <label htmlFor="profile-city">{t.city}</label>
                    <input
                      id="profile-city"
                      type="text"
                      autoComplete="address-level2"
                      maxLength="120"
                      value={profileDraft.city}
                      onChange={(e) => setProfileDraft({
                        ...profileDraft,
                        city: e.target.value
                      })}
                    />

                    <div className="avatar-edit-row">
                      <UserAvatar
                        url={avatarPreviewUrl || profileDraft.avatar_url}
                        name={profileDraft.full_name || user.email}
                        className="avatar-edit-preview"
                        unknownLabel={t.profile}
                      />
                      <div className="avatar-edit-controls">
                        <label htmlFor="profile-avatar-file">{t.choosePhoto}</label>
                        <input
                          id="profile-avatar-file"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={profileSaving}
                          onChange={handleAvatarFileChange}
                        />
                        {(avatarPreviewUrl || profileDraft.avatar_url) && (
                          <button
                            className="secondary"
                            type="button"
                            disabled={profileSaving}
                            onClick={removeAvatarPhoto}
                          >
                            {t.removeAvatar}
                          </button>
                        )}
                      </div>
                    </div>
                    <label htmlFor="profile-avatar">{t.avatarUrl}</label>
                    <input
                      id="profile-avatar"
                      type="url"
                      maxLength="2048"
                      value={profileDraft.avatar_url}
                      onChange={(e) => setProfileDraft({
                        ...profileDraft,
                        avatar_url: e.target.value
                      })}
                    />

                    <fieldset className="profile-role-list">
                      <legend>{t.selectedRoles}</legend>
                      <p className="profile-role-hint">
                        {t.profileRoleHint}
                      </p>
                      <div className="profile-role-options">
                        {(profile?.identity_verified_at && profile?.verified_at && profile?.roles?.includes("owner") ? ["owner"] : profileRoles).map((role) => (
                          <label className="profile-role-option" key={role}>
                            <input
                              type="radio"
                              name="locahome-account-role"
                              value={role}
                              checked={profileDraft.roles.includes(role)}
                              onChange={() => setProfileDraft((current) => ({
                                ...current,
                                roles: [role]
                              }))}
                            />
                            <span>
                              <strong>{t.roleNames[role]}</strong>
                              <small>{t.roleSummaries[role]}</small>
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>

                    <div className="profile-form-actions">
                      <button className="primary" type="submit" disabled={profileSaving}>
                        {profileSaving ? t.savingProfile : t.saveProfile}
                      </button>
                      <button
                        className="secondary"
                        type="button"
                        disabled={profileSaving}
                        onClick={cancelProfileEdit}
                      >
                        {t.close}
                      </button>
                    </div>
                  </form>
                  </details>
                )}
              </section>
    );
  }

  async function saveProfile(e) {
    e.preventDefault();
    if (!user || !supabase) return;

    const approvedHost = Boolean(profile?.verified_at && profile?.roles?.includes("owner"));
    const selectedRoles = approvedHost ? ["owner"] : profileDraft.roles;
    const normalizedFullName = profileDraft.full_name.trim().replace(/\s+/g, " ");
    if (normalizedFullName.length < 2 || normalizedFullName.length > 120) {
      setProfileMessage(t.profileSaveError + (isArabic ? "الاسم الكامل مطلوب (من حرفين إلى 120)." : lang === "fr" ? "Le nom complet est obligatoire (2 à 120 caractères)." : "Full name is required (2–120 characters)."));
      return;
    }
    const normalizedPhone = profileDraft.phone.trim();
    if (normalizedPhone) {
      const phoneDigits = normalizedPhone.replace(/[\s().-]/g, "");
      if (!/^\+?[0-9]{7,15}$/.test(phoneDigits)) {
        setProfileMessage(t.profileSaveError + (isArabic ? "رقم الهاتف غير صالح. أدخل من 7 إلى 15 رقماً مع رمز الدولة عند الحاجة." : lang === "fr" ? "Numéro invalide. Saisissez 7 à 15 chiffres, avec l’indicatif si nécessaire." : "Invalid phone number. Enter 7–15 digits, with the country code when needed."));
        return;
      }
    }
    if (selectedRoles.length !== 1 || (!approvedHost && !profileRoles.includes(selectedRoles[0]))) {
      setProfileMessage(t.rolesRequired);
      return;
    }

    const avatarUrl = profileDraft.avatar_url.trim();
    if (avatarUrl) {
      try {
        const parsedUrl = new URL(avatarUrl);
        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          setProfileMessage(t.invalidAvatar);
          return;
        }
      } catch {
        setProfileMessage(t.invalidAvatar);
        return;
      }
    }

    // Validate private profile data before writing the public profile.
    // This prevents a rejected birth year or bank detail from leaving a partial save.
    const birthYearInput = privateProfileDraft.birth_year.trim();
    const birthYearValue = birthYearInput === "" ? null : Number(birthYearInput);
    const ageValue = birthYearValue === null ? null : new Date().getFullYear() - birthYearValue;
    if (birthYearValue !== null && (
      !Number.isInteger(birthYearValue)
      || birthYearValue < Math.max(1900, new Date().getFullYear() - 120)
      || ageValue < 18
    )) {
      setProfileMessage(t.profileSaveError + t.ageRangeValidation);
      return;
    }

    const earlyRib = privateProfileDraft.bank_rib.replace(/\s+/g, "");
    const earlyIban = privateProfileDraft.bank_iban.replace(/\s+/g, "").toUpperCase();
    const earlySwift = privateProfileDraft.bank_swift.replace(/\s+/g, "").toUpperCase();
    const earlyBankFieldsEntered = [
      privateProfileDraft.bank_account_holder,
      privateProfileDraft.bank_name,
      privateProfileDraft.bank_country,
      earlyRib,
      earlyIban,
      earlySwift
    ].some((value) => String(value || "").trim());
    if (earlyBankFieldsEntered && (
      !privateProfileDraft.bank_account_holder.trim()
      || !privateProfileDraft.bank_name.trim()
      || !privateProfileDraft.bank_country.trim()
      || (!earlyRib && !earlyIban)
    )) {
      setProfileMessage(t.profileSaveError + t.bankDetailsIncomplete);
      return;
    }
    if (earlyRib && !/^\d{24}$/.test(earlyRib)) {
      setProfileMessage(t.profileSaveError + t.invalidMoroccanRib);
      return;
    }
    const earlyIbanValid = (value) => {
      if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(value)) return false;
      const rearranged = value.slice(4) + value.slice(0, 4);
      let remainder = 0;
      for (const character of rearranged) {
        const expanded = /[A-Z]/.test(character)
          ? String(character.charCodeAt(0) - 55)
          : character;
        for (const digit of expanded) remainder = (remainder * 10 + Number(digit)) % 97;
      }
      return remainder === 1;
    };
    if (earlyIban && !earlyIbanValid(earlyIban)) {
      setProfileMessage(t.profileSaveError + t.invalidIban);
      return;
    }
    if (earlySwift && !/^[A-Z0-9]{8}([A-Z0-9]{3})?$/.test(earlySwift)) {
      setProfileMessage(t.profileSaveError + t.invalidSwift);
      return;
    }

    setProfileSaving(true);
    setProfileMessage("");

    let uploadedAvatarPath = null;
    let uploadedCoverPath = null;
    let avatarUploadPending = false;
    let coverUploadPending = false;
    let profileCommitted = false;

    try {
      let savedAvatarUrl = avatarUrl || null;
      let savedCoverUrl = profileDraft.cover_url.trim() || null;
      if (coverFile) {
        coverUploadPending = true;
        const uploadedCover = await uploadMediaPhoto(supabase, user.id, "covers", coverFile, t.unsupportedImage);
        uploadedCoverPath = uploadedCover.objectPath;
        savedCoverUrl = uploadedCover.publicUrl;
        coverUploadPending = false;
      }
      if (avatarFile) {
        avatarUploadPending = true;
        const uploadedAvatar = await uploadMediaPhoto(
          supabase,
          user.id,
          "avatars",
          avatarFile,
          t.unsupportedImage
        );
        uploadedAvatarPath = uploadedAvatar.objectPath;
        savedAvatarUrl = uploadedAvatar.publicUrl;
        avatarUploadPending = false;
      }

      const profileUpdate = {
        id: user.id,
        full_name: normalizedFullName,
        phone: profileDraft.phone.trim() || null,
        country: profileDraft.country.trim(),
        city: profileDraft.city.trim() || null,
        avatar_url: savedAvatarUrl,
        cover_url: savedCoverUrl,
        about_me: profileDraft.about_me.trim() || null,
        occupation: profileDraft.occupation.trim() || null,
        languages: profileDraft.languages.split(",").map((value) => value.trim()).filter(Boolean).slice(0, 10),
        roles: approvedHost ? ["owner"] : [...new Set(selectedRoles.filter((role) => profileRoles.includes(role)))]
      };

      const { data, error } = await supabase
        .from("profiles")
        .upsert(profileUpdate, { onConflict: "id" })
        .select("id, full_name, phone, country, city, avatar_url, cover_url, about_me, occupation, languages, roles, verified_at, identity_verified_at")
        .single();

      if (error) throw error;
      // Once the public profile points to the uploaded image, never delete that
      // object in the catch handler if a later private-details save fails.
      profileCommitted = true;

      const birthYear = privateProfileDraft.birth_year === "" ? null : Number(privateProfileDraft.birth_year);
      const calculatedAge = birthYear === null ? null : new Date().getFullYear() - birthYear;
      const normalizedRib = privateProfileDraft.bank_rib.replace(/\s+/g, "");
      const normalizedIban = privateProfileDraft.bank_iban.replace(/\s+/g, "").toUpperCase();
      const normalizedSwift = privateProfileDraft.bank_swift.replace(/\s+/g, "").toUpperCase();
      const bankFieldsEntered = [
        privateProfileDraft.bank_account_holder,
        privateProfileDraft.bank_name,
        privateProfileDraft.bank_country,
        normalizedRib,
        normalizedIban,
        normalizedSwift
      ].some((value) => String(value || "").trim());
      if (bankFieldsEntered && (
        !privateProfileDraft.bank_account_holder.trim()
        || !privateProfileDraft.bank_name.trim()
        || !privateProfileDraft.bank_country.trim()
        || (!normalizedRib && !normalizedIban)
      )) {
        throw new Error(t.bankDetailsIncomplete);
      }
      if (normalizedRib && !/^\d{24}$/.test(normalizedRib)) {
        throw new Error(t.invalidMoroccanRib);
      }
      const isValidIban = (value) => {
        if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(value)) return false;
        const rearranged = value.slice(4) + value.slice(0, 4);
        let remainder = 0;
        for (const character of rearranged) {
          const expanded = /[A-Z]/.test(character)
            ? String(character.charCodeAt(0) - 55)
            : character;
          for (const digit of expanded) {
            remainder = (remainder * 10 + Number(digit)) % 97;
          }
        }
        return remainder === 1;
      };
      if (normalizedIban && !isValidIban(normalizedIban)) {
        throw new Error(t.invalidIban);
      }
      if (normalizedSwift && !/^[A-Z0-9]{8}([A-Z0-9]{3})?$/.test(normalizedSwift)) {
        throw new Error(t.invalidSwift);
      }
      const privateDetails = {
        user_id: user.id,
        birth_year: birthYear,
        // Keep the legacy age value in sync for existing verification checks.
        age: calculatedAge,
        national_id_number: privateProfileDraft.national_id_number.trim() || null,
        bank_account_holder: privateProfileDraft.bank_account_holder.trim() || null,
        bank_name: privateProfileDraft.bank_name.trim() || null,
        bank_country: privateProfileDraft.bank_country.trim() || null,
        bank_rib: normalizedRib || null,
        bank_iban: normalizedIban || null,
        bank_swift: normalizedSwift || null,
        updated_at: new Date().toISOString()
      };
      if (birthYear !== null && (
        !Number.isInteger(birthYear)
        || birthYear < Math.max(1900, new Date().getFullYear() - 120)
        || calculatedAge < 18
      )) {
        throw new Error(t.ageRangeValidation);
      }
      const { error: privateSaveError } = await supabase
        .from("profile_private_details")
        .upsert(privateDetails, { onConflict: "user_id" });
      if (privateSaveError) throw privateSaveError;

      const savedProfile = normalizeProfile(data);
      setProfile(savedProfile);
      setProfileDraft(savedProfile);
      setProfileEditing(false);
      setShowBankAccountNumbers(false);
      clearAvatarPreview();
      clearCoverPreview();
      setAvatarFile(null);
      setCoverFile(null);

      const oldAvatarPath = getManagedPhotoPath(profile?.avatar_url, user.id);
      const avatarChanged = (profile?.avatar_url || null) !== savedProfile.avatar_url;
      if (oldAvatarPath && avatarChanged && oldAvatarPath !== uploadedAvatarPath) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from(MEDIA_BUCKET)
            .remove([oldAvatarPath]);
          setProfileMessage(cleanupError
            ? t.avatarCleanupWarning + cleanupError.message
            : t.profileSaved);
        } catch (cleanupError) {
          setProfileMessage(t.avatarCleanupWarning + cleanupError.message);
        }
      } else {
        setProfileMessage(t.profileSaved);
      }
      const oldCoverPath = getManagedPhotoPath(profile?.cover_url, user.id);
      const coverChanged = (profile?.cover_url || null) !== savedProfile.cover_url;
      if (oldCoverPath && coverChanged && oldCoverPath !== uploadedCoverPath) {
        const { error: cleanupError } = await supabase.storage.from(MEDIA_BUCKET).remove([oldCoverPath]);
        if (cleanupError) setProfileMessage(t.avatarCleanupWarning + cleanupError.message);
      }
    } catch (error) {
      let message = (avatarUploadPending || coverUploadPending)
        ? t.photoUploadError + error.message
        : t.profileSaveError + error.message;
      if (uploadedCoverPath && !profileCommitted) {
        try {
          const { error: cleanupError } = await supabase.storage.from(MEDIA_BUCKET).remove([uploadedCoverPath]);
          if (cleanupError) message += ` ${t.photoCleanupWarning}${cleanupError.message}`;
        } catch (cleanupError) { message += ` ${t.photoCleanupWarning}${cleanupError.message}`; }
      }
      if (uploadedAvatarPath && !profileCommitted) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from(MEDIA_BUCKET)
            .remove([uploadedAvatarPath]);
          if (cleanupError) {
            message += ` ${t.photoCleanupWarning}${cleanupError.message}`;
          }
        } catch (cleanupError) {
          message += ` ${t.photoCleanupWarning}${cleanupError.message}`;
        }
      }
      setProfileMessage(message);
    } finally {
      setProfileSaving(false);
    }
  }

  async function openConversation(property) {
    if (!requireLogin()) return;

    if (!property.owner_id) {
      setContactError(t.ownerUnavailable);
      return;
    }

    if (property.owner_id === user.id) {
      setContactError(t.ownProperty);
      return;
    }

    if (!supabase) {
      setContactError(t.demoMode);
      return;
    }

    const [participantOneId, participantTwoId] = [user.id, property.owner_id].sort();
    setConversationOpening(true);
    setContactError("");

    try {
      const findConversation = () => supabase
        .from("conversations")
        .select("id, property_id, participant_one_id, participant_two_id, created_at, updated_at")
        .eq("property_id", property.id)
        .eq("participant_one_id", participantOneId)
        .eq("participant_two_id", participantTwoId)
        .maybeSingle();

      let { data: conversation, error } = await findConversation();
      if (error) throw error;

      if (!conversation) {
        const result = await supabase
          .from("conversations")
          .insert({
            property_id: property.id,
            participant_one_id: participantOneId,
            participant_two_id: participantTwoId
          })
          .select("id, property_id, participant_one_id, participant_two_id, created_at, updated_at")
          .single();

        if (result.error?.code === "23505") {
          const existing = await findConversation();
          if (existing.error) throw existing.error;
          conversation = existing.data;
        } else if (result.error) {
          throw result.error;
        } else {
          conversation = result.data;
        }
      }

      if (!conversation) {
        throw new Error("Supabase returned no conversation after insert.");
      }

      setConversations((current) => [
        conversation,
        ...current.filter((item) => item.id !== conversation.id)
      ]);
      setSelectedConversationId(conversation.id);
      setMessageText("");
      setContactError("");
      let ownerProfile = null;
      try {
        const { data: participants } = await supabase.rpc("get_my_conversation_participant_profiles");
        ownerProfile = (participants || []).find((item) => item.conversation_id === conversation.id && item.user_id === property.owner_id) || null;
        if (ownerProfile) {
          setConversationProfiles((current) => ({ ...current, [conversation.id]: ownerProfile }));
        }
      } catch (profileError) {
        console.warn("Could not load owner preview profile:", profileError);
      }
      setContactPreview({ property, conversationId: conversation.id, ownerProfile });
    } catch (error) {
      setContactError(t.conversationCreateError + error.message);
    } finally {
      setConversationOpening(false);
    }
  }

  async function requestRentalBooking({
    propertyId,
    checkIn,
    checkOut,
    message: requestMessage
  }) {
    if (!requireLogin()) throw new Error(t.bookingLoginRequired);
    if (!supabase) throw new Error(t.bookingRequestError + t.demoMode);

    const { data: identityProfile, error: identityError } = await supabase
      .from("profiles")
      .select("identity_verified_at")
      .eq("id", user.id)
      .maybeSingle();
    if (identityError) throw identityError;
    if (!identityProfile?.identity_verified_at) throw new Error("identity_verification_required");

    const { data, error } = await supabase.rpc("request_rental_booking", {
      p_property_id: propertyId,
      p_check_in: checkIn,
      p_check_out: checkOut,
      p_message: requestMessage || null
    });
    if (error) throw error;

    setBookingRefreshTick((current) => current + 1);
    setNotificationRefreshTick((current) => current + 1);
    setOccupancyRefreshTick((current) => current + 1);
    return Array.isArray(data) ? data[0] : data;
  }

  async function manageRentalBooking(booking, action) {
    if (!user || !supabase) return;
    if (action === "cancel") {
      const confirmation = booking.status === "pending"
        ? t.cancelBookingRequestConfirm
        : t.cancelBookingConfirm;
      if (!window.confirm(confirmation)) return;
    }

    setBookingActionLoadingId(booking.id);
    setBookingActionErrors((current) => ({
      ...current,
      [booking.id]: ""
    }));
    try {
      const { error } = await supabase.rpc("manage_rental_booking", {
        p_booking_id: booking.id,
        p_action: action
      });
      if (error) throw error;

      setBookingRefreshTick((current) => current + 1);
      setNotificationRefreshTick((current) => current + 1);
      setOccupancyRefreshTick((current) => current + 1);
    } catch (error) {
      const message = error.code === "23P01"
        ? t.bookingConflict
        : t.bookingActionError + error.message;
      setBookingActionErrors((current) => ({
        ...current,
        [booking.id]: message
      }));
    } finally {
      setBookingActionLoadingId(null);
    }
  }

  async function openBookingConversation(booking) {
    if (!requireLogin() || !supabase) return;

    try {
      let conversation = conversations.find(
        (item) => item.id === booking.conversation_id
      );
      if (!conversation) {
        const { data, error } = await supabase
          .from("conversations")
          .select("id, property_id, participant_one_id, participant_two_id, created_at, updated_at")
          .eq("id", booking.conversation_id)
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("Conversation is no longer available.");
        conversation = data;
      }

      setConversations((current) => [
        conversation,
        ...current.filter((item) => item.id !== conversation.id)
      ]);
      setSelectedConversationId(conversation.id);
      openDashboardPage("manage-messages", "messages");
    } catch (error) {
      setMessageError(t.conversationCreateError + error.message);
    }
  }

  async function sendMessage(e) {
    e.preventDefault();
    if (!user || !supabase || !selectedConversationId) return;

    const body = messageText.trim();
    if (!body) return;

    setMessageSending(true);
    setMessageError("");

    try {
      const { data, error } = await supabase
        .from("messages")
        .insert({
          conversation_id: selectedConversationId,
          sender_id: user.id,
          body
        })
        .select("id, conversation_id, sender_id, body, created_at, read_at")
        .single();

      if (error) throw error;

      setMessages((current) => (
        current.some((item) => item.id === data.id)
          ? current
          : [...current, data]
      ));
      setMessageText("");
      setMessageRefreshTick((current) => current + 1);
    } catch (error) {
      setMessageError(t.messageSendError + error.message);
    } finally {
      setMessageSending(false);
    }
  }

  async function markNotificationAsRead(notification) {
    if (!user || !supabase || notification.read_at) return Boolean(notification.read_at);

    setNotificationsUpdating(true);
    setNotificationsError("");
    try {
      const { data, error } = await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", notification.id)
        .eq("recipient_id", user.id)
        .is("read_at", null)
        .select("id, read_at")
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Notification is no longer unread or available.");

      setNotifications((current) => current.map((item) => (
        item.id === data.id ? { ...item, read_at: data.read_at } : item
      )));
      setNotificationUnreadCount((current) => Math.max(0, current - 1));
      return true;
    } catch (error) {
      setNotificationsError(t.notificationsUpdateError + error.message);
      return false;
    } finally {
      setNotificationsUpdating(false);
    }
  }

  async function markAllNotificationsAsRead() {
    if (!user || !supabase || notificationUnreadCount === 0) return;

    setNotificationsUpdating(true);
    setNotificationsError("");
    const readAt = new Date().toISOString();
    try {
      const { data, error } = await supabase
        .from("notifications")
        .update({ read_at: readAt })
        .eq("recipient_id", user.id)
        .is("read_at", null)
        .select("id, read_at");

      if (error) throw error;
      if (!data?.length) {
        throw new Error("No unread notifications were updated.");
      }

      const updatedIds = new Set(data.map((item) => item.id));
      setNotifications((current) => current.map((item) => (
        updatedIds.has(item.id) ? { ...item, read_at: item.read_at || readAt } : item
      )));
      setNotificationUnreadCount((current) => Math.max(0, current - data.length));
    } catch (error) {
      setNotificationsError(t.notificationsUpdateError + error.message);
    } finally {
      setNotificationsUpdating(false);
    }
  }

  async function openMessageNotification(notification) {
    if (!user || !supabase) return;

    setNotificationsError("");
    try {
      let conversation = conversations.find(
        (item) => item.id === notification.conversation_id
      );

      if (!conversation) {
        const { data, error } = await supabase
          .from("conversations")
          .select("id, property_id, participant_one_id, participant_two_id, created_at, updated_at")
          .eq("id", notification.conversation_id)
          .maybeSingle();

        if (error) throw error;
        if (!data) throw new Error("Conversation is no longer available.");
        conversation = data;
        setConversations((current) => [
          conversation,
          ...current.filter((item) => item.id !== conversation.id)
        ]);
      }

      setNotificationPanelOpen(false);
      await markNotificationAsRead(notification);
      setSelectedConversationId(conversation.id);
      setMessageError("");
      openDashboardPage("manage-messages", "messages");
    } catch (error) {
      setNotificationsError(t.notificationOpenError + error.message);
    }
  }

  async function openBookingNotification(notification) {
    if (!user || !supabase) return;

    if (notification.hotel_waitlist_request_id) {
      setNotificationsError("");
      try {
        const { data, error } = await supabase
          .from("hotel_waitlist_requests")
          .select("id, hotel_id, status")
          .eq("id", notification.hotel_waitlist_request_id)
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("Hotel waitlist request is no longer available.");
        await markNotificationAsRead(notification);
        setNotificationPanelOpen(false);
        setAppView("hotels");
        navigateToHome("#hotels");
      } catch (error) {
        setNotificationsError(t.notificationOpenError + error.message);
      }
      return;
    }

    if (notification.hotel_booking_id) {
      setNotificationsError("");
      try {
        const { data, error } = await supabase
          .from("hotel_bookings")
          .select("id, hotel_id, guest_id")
          .eq("id", notification.hotel_booking_id)
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("Hotel booking is no longer available.");
        setFocusedHotelId(data.hotel_id);
        const markedRead = await markNotificationAsRead(notification);
        setNotificationPanelOpen(!markedRead);
        if (data.guest_id === user.id) {
          openDashboardPage("manage-bookings", "bookings");
        } else {
          openDashboardPage("manage-reservations", "reservations");
        }
      } catch (error) {
        setNotificationsError(t.notificationOpenError + error.message);
      }
      return;
    }

    if (!notification.booking_id) return;
    setNotificationsError("");
    try {
      let booking = [...tenantBookings, ...ownerBookings].find(
        (item) => String(item.id) === String(notification.booking_id)
      );
      if (!booking) {
        const { data, error } = await supabase
          .from("rental_bookings")
          .select("id, property_id, tenant_id, conversation_id")
          .eq("id", notification.booking_id)
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("Booking is no longer available.");
        booking = data;
      }

      // Determine the destination from the property's actual owner, not only
      // from ownerBookings which may still be loading when a notification is tapped.
      let propertyOwnerId = null;
      if (booking.property_id) {
        const { data: propertyOwner, error: propertyOwnerError } = await supabase
          .from("properties")
          .select("owner_id")
          .eq("id", booking.property_id)
          .maybeSingle();
        if (propertyOwnerError) throw propertyOwnerError;
        propertyOwnerId = propertyOwner?.owner_id || null;
      }

      const isOwnerBooking = propertyOwnerId === user.id
        || ownerBookings.some((item) => String(item.id) === String(notification.booking_id))
        || notification.notification_type === "booking_request";

      setFocusedBookingId(String(notification.booking_id));
      setBookingRefreshTick((current) => current + 1);
      setNotificationPanelOpen(false);
      await markNotificationAsRead(notification);

      // Always route through the mounted dashboard page. Do not navigate to a
      // hash target that may not exist on the currently selected page.
      openDashboardPage(
        isOwnerBooking ? "manage-reservations" : "manage-bookings",
        isOwnerBooking ? "reservations" : "bookings"
      );
      window.setTimeout(() => {
        document.getElementById(`booking-${booking.id}`)?.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });
      }, 320);
    } catch (error) {
      setNotificationsError(t.notificationOpenError + error.message);
    }
  }

  const toggleFavorite = (id, entityType = "property") => {
    if (id === null || id === undefined || String(id).trim() === "") return;
    const normalizedId = String(id);
    const normalizedType = entityType === "hotel" ? "hotel" : "property";
    const storageKey = user?.id
      ? `locahome_favorites_user_${user.id}`
      : "locahome_favorites";
    let current = favorites.map(String);
    try {
      const storedValue = localStorage.getItem(storageKey)
        ?? (!user?.id ? localStorage.getItem("myhabitra_favorites") : null);
      if (storedValue !== null) {
        const stored = JSON.parse(storedValue);
        if (Array.isArray(stored)) {
          current = [...new Set(stored.filter((value) => value !== null && value !== undefined && String(value).trim() !== "").map(String))];
        }
      }
    } catch { /* Keep the in-memory favorites if local data is malformed. */ }
    const removing = current.includes(normalizedId);
    const next = removing ? current.filter((item) => item !== normalizedId) : [...current, normalizedId];
    localStorage.setItem(storageKey, JSON.stringify(next));
    setFavorites(next);
    if (user?.id && supabase) {
      const request = removing
        ? supabase.from("user_favorites").delete().eq("user_id", user.id).eq("entity_type", normalizedType).eq("entity_id", normalizedId)
        : supabase.from("user_favorites").insert({ user_id: user.id, entity_type: normalizedType, entity_id: normalizedId });
      request.then(({ error }) => {
        if (error && error.code !== "23505") console.warn("Favorite sync failed:", error.message);
      });
    }
  };

  function openFavorites() {
    setShowFavorites(true);
    setAppView("explore");
    setSearch("");
    setFilter("All");
    setAdvancedFilters(defaultSearchFilters);
    setMobileNavOpen(false);
    navigateToHome("#properties");
  }

  const marketCurrency = getCurrencyForCountry(profile?.country);
  useEffect(() => {
    const nextCurrency = getCurrencyForCountry(profile?.country);
    setHeroCurrency(nextCurrency);
    setAssistantBudgetCurrency(nextCurrency);
    setAssistantEstimate((current) => ({ ...current, currency: nextCurrency }));
  }, [profile?.country]);
  const formatPrice = (price, currency = marketCurrency) => {
    const displayCurrency = SUPPORTED_CURRENCIES.includes(currency)
      ? currency
      : marketCurrency;

    return new Intl.NumberFormat(
      ({ fr:"fr-FR", en:"en-US", ar:"ar-MA", de:"de-DE", es:"es-ES", it:"it-IT" })[lang] || "fr-FR",
      { style: "currency", currency: displayCurrency, maximumFractionDigits: 0 }
    ).format(Number(price) || 0);
  };

  function appendAssistantMessage(role, text, content = {}) {
    setAssistantMessages((current) => [
      ...current,
      {
        id: `${Date.now()}-${Math.random()}`,
        role,
        text,
        created_at: new Date().toISOString(),
        ...content
      }
    ]);
  }

  function beginAssistantTask(task, promptText = null) {
    const prompts = {
      budget: t.aiBudgetPrompt,
      city: t.aiCityPrompt,
      compare: t.aiComparePrompt,
      estimate: t.aiEstimatePrompt,
      procedures: t.aiProcedurePrompt
    };
    const instructions = {
      budget: t.aiBudgetInstruction,
      city: t.aiCityInstruction,
      compare: t.aiCompareInstruction,
      estimate: t.aiEstimateInstruction
    };

    appendAssistantMessage("user", promptText || prompts[task]);

    if (task === "procedures") {
      setAssistantTask(null);
      appendAssistantMessage("assistant", t.aiProcedureResponse);
      return;
    }

    if (task === "budget") {
      if (!promptText) {
        setAssistantBudget("");
        setAssistantBudgetCity("");
        setAssistantBudgetCurrency(marketCurrency);
      }
    } else if (task === "city") {
      if (!promptText) setAssistantCity("");
    } else if (task === "compare") {
      setComparisonSelection([]);
    } else if (task === "estimate") {
      setAssistantEstimate({
        city: "",
        purpose: "Rent",
        rentalPeriod: "monthly",
        propertyType: "All",
        area: "",
        currency: marketCurrency
      });
    }

    setAssistantTask(task);
    appendAssistantMessage("assistant", instructions[task]);
  }

  async function searchAssistantBudget(event) {
    event.preventDefault();
    const budget = Number(assistantBudget);
    if (!Number.isFinite(budget) || budget <= 0) {
      appendAssistantMessage("assistant", t.aiBudgetInvalid);
      return;
    }
    if (!supabase) {
      appendAssistantMessage("assistant", t.aiDataUnavailable);
      return;
    }

    setAssistantBusy(true);
    try {
      let query = supabase
        .from("properties")
        .select(PROPERTY_SELECT_FIELDS)
        .is("owner_archived_at", null)
        .eq("moderation_status", "published")
        .eq("type", "Rent")
        .eq("currency", assistantBudgetCurrency)
        .lte("price", budget)
        .order("price", { ascending: true })
        .limit(12);

      if (assistantBudgetCity.trim()) {
        const cityPattern = assistantBudgetCity.trim().replace(/[%_]/g, "\\$&");
        query = query.ilike("city", `%${cityPattern}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      const matches = data || [];
      setAssistantTask(null);
      appendAssistantMessage(
        "assistant",
        matches.length
          ? t.aiBudgetResults + matches.length
          : t.aiNoBudgetMatches,
        { properties: matches }
      );
    } catch (error) {
      appendAssistantMessage("assistant", t.aiSearchError + error.message);
    } finally {
      setAssistantBusy(false);
    }
  }

  async function searchAssistantCity(event) {
    event.preventDefault();
    const city = assistantCity.trim();
    if (!city) {
      appendAssistantMessage("assistant", t.aiCityRequired);
      return;
    }
    if (!supabase) {
      appendAssistantMessage("assistant", t.aiDataUnavailable);
      return;
    }

    setAssistantBusy(true);
    try {
      const safeCityPattern = `%${city.replace(/[%_]/g, "\\$&")}%`;
      const { data, error } = await supabase
        .from("properties")
        .select(PROPERTY_SELECT_FIELDS)
        .is("owner_archived_at", null)
        .eq("moderation_status", "published")
        .eq("type", "Rent")
        .ilike("city", safeCityPattern)
        .order("created_at", { ascending: false })
        .limit(12);

      if (error) throw error;
      const matches = data || [];
      setAssistantTask(null);
      appendAssistantMessage(
        "assistant",
        matches.length
          ? `${t.aiCityResults}${matches.length}`
          : t.aiNoCityMatches,
        { properties: matches }
      );
    } catch (error) {
      appendAssistantMessage("assistant", t.aiSearchError + error.message);
    } finally {
      setAssistantBusy(false);
    }
  }

  function compareAssistantProperties(event) {
    event.preventDefault();
    if (!supabase) {
      appendAssistantMessage("assistant", t.aiDataUnavailable);
      return;
    }
    if (comparisonSelection.length < 2) {
      appendAssistantMessage("assistant", t.aiNeedTwoProperties);
      return;
    }

    const selectedProperties = liveProperties.filter((property) =>
      property.type === "Rent" && comparisonSelection.includes(String(property.id))
    );
    if (selectedProperties.length < 2) {
      appendAssistantMessage("assistant", t.aiNoLiveListings);
      return;
    }

    setAssistantTask(null);
    appendAssistantMessage("assistant", t.aiCompareResults, {
      comparison: selectedProperties
    });
  }

  async function estimateAssistantPrice(event) {
    event.preventDefault();
    const area = Number(assistantEstimate.area);
    const city = assistantEstimate.city.trim();
    if (!city) {
      appendAssistantMessage("assistant", t.aiCityRequired);
      return;
    }
    if (!Number.isFinite(area) || area <= 0) {
      appendAssistantMessage("assistant", t.aiAreaInvalid);
      return;
    }
    if (!supabase) {
      appendAssistantMessage("assistant", t.aiDataUnavailable);
      return;
    }

    setAssistantBusy(true);
    try {
      const safeCityPattern = city.replace(/[%_]/g, "\\$&");
      let query = supabase
        .from("properties")
        .select("id, title, city, country, type, rental_period, property_type, price, area, currency")
        .is("owner_archived_at", null)
        .eq("moderation_status", "published")
        .ilike("city", `%${safeCityPattern}%`)
        .eq("type", "Rent")
        .eq("currency", assistantEstimate.currency)
        .order("created_at", { ascending: false })
        .limit(100);

      if (assistantEstimate.purpose === "Rent") {
        query = query.eq("rental_period", assistantEstimate.rentalPeriod);
      }

      if (assistantEstimate.propertyType !== "All") {
        query = query.eq("property_type", assistantEstimate.propertyType);
      }

      const { data, error } = await query;
      if (error) throw error;

      const comparableListings = (data || []).filter((property) =>
        Number.isFinite(Number(property.price))
        && Number(property.price) > 0
        && Number.isFinite(Number(property.area))
        && Number(property.area) > 0
      );

      if (comparableListings.length < 2) {
        setAssistantTask(null);
        appendAssistantMessage("assistant", t.aiEstimateNoComparables);
        return;
      }

      const pricesPerSquareMetre = comparableListings.map(
        (property) => Number(property.price) / Number(property.area)
      );
      const estimate = {
        low: Math.min(...pricesPerSquareMetre) * area,
        high: Math.max(...pricesPerSquareMetre) * area,
        count: comparableListings.length,
        area,
        city,
        currency: assistantEstimate.currency,
        rentalPeriod: assistantEstimate.purpose === "Rent"
          ? assistantEstimate.rentalPeriod
          : null
      };
      setAssistantTask(null);
      appendAssistantMessage("assistant", t.aiEstimateComputed, { estimate });
    } catch (error) {
      appendAssistantMessage("assistant", t.aiSearchError + error.message);
    } finally {
      setAssistantBusy(false);
    }
  }

  async function submitAssistantMessage(event) {
    event.preventDefault();
    const prompt = assistantDraft.trim();
    if (!prompt || assistantBusy) return;

    setAssistantDraft("");

    // Use the secure server-side language model when configured.
    // If the provider key is missing or the network is unavailable, retain
    // the existing deterministic assistant flow as a graceful fallback.
    if (supabase) {
      let aiData = null;
      setAssistantBusy(true);
      try {
        const { data, error } = await supabase.functions.invoke("locahome-ai", {
          body: { message: prompt, language: lang }
        });
        if (!error && data?.intent) aiData = data;
      } catch (error) {
        console.warn("LocaHome AI model unavailable; using fallback rules.", error);
      } finally {
        setAssistantBusy(false);
      }

      if (aiData) {
        const task = ["budget", "city", "compare", "estimate", "procedures"].includes(aiData.intent)
          ? aiData.intent
          : "general";
        if (task === "general" || task === "procedures") {
          appendAssistantMessage("user", prompt);
          appendAssistantMessage("assistant", aiData.reply || t.aiUnsupported);
          return;
        }
        if (task === "budget") {
          setAssistantBudget(aiData.budget > 0 ? String(aiData.budget) : "");
          setAssistantBudgetCurrency(aiData.currency || marketCurrency);
          setAssistantBudgetCity(aiData.city || "");
        } else if (task === "city") {
          setAssistantCity(aiData.city || "");
        } else if (task === "estimate") {
          setAssistantEstimate((current) => ({
            ...current,
            city: aiData.city || current.city,
            area: aiData.area > 0 ? String(aiData.area) : current.area,
            currency: aiData.currency || marketCurrency,
            rentalPeriod: aiData.rentalPeriod || current.rentalPeriod,
            propertyType: aiData.propertyType || "All"
          }));
        }
        beginAssistantTask(task, prompt);
        return;
      }
    }

    const normalizedPrompt = prompt.toLowerCase();
    const normalizeAssistantText = (value) => value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/[ىي]/g, "ي")
      .replace(/ـ/g, "");
    const normalizedSearchText = normalizeAssistantText(prompt);
    const cityAliases = [
      ["Casablanca", ["casablanca", "casa", "الدار البيضاء", "دار البيضاء", "كازا"]],
      ["Rabat", ["rabat", "الرباط"]],
      ["Marrakech", ["marrakech", "marrakesh", "مراكش"]],
      ["Tangier", ["tanger", "tangier", "طنجة"]],
      ["Agadir", ["agadir", "اكادير"]],
      ["Fes", ["fes", "fez", "فاس"]],
      ["Meknes", ["meknes", "مكناس"]],
      ["Mohammedia", ["mohammedia", "المحمدية"]],
      ["Kenitra", ["kenitra", "القنيطرة"]],
      ["Oujda", ["oujda", "وجدة"]],
      ["Tetouan", ["tetouan", "تطوان"]],
      ["Essaouira", ["essaouira", "الصويرة"]],
      ["El Jadida", ["el jadida", "الجديدة"]],
      ["Beni Mellal", ["beni mellal", "بني ملال"]],
      ["Nador", ["nador", "الناظور"]],
      ["Safi", ["safi", "اسفي"]],
      ["Larache", ["larache", "العرائش"]],
      ["Chefchaouen", ["chefchaouen", "chaouen", "شفشاون"]],
      ["Taza", ["taza", "تازة"]],
      ["Settat", ["settat", "سطات"]],
      ["Khouribga", ["khouribga", "خريبكة"]],
      ["Berkane", ["berkane", "بركان"]],
      ["Dakhla", ["dakhla", "الداخلة"]],
      ["Laayoune", ["laayoune", "العيون"]]
    ];
    const detectedCity = cityAliases.find(([, aliases]) =>
      aliases.some((alias) => normalizedSearchText.includes(normalizeAssistantText(alias)))
    )?.[0] || "";
    const promptWithWesternDigits = prompt.replace(/[٠-٩۰-۹]/g, (digit) => {
      const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
      const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
      const index = arabicDigits.indexOf(digit);
      return String(index >= 0 ? index : persianDigits.indexOf(digit));
    });
    const amountMatch = promptWithWesternDigits.match(/(?:\d[\d\s,.]*\d|\d+)/);
    const amountText = amountMatch?.[0] || "";
    const amountMultiplier = /\b(?:million|millions|m)\b|مليون|ملايين/i.test(prompt)
      ? 1000000
      : /\b(?:thousand|k)\b|الف|آلاف/i.test(prompt)
        ? 1000
        : 1;
    const parsedAmount = amountText
      ? (amountMultiplier > 1
          ? Number(amountText.replace(/\s/g, "").replace(",", "."))
          : Number(amountText.replace(/[^\d]/g, ""))) * amountMultiplier
      : 0;
    const mentionsCurrency = /\b(?:mad|dh|dhs|eur|euro)\b|€|درهم|دراهم|د\.م/i.test(prompt);
    let task = null;
    if (/compare|compar|مقارن|قارن/.test(normalizedSearchText)) {
      task = "compare";
    } else if (/estimate|estim|valuation|evalu|تقدير|تقييم/.test(normalizedSearchText)) {
      task = "estimate";
    } else if (/procedure|procedur|process|demarch|notary|notaire|اجراء|مساطر/.test(normalizedSearchText)) {
      task = "procedures";
    } else if (/budget|under|below|within|moins|inferieur|اقل|ميزاني|ثمن|سعر|بشحال|شحال|تحت/.test(normalizedSearchText) || (parsedAmount > 0 && mentionsCurrency)) {
      task = "budget";
      setAssistantBudgetCurrency(marketCurrency);
      setAssistantBudgetCity(detectedCity);
      setAssistantBudget(parsedAmount > 0 ? String(parsedAmount) : "");
      if (/\bEUR\b|€|euro/i.test(prompt)) setAssistantBudgetCurrency("EUR");
      if (/\bMAD\b|\bDH(?:S)?\b|dirham|درهم|دراهم|د\.م/i.test(prompt)) {
        setAssistantBudgetCurrency("MAD");
      }
    } else if (/city|ville|recommend|recommand|search|find|looking|rental|rentals|apartment|appartement|logement|location|chercher|trouver|ابحث|شقق|شقه|كراء|ايجار|سكن|مدينه|اقترح|فين|عطيني|وريني|بغيت|قلب/.test(normalizedSearchText)) {
      task = "city";
      setAssistantCity(detectedCity);
    }

    if (task) {
      beginAssistantTask(task, prompt);
    } else {
      appendAssistantMessage("user", prompt);
      appendAssistantMessage("assistant", t.aiUnsupported);
    }
  }

  const formatMessageTimestamp = (timestamp) => new Intl.DateTimeFormat(
    ({ fr:"fr-FR", en:"en-US", ar:"ar-MA", de:"de-DE", es:"es-ES", it:"it-IT" })[lang] || "fr-FR",
    { dateStyle: "medium", timeStyle: "short" }
  ).format(new Date(timestamp));

  const filtered = searchMapOpen && mapSearchBounds
    ? searchResults.filter((property) => {
        const latitude = Number(property.latitude);
        const longitude = Number(property.longitude);
        return property.latitude !== null && property.longitude !== null
          && Number.isFinite(latitude) && Number.isFinite(longitude)
          && latitude >= mapSearchBounds.south && latitude <= mapSearchBounds.north
          && longitude >= mapSearchBounds.west && longitude <= mapSearchBounds.east;
      })
    : searchResults;
  const activeAdvancedFilterCount = [
    filter !== "All",
    advancedFilters.country !== "All",
    advancedFilters.city.trim() !== "",
    advancedFilters.propertyType !== "All",
    advancedFilters.currency !== "All",
    advancedFilters.minimumPrice !== "",
    advancedFilters.maximumPrice !== "",
    advancedFilters.minimumArea !== "",
    advancedFilters.maximumArea !== "",
    advancedFilters.minimumBedrooms !== "",
    advancedFilters.minimumBathrooms !== "",
    showFavorites
  ].filter(Boolean).length;
  const searchPriceUnit = getPriceUnitLabel(
    advancedFilters.currency,
    filter,
    t,
    lang
  );
  const heroPriceUnit = getPriceUnitLabel(heroCurrency, heroPurpose, t, lang);

  const userRoles = profile?.roles || [];
  const visibleNotifications = notificationsOwnerId === user?.id
    ? notifications
    : [];
  const visibleNotificationUnreadCount = notificationsOwnerId === user?.id
    ? notificationUnreadCount
    : 0;
  const canManageListings = Boolean(profile?.identity_verified_at && profile?.verified_at && userRoles.some((role) => listingRoles.includes(role)));
  const canReviewSavedProperties = userRoles.some((role) =>
    savedPropertyRoles.includes(role)
  );
  const canRequestRentalBookings = userRoles.includes("tenant");
  const today = getCurrentDateKey();
  // Keep tenant-facing dashboard figures scoped to the signed-in tenant.
  // Owners retain the combined view for their reservation-management workspace.
  const dashboardBookingEntries = (
    canManageListings
      ? [
        ...ownerBookings.map((booking) => ({ booking, ownerView: true })),
        ...tenantBookings.map((booking) => ({ booking, ownerView: false }))
      ]
      : tenantBookings.map((booking) => ({ booking, ownerView: false }))
  ).sort((first, second) =>
    first.booking.check_in.localeCompare(second.booking.check_in)
  );
  const activeStayEntries = dashboardBookingEntries.filter(({ booking }) =>
    booking.status === "accepted"
    && booking.check_in <= today
    && booking.check_out > today
  );
  const upcomingStayEntries = dashboardBookingEntries.filter(({ booking }) =>
    booking.status === "accepted" && booking.check_in > today
  );
  const tenantStayMapProperties = tenantBookings
    .filter((booking) => booking.status === "accepted" && booking.check_out > today)
    .map((booking) => {
      const property = liveProperties.find((item) => String(item.id) === String(booking.property_id));
      return property ? { ...property, tenant_booking_id: booking.id } : null;
    })
    .filter((property) => property && Number.isFinite(Number(property.latitude)) && Number.isFinite(Number(property.longitude)));
  const pendingRequestEntries = (canManageListings ? ownerBookings : tenantBookings)
    .filter((booking) => booking.status === "pending")
    .map((booking) => ({ booking, ownerView: canManageListings }));
  const bookingHistoryEntries = dashboardBookingEntries.filter(({ booking }) =>
    booking.status !== "pending"
    && !(booking.status === "accepted" && booking.check_out > today)
  );
  const unreadMessageCount = Object.values(unreadCounts).reduce(
    (total, count) => total + Number(count || 0),
    0
  );
  const ownedProperties = user
    ? properties.filter((property) => property.owner_id === user.id && !property.owner_archived_at)
    : [];
  const archivedOwnedProperties = user
    ? properties.filter((property) => property.owner_id === user.id && Boolean(property.owner_archived_at))
    : [];
  const savedProperties = properties.filter((property) =>
    favorites.includes(String(property.id)) && !property.owner_archived_at
  );
  const activeConversation = conversations.find(
    (conversation) => conversation.id === selectedConversationId
  ) || null;
  const activeConversationProfile = activeConversation
    ? conversationProfiles[activeConversation.id] || null
    : null;
  const activeConversationProperty = activeConversation
    ? properties.find(
      (property) => String(property.id) === String(activeConversation.property_id)
    ) || null
    : null;
  function getAvailabilityFor(property) {
    return getAvailabilityInfo(
      property,
      [...occupancyPeriods, ...acceptedBookingDates],
      availabilityLoadingForCurrentProperties,
      occupancyError
    );
  }

  const similarProperties = detailProperty
    ? liveProperties
      .filter((property) => String(property.id) !== String(detailProperty.id))
      .map((property) => {
        const score = Number(
          Boolean(property.city && detailProperty.city)
          && property.city === detailProperty.city
        )
          + 2 * Number(
            Boolean(property.country && detailProperty.country)
            && property.country === detailProperty.country
          )
          + 2 * Number(
            Boolean(property.property_type && detailProperty.property_type)
            && property.property_type === detailProperty.property_type
          )
          + Number(
            getPropertyPurposeValue(property)
            && getPropertyPurposeValue(property) === getPropertyPurposeValue(detailProperty)
          );
        return { property, score };
      })
      .filter(({ score }) => score > 0)
      .sort((first, second) =>
        second.score - first.score
        || (Date.parse(second.property.created_at || "") || 0)
          - (Date.parse(first.property.created_at || "") || 0)
      )
      .slice(0, 3)
      .map(({ property }) => property)
    : [];

  function navigateToHome(target = "#home") {
    const hash = target.startsWith("#") ? target : `#${target}`;
    window.history.pushState(null, "", `/${hash}`);
    setPublicProfileId(null);
    setMyProfileRoute(false);
    setPropertyRouteId(null);
    setDetailProperty(null);
    setDetailLoading(false);
    setDetailError("");
    setDetailNotFound(false);
    setContactError("");
    setShareStatus("");
    setMobileNavOpen(false);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.querySelector(hash)?.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      });
    });
  }

  function navigateToPublicProfile(profileId) {
    if (!profileId) return;
    const path = `/profile/${encodeURIComponent(String(profileId))}`;
    window.history.pushState(null, "", path);
    setPublicProfileId(String(profileId));
    setMyProfileRoute(false);
    setPropertyRouteId(null);
    setDetailProperty(null);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function navigateToProperty(property) {
    if (property?.id === null || property?.id === undefined) return;
    const path = `/properties/${encodeURIComponent(String(property.id))}`;
    if (window.location.pathname !== path) {
      window.history.pushState(null, "", path);
    }
    setMyProfileRoute(false);
    setPropertyRouteId(String(property.id));
    setDetailProperty(null);
    setDetailLoading(true);
    setDetailError("");
    setDetailNotFound(false);
    setContactError("");
    setShareStatus("");
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function retryPropertyDetail() {
    setDetailLoading(true);
    setDetailProperty(null);
    setDetailError("");
    setDetailNotFound(false);
    setDetailRefreshTick((current) => current + 1);
  }

  async function deleteOwnedProperty(property) {
    if (!user || !supabase || !property?.id) return;
    if (property.owner_id !== user.id) {
      setPropertyDeleteError(t.listingDeleteError + "Unauthorized");
      return;
    }
    if (!window.confirm(t.listingDeleteConfirm)) return;

    setDeletingPropertyId(String(property.id));
    setPropertyDeleteError("");
    setPropertyDeleteNotice("");
    try {
      const { data, error } = await supabase
        .from("properties")
        .delete()
        .eq("id", property.id)
        .eq("owner_id", user.id)
        .select("id")
        .single();

      if (error?.code === "23503") {
        if (!window.confirm(t.listingArchiveConfirm)) {
          throw new Error(t.listingHasBookings);
        }
        const { data: archived, error: archiveError } = await supabase
          .from("properties")
          .update({ owner_archived_at: new Date().toISOString() })
          .eq("id", property.id)
          .eq("owner_id", user.id)
          .select("id, owner_archived_at")
          .single();
        if (archiveError) throw archiveError;
        const updateArchived = (item) => (
          String(item.id) === String(archived.id) ? { ...item, owner_archived_at: archived.owner_archived_at } : item
        );
        setProperties((current) => current.map(updateArchived));
        const keepActive = (item) => String(item.id) !== String(archived.id);
        setLiveProperties((current) => current.filter(keepActive));
        setSearchResults((current) => current.filter(keepActive));
        setDetailProperty((current) => (
          current && String(current.id) === String(archived.id) ? null : current
        ));
        setPropertyDeleteNotice(t.listingArchivedNotice);
        return;
      }
      if (error) throw error;
      if (!data) throw new Error(t.listingDeleteError);

      const isDeleted = (item) => String(item.id) !== String(data.id);
      setProperties((current) => current.filter(isDeleted));
      setLiveProperties((current) => current.filter(isDeleted));
      setSearchResults((current) => current.filter(isDeleted));
      setDetailProperty((current) => (
        current && String(current.id) === String(data.id) ? null : current
      ));
      setPropertyDeleteError("");
    } catch (error) {
      setPropertyDeleteNotice("");
      setPropertyDeleteError(
        error.message === t.listingHasBookings
          ? error.message
          : t.listingDeleteError + error.message
      );
    } finally {
      setDeletingPropertyId(null);
    }
  }

  async function restoreOwnedProperty(property) {
    if (!user || !supabase || !property?.id || property.owner_id !== user.id) return;
    setDeletingPropertyId(String(property.id));
    setPropertyDeleteError("");
    setPropertyDeleteNotice("");
    try {
      const { data, error } = await supabase
        .from("properties")
        .update({ owner_archived_at: null })
        .eq("id", property.id)
        .eq("owner_id", user.id)
        .select(PROPERTY_SELECT_FIELDS)
        .single();
      if (error) throw error;
      const [restoredProperty] = await attachPublicMapCoordinates(supabase, [data]);
      setProperties((current) => current.map((item) =>
        String(item.id) === String(data.id) ? restoredProperty : item
      ));
      setLiveProperties((current) => [
        restoredProperty,
        ...current.filter((item) => String(item.id) !== String(restoredProperty.id))
      ].sort((first, second) =>
        (Date.parse(second.created_at || "") || 0) - (Date.parse(first.created_at || "") || 0)
      ));
      setPropertyDeleteNotice(t.listingRestoredNotice);
    } catch (error) {
      setPropertyDeleteError(t.listingDeleteError + error.message);
    } finally {
      setDeletingPropertyId(null);
    }
  }

  async function setPropertyAvailabilityStatus(propertyId, status) {
    if (!user || !supabase) throw new Error(t.availabilityDataUnavailable);
    if (!["available", "temporarily_unavailable"].includes(status)) {
      throw new Error(t.availabilityDataUnavailable);
    }

    const { data, error } = await supabase
      .from("properties")
      .update({ availability_status: status })
      .eq("id", propertyId)
      .eq("owner_id", user.id)
      .select("id, availability_status")
      .single();

    if (error) throw error;
    const updateStatus = (property) => (
      String(property.id) === String(data.id)
        ? { ...property, availability_status: data.availability_status }
        : property
    );
    setProperties((current) => current.map(updateStatus));
    setLiveProperties((current) => current.map(updateStatus));
    setDetailProperty((current) => current ? updateStatus(current) : current);
  }

  async function createOccupancyPeriod(propertyId, dates) {
    if (!user || !supabase) throw new Error(t.availabilityDataUnavailable);
    const { data, error } = await supabase
      .from("property_occupancy_periods")
      .insert({
        property_id: propertyId,
        start_date: dates.start_date,
        end_date: dates.end_date
      })
      .select("id, property_id, start_date, end_date")
      .single();

    if (error) throw error;
    setOccupancyPeriods((current) => [
      ...current,
      data
    ].sort((first, second) => first.start_date.localeCompare(second.start_date)));
  }

  async function updateOccupancyPeriod(periodId, dates) {
    if (!user || !supabase) throw new Error(t.availabilityDataUnavailable);
    const { data, error } = await supabase
      .from("property_occupancy_periods")
      .update({
        start_date: dates.start_date,
        end_date: dates.end_date
      })
      .eq("id", periodId)
      .select("id, property_id, start_date, end_date")
      .single();

    if (error) throw error;
    setOccupancyPeriods((current) => current.map((period) =>
      String(period.id) === String(data.id) ? data : period
    ).sort((first, second) => first.start_date.localeCompare(second.start_date)));
  }

  async function cancelOccupancyPeriod(periodId) {
    if (!user || !supabase) throw new Error(t.availabilityDataUnavailable);
    const { error } = await supabase
      .from("property_occupancy_periods")
      .delete()
      .eq("id", periodId)
      .select("id")
      .single();

    if (error) throw error;
    setOccupancyPeriods((current) => current.filter(
      (period) => String(period.id) !== String(periodId)
    ));
  }

  function retryOccupancyLoad() {
    setOccupancyRefreshTick((current) => current + 1);
  }

  async function copyPropertyLink(property) {
    const url = new URL(
      `/properties/${encodeURIComponent(String(property.id))}`,
      window.location.origin
    ).toString();

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const temporaryInput = document.createElement("textarea");
        temporaryInput.value = url;
        temporaryInput.setAttribute("readonly", "");
        temporaryInput.style.position = "fixed";
        temporaryInput.style.opacity = "0";
        document.body.appendChild(temporaryInput);
        temporaryInput.select();
        const copied = document.execCommand("copy");
        temporaryInput.remove();
        if (!copied) throw new Error(t.copyUnavailable);
      }
      setShareStatus(t.linkCopied);
    } catch (error) {
      setShareStatus(t.linkCopyError + error.message);
    }
  }

  async function shareProperty(property) {
    if (!property) return;
    const url = new URL(
      `/properties/${encodeURIComponent(String(property.id))}`,
      window.location.origin
    ).toString();

    if (navigator.share) {
      try {
        await navigator.share({
          title: property.title,
          text: property.title,
          url
        });
        setShareStatus(t.shareSuccess);
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }

    await copyPropertyLink(property);
  }

  async function openPropertyForm() {
    if (!requireLogin()) return;
    if (!supabase || !user?.id) {
      setPropertyFormError(t.authUnavailable);
      return;
    }

    // Open the listing form first. Publishing remains protected by the
    // authoritative owner-verification check in addProperty() before uploads
    // or database writes, so users are not unexpectedly redirected away.
    clearPropertyPhotoPreviews();
    setEditingPropertyId(null);
    setForm({ ...emptyPropertyForm, country: profile?.country || "", currency: getCurrencyForCountry(profile?.country) });
    setMapLocation({ latitude: null, longitude: null });
    setPropertyPhotos([]);
    setPropertyPhotoUrlDraft("");
    setPropertyFormError("");
    setShowForm(true);
  }

  function clearPropertyPhotoPreviews() {
    propertyPhotoPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    propertyPhotoPreviewUrlsRef.current.clear();
  }

  function closePropertyForm() {
    clearPropertyPhotoPreviews();
    setPropertyPhotos([]);
    setPropertyFormError("");
    setShowForm(false);
  }

  async function openPropertyEditor(property) {
    clearPropertyPhotoPreviews();
    const { data: privateCoordinates, error: coordinateError } = await supabase.rpc(
      "get_my_property_private_coordinates",
      { p_property_id: property.id }
    );
    if (coordinateError) {
      setPropertyFormError(coordinateError.message || "Could not load your exact property location.");
      return;
    }
    const exactLocation = privateCoordinates?.[0];
    setEditingPropertyId(property.id);
    setForm({
      ...emptyPropertyForm,
      title: property.title || "",
      city: property.city || "",
      country: property.country || profile?.country || "",
      currency: property.currency || getCurrencyForCountry(property.country || profile?.country),
      property_type: property.property_type || "Apartment",
      type: property.type || "Rent",
      rental_period: property.rental_period || "monthly",
      availability_start: property.availability_start || "",
      availability_end: property.availability_end || "",
      check_in_time: property.check_in_time || "",
      check_out_time: property.check_out_time || "",
      price: property.price ?? "",
      area: property.area ?? "",
      bedrooms: property.bedrooms ?? "1",
      bathrooms: property.bathrooms ?? "1",
      max_guests: property.max_guests ?? "",
      amenities: Array.isArray(property.amenities) ? property.amenities : [],
      description: property.description || ""
    });
    setMapLocation({
      latitude: exactLocation?.latitude ?? null,
      longitude: exactLocation?.longitude ?? null
    });
    setPropertyPhotos(getPropertyImageUrls(property).map((url, index) => ({
      id: `existing-${index}-${url}`,
      url,
      isNew: false
    })));
    setPropertyPhotoUrlDraft("");
    setPropertyFormError("");
    setShowForm(true);
  }

  function handlePropertyPhotoFiles(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (files.length === 0) return;

    const availableSlots = Math.max(0, MAX_PROPERTY_PHOTOS - propertyPhotos.length);
    const acceptedFiles = [];
    let error = "";

    files.forEach((file) => {
      if (!getImageFileExtension(file)) {
        error = t.unsupportedImage;
      } else if (file.size > MAX_IMAGE_FILE_SIZE) {
        error = t.imageTooLarge;
      } else if (acceptedFiles.length < availableSlots) {
        acceptedFiles.push(file);
      } else {
        error = t.maxPhotosReached;
      }
    });

    const newPhotos = acceptedFiles.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      propertyPhotoPreviewUrlsRef.current.add(previewUrl);
      return {
        id: crypto.randomUUID(),
        url: previewUrl,
        file,
        isNew: true
      };
    });

    if (newPhotos.length > 0) {
      setPropertyPhotos((current) => [...current, ...newPhotos]);
    }
    setPropertyFormError(error);
  }

  function addPropertyPhotoUrl() {
    const value = propertyPhotoUrlDraft.trim();
    let parsedUrl;
    try {
      parsedUrl = new URL(value);
    } catch {
      setPropertyFormError(t.photoUrlInvalid);
      return;
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      setPropertyFormError(t.photoUrlInvalid);
      return;
    }
    if (propertyPhotos.length >= MAX_PROPERTY_PHOTOS) {
      setPropertyFormError(t.maxPhotosReached);
      return;
    }
    if (propertyPhotos.some((photo) => photo.url === value)) {
      setPropertyPhotoUrlDraft("");
      setPropertyFormError("");
      return;
    }

    setPropertyPhotos((current) => [
      ...current,
      { id: `url-${crypto.randomUUID()}`, url: value, isNew: false }
    ]);
    setPropertyPhotoUrlDraft("");
    setPropertyFormError("");
  }

  function removePropertyPhoto(photoId) {
    const photo = propertyPhotos.find((item) => item.id === photoId);
    if (photo?.file && propertyPhotoPreviewUrlsRef.current.has(photo.url)) {
      URL.revokeObjectURL(photo.url);
      propertyPhotoPreviewUrlsRef.current.delete(photo.url);
    }
    setPropertyPhotos((current) => current.filter((item) => item.id !== photoId));
  }

  function movePropertyPhoto(photoId, offset) {
    setPropertyPhotos((current) => {
      const index = current.findIndex((photo) => photo.id === photoId);
      const targetIndex = index + offset;
      if (index < 0 || targetIndex < 0 || targetIndex >= current.length) return current;
      const reordered = [...current];
      [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
      return reordered;
    });
  }

  function clearSearchFilters() {
    setSearch("");
    setFilter("All");
    setAdvancedFilters(defaultSearchFilters);
    setShowFavorites(false);
  }

  function submitHeroSearch(event) {
    event.preventDefault();
    setHeroSearchSubmitted(true);
    setAppView(heroPropertyType === "Hotels" ? "hotels" : "explore");
    const hasBudget = heroBudget.trim() !== "";
    setSearch(heroLocation.trim());
    setFilter(heroPurpose);
    setAdvancedFilters({
      ...defaultSearchFilters,
      propertyType: heroPropertyType === "Hotels" || heroPropertyType === "Homes" ? "All" : heroPropertyType,
      currency: hasBudget ? heroCurrency : "All",
      maximumPrice: heroBudget
    });
    setShowFavorites(false);
    setMobileNavOpen(false);
    document.getElementById(heroPropertyType === "Hotels" || heroPropertyType === "All" ? "hotels" : "properties")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function selectPropertyCategory(propertyType) {
    setAppView("explore");
    setSearch("");
    setFilter("All");
    setAdvancedFilters({
      ...defaultSearchFilters,
      propertyType
    });
    setShowFavorites(false);
    document.getElementById("properties")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function selectHomepagePurpose(purpose) {
    setAppView("explore");
    setSearch("");
    setFilter(purpose);
    setAdvancedFilters(defaultSearchFilters);
    setShowFavorites(false);
    setMobileNavOpen(false);
    document.getElementById("properties")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function openMessagesFromFooter(event) {
    event.preventDefault();
    if (!requireLogin()) return;
    openDashboardPage("manage-messages", "messages");
  }

  async function addProperty(e) {
    e.preventDefault();
    if (!requireLogin()) return;

    if (
      mapLocation.latitude === null
      || mapLocation.latitude === undefined
      || mapLocation.longitude === null
      || mapLocation.longitude === undefined
      || !Number.isFinite(Number(mapLocation.latitude))
      || !Number.isFinite(Number(mapLocation.longitude))
    ) {
      setPropertyFormError(
        t.exactLocationRequired
      );
      return;
    }

    if (
      form.type === "Rent"
      && ["daily", "weekly"].includes(form.rental_period)
      && form.availability_start
      && form.availability_end
      && form.availability_end < form.availability_start
    ) {
      setPropertyFormError(t.invalidAvailabilityDates);
      return;
    }

    if (!supabase) {
      setPropertyFormError(t.demoMode);
      return;
    }

    setPropertySaving(true);
    setPropertyFormError("");
    const uploadedPhotoPaths = [];
    let photoUploadPending = false;

    try {
      if (editingPropertyId === null) {
        const { data: hostProfile, error: hostProfileError } = await supabase
          .from("profiles")
          .select("identity_verified_at, verified_at, roles")
          .eq("id", user.id)
          .maybeSingle();
        if (hostProfileError) throw hostProfileError;
        const canPublish = Boolean(
          hostProfile?.identity_verified_at
          && hostProfile?.verified_at
          && Array.isArray(hostProfile?.roles)
          && hostProfile.roles.includes("owner")
        );
        if (!canPublish) throw new Error(t.hostListingApprovalRequired);
      }
      const photoUrls = [];
      for (const photo of propertyPhotos) {
        if (photo.file) {
          photoUploadPending = true;
          const uploadedPhoto = await uploadMediaPhoto(
            supabase,
            user.id,
            "properties",
            photo.file,
            t.unsupportedImage
          );
          uploadedPhotoPaths.push(uploadedPhoto.objectPath);
          photoUrls.push(uploadedPhoto.publicUrl);
          photoUploadPending = false;
        } else {
          photoUrls.push(photo.url);
        }
      }

      const property = {
        title: form.title.trim(),
        city: form.city.trim(),
        country: form.country,
        property_type: form.property_type,
        type: form.type,
        rental_period: form.type === "Rent" ? form.rental_period : null,
        availability_start: form.type === "Rent"
          && ["daily", "weekly"].includes(form.rental_period)
          ? form.availability_start || null
          : null,
        availability_end: form.type === "Rent"
          && ["daily", "weekly"].includes(form.rental_period)
          ? form.availability_end || null
          : null,
        check_in_time: form.type === "Rent"
          && ["daily", "weekly"].includes(form.rental_period)
          ? form.check_in_time || null
          : null,
        check_out_time: form.type === "Rent"
          && ["daily", "weekly"].includes(form.rental_period)
          ? form.check_out_time || null
          : null,
        price: Number(form.price),
        area: Number(form.area),
        latitude: mapLocation.latitude === null ? null : Number(mapLocation.latitude),
        longitude: mapLocation.longitude === null ? null : Number(mapLocation.longitude),
        bedrooms: Number(form.bedrooms),
        bathrooms: Number(form.bathrooms),
        max_guests: form.max_guests === "" ? null : Number(form.max_guests),
        amenities: Array.isArray(form.amenities) ? form.amenities : [],
        currency: form.currency || getCurrencyForCountry(form.country),
        image: photoUrls[0] || "",
        images: photoUrls,
        description: form.description.trim()
      };

      const query = editingPropertyId !== null
        ? supabase
          .from("properties")
          .update(property)
          .eq("id", editingPropertyId)
          .eq("owner_id", user.id)
        : supabase
          .from("properties")
          .insert([{ ...property, owner_id: user.id }]);
      const { data, error } = await query.select(PROPERTY_SELECT_FIELDS).single();
      if (error) throw error;
      const savedProperty = { ...data, latitude: property.latitude, longitude: property.longitude };

      if (editingPropertyId !== null) {
        const updateProperty = (current) => current.map((item) =>
          String(item.id) === String(savedProperty.id) ? savedProperty : item
        );
        setProperties(updateProperty);
        setLiveProperties(updateProperty);
        setDetailProperty((current) => (
          current && String(current.id) === String(savedProperty.id) ? savedProperty : current
        ));
      } else {
        setProperties((current) => [savedProperty, ...current]);
        setLiveProperties((current) => [savedProperty, ...current]);
      }

      closePropertyForm();
    } catch (error) {
      let message = photoUploadPending
        ? t.photoUploadError + error.message
        : t.propertySaveError + error.message;
      if (uploadedPhotoPaths.length > 0) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from(MEDIA_BUCKET)
            .remove(uploadedPhotoPaths);
          if (cleanupError) {
            message += ` ${t.photoCleanupWarning}${cleanupError.message}`;
          }
        } catch (cleanupError) {
          message += ` ${t.photoCleanupWarning}${cleanupError.message}`;
        }
      }
      setPropertyFormError(message);
    } finally {
      setPropertySaving(false);
    }
  }

  function renderBookingCards(entries) {
    return (
      <div className="rental-booking-list">
        {entries.map(({ booking, ownerView }) => {
          const property = [...properties, ...liveProperties].find(
            (item) => String(item.id) === String(booking.property_id)
          );
          return (
            <RentalBookingCard
              key={`${ownerView ? "owner" : "tenant"}-${booking.id}`}
              booking={{
                ...booking,
                focused: String(booking.id) === focusedBookingId
              }}
              property={property}
              ownerView={ownerView}
              actionLoading={bookingActionLoadingId === booking.id}
              actionError={bookingActionErrors[booking.id]}
              lang={lang}
              t={t}
              onManage={manageRentalBooking}
              onMessage={openBookingConversation}
              onViewProperty={navigateToProperty}
              reviewed={reviewedBookingIds.includes(booking.id)}
              statusHistory={bookingStatusHistory[booking.id] || []}
              onReviewSubmitted={(bookingId) => {
                setReviewedBookingIds((current) => [...new Set([...current, bookingId])]);
                setReviewRefreshTick((current) => current + 1);
              }}
            />
          );
        })}
      </div>
    );
  }

  function renderBookingStatusGroup(title, entries) {
    if (entries.length === 0) return null;
    return (
      <div className="booking-dashboard-group">
        <h4>{title}<span>{entries.length}</span></h4>
        {renderBookingCards(entries)}
      </div>
    );
  }

  const allReservationEntries = [
    ...ownerBookings.map((booking) => ({ booking, ownerView: true })),
    ...tenantBookings.map((booking) => ({ booking, ownerView: false }))
  ];
  const reservationSearchTerm = reservationSearch.trim().toLocaleLowerCase();
  const filteredReservationEntries = allReservationEntries
    .filter(({ booking }) => reservationStatusFilter === "all" || booking.status === reservationStatusFilter)
    .filter(({ booking }) => {
      if (!reservationSearchTerm) return true;
      const property = [...properties, ...liveProperties].find(
        (item) => String(item.id) === String(booking.property_id)
      );
      const searchable = [
        booking.property_title,
        property?.title,
        property?.city,
        property?.country,
        booking.tenant_full_name,
        booking.id
      ].filter(Boolean).join(" ").toLocaleLowerCase();
      return searchable.includes(reservationSearchTerm);
    })
    .sort((a, b) => {
      const aDate = new Date(a.booking.check_in || a.booking.created_at || 0).getTime();
      const bDate = new Date(b.booking.check_in || b.booking.created_at || 0).getTime();
      return aDate - bDate;
    });
  const filteredOwnerReservations = filteredReservationEntries.filter((entry) => entry.ownerView);
  const filteredTenantReservations = filteredReservationEntries.filter((entry) => !entry.ownerView);
  const upcomingReservationCount = allReservationEntries.filter(
    ({ booking }) => booking.status === "accepted" && booking.check_out >= getCurrentDateKey()
  ).length;
  const pendingReservationCount = allReservationEntries.filter(
    ({ booking }) => booking.status === "pending"
  ).length;
  const reservationFilters = [
    { value: "all", label: t.bookingFilterLabels.all },
    { value: "pending", label: t.bookingFilterLabels.pending },
    { value: "accepted", label: t.bookingFilterLabels.accepted },
    { value: "rejected", label: t.bookingFilterLabels.rejected },
    { value: "cancelled", label: t.bookingFilterLabels.cancelled },
    { value: "completed", label: t.bookingFilterLabels.completed },
    { value: "expired", label: t.bookingFilterLabels.expired }
  ];

  function openDashboardPage(view, targetId) {
    setMobileNavOpen(false);
    setNotificationPanelOpen(false);
    setPublicProfileId(null);
    setMyProfileRoute(false);
    setPropertyRouteId(null);
    setDetailProperty(null);
    setDetailLoading(false);
    setDetailError("");
    setDetailNotFound(false);
    setAppView(view);
    window.history.pushState(null, "", `/#${targetId}`);

    // React may need longer than a fixed timeout on slower mobile devices.
    // Retry until the selected page has mounted, then scroll to its real section.
    let scrollAttempts = 0;
    const scrollToMountedSection = () => {
      const section = document.getElementById(targetId);
      if (section?.isConnected) {
        section.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      scrollAttempts += 1;
      if (scrollAttempts < 60) {
        window.requestAnimationFrame(scrollToMountedSection);
        return;
      }

      // Keep navigation useful even if a page failed to render its target.
      document.getElementById("dashboard")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    };
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(scrollToMountedSection);
    });
  }

  function openHotelManagement() {
    if (!requireLogin()) return;
    setNotificationPanelOpen(false);
    setPublicProfileId(null);
    setMyProfileRoute(false);
    setPropertyRouteId(null);
    setDetailProperty(null);
    setDetailLoading(false);
    setDetailError("");
    setDetailNotFound(false);
    setAppView("manage-hotels");
    window.history.pushState(null, "", "/#my-hotel");

    // Scroll to the actual owner workspace after React mounts it.
    [80, 260, 650].forEach((delay) => {
      window.setTimeout(() => {
        const form = document.querySelector("#hotel-owner-dashboard .hotel-owner-form");
        const panel = document.getElementById("hotel-owner-dashboard") || document.getElementById("my-hotel");
        (form || panel)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, delay);
    });
  }

  const renderNavigation = (navigationId, isMobile = false) => (
        <div
          className={`nav-content ${isMobile && mobileNavOpen ? "open" : ""}`}
          id={navigationId}
          role="navigation"
          aria-label="Primary navigation"
          aria-hidden={isMobile ? !mobileNavOpen : undefined}
        >
          {isMobile && (
            <button
              className="mobile-menu-close"
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label={t.closeMenu}
            >
              <span aria-hidden="true">×</span>
              <span>{t.closeMenu}</span>
            </button>
          )}
          <div className="nav-links">
            <a href="/#home" onClick={(event) => {
              event.preventDefault();
              setMobileNavOpen(false);
              setAppView("home");
              navigateToHome("#home");
            }}>{t.home}</a>
            <a href="/#properties" onClick={(event) => {
              event.preventDefault();
              setMobileNavOpen(false);
              setAppView("explore");
              navigateToHome("#properties");
            }}>{t.explore}</a>
            <a href="/#hotels" onClick={(event) => {
              event.preventDefault();
              setMobileNavOpen(false);
              setAppView("hotels");
              navigateToHome("#hotels");
            }}>{t.hotelsNav}</a>
            <a href="/#trips" onClick={(event) => {
              event.preventDefault();
              setMobileNavOpen(false);
              setAppView("trips");
              window.history.pushState(null, "", "/#trips");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}>{lang === "ar" ? "الرحلات" : lang === "en" ? "Trips" : "Voyages"}</a>
            <a href="/#support" onClick={(event) => {
              event.preventDefault();
              setMobileNavOpen(false);
              navigateToHome("#support");
            }}>{t.supportNav}</a>
            <a href="#dashboard" onClick={(event) => {
              setMobileNavOpen(false);
              if (!requireLogin()) {
                event.preventDefault();
                return;
              }
              event.preventDefault();
              openDashboardPage("manage", "dashboard");
            }}>{t.manage}</a>
            {user && (
              <a href="/#trust-center" onClick={(event) => {
                event.preventDefault();
                setMobileNavOpen(false);
                if (!requireLogin()) return;
                openDashboardPage("manage-trust", "trust-center");
              }}>
                {t.hostVerification}
              </a>
            )}

            <button className="favorite-nav" type="button" onClick={() => { setMobileNavOpen(false); openFavorites(); }} aria-pressed={showFavorites}>
              ♡ {t.favorites} ({favorites.length})
            </button>
          </div>

          <div className="nav-actions">
            <div className="language-picker language-picker-nav">
              <span className="language-picker-icon" aria-hidden="true">文</span>
              <select
                className="language-select"
                value={lang}
                onChange={(e) => {
                  setLang(e.target.value);
                  setMobileNavOpen(false);
                }}
                aria-label={t.footerLanguage}
              >
                <option value="fr">Français</option>
                <option value="en">English</option>
                <option value="ar">العربية</option>
                <option value="de">Deutsch</option>
                <option value="es">Español</option>
                <option value="it">Italiano</option>
              </select>
              <span className="language-picker-chevron" aria-hidden="true">⌄</span>
            </div>

            {user && (
              <>
                <button
                  className="inbox-nav inbox-nav-reservations"
                  type="button"
                  title={t.reservations}
                  aria-label={t.reservations}
                  onClick={() => {
                    setMobileNavOpen(false);
                    setNotificationPanelOpen(false);
                    openDashboardPage("manage-reservations", "reservations");
                  }}
                >
                  <span className="inbox-nav-icon" aria-hidden="true">▣</span>
                  <span className="inbox-nav-label">{t.reservations}</span>
                  {(tenantBookings.length + ownerBookings.length) > 0 && <span className="nav-count">{tenantBookings.length + ownerBookings.length > 99 ? "99+" : tenantBookings.length + ownerBookings.length}</span>}
                </button>
                <button
                  className="inbox-nav inbox-nav-messages"
                  type="button"
                  title={t.messages}
                  aria-label={t.messages}
                  onClick={() => {
                    setMobileNavOpen(false);
                    setNotificationPanelOpen(false);
                    openDashboardPage("manage-messages", "messages");
                  }}
                >
                  <span className="inbox-nav-icon" aria-hidden="true">✉</span>
                  <span className="inbox-nav-label">{t.messages}</span>
                  {unreadMessageCount > 0 && <span className="nav-count">{unreadMessageCount > 99 ? "99+" : unreadMessageCount}</span>}
                </button>
                <button
                  className="inbox-nav inbox-nav-notifications"
                  type="button"
                  title={t.notifications}
                  aria-label={t.notifications}
                  aria-expanded={notificationPanelOpen}
                  aria-controls="notification-panel"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setNotificationsError("");
                    openDashboardPage("manage-messages", "messages");
                    setNotificationPanelOpen(true);
                  }}
                >
                  <span className="inbox-nav-icon" aria-hidden="true">🔔</span>
                  <span className="inbox-nav-label">{t.notifications}</span>
                  {visibleNotificationUnreadCount > 0 && <span className="nav-count">{visibleNotificationUnreadCount > 99 ? "99+" : visibleNotificationUnreadCount}</span>}
                </button>
                {canManageListings && (
                  <button
                    className="host-publish-nav"
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      if (propertyRouteId !== null) navigateToHome("#dashboard");
                      openPropertyForm();
                    }}
                  >
                    + {t.publishListing}
                  </button>
                )}
              </>
            )}
            {user && canManageListings && (
              <button
                className="my-posts-nav"
                type="button"
                onClick={() => {
                  setAppView("manage-listings");
                  setMobileNavOpen(false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                {t.myPosts}
              </button>
            )}
            {user && (
              <button
                className="profile-nav"
                type="button"
                aria-expanded={myProfileRoute}
                onClick={() => {
                  setMobileNavOpen(false);
                  openProfileEditor();
                }}
              >
                {t.myProfile}
              </button>
            )}

            {user ? (
              <button className="add-nav" type="button" onClick={() => {
                setMobileNavOpen(false);
                handleLogout();
              }}>
                {t.logout}
              </button>
            ) : (
              <button className="add-nav" type="button" onClick={() => {
                setMobileNavOpen(false);
                setAuthMode("login");
                setAuthMessage("");
                setShowAuth(true);
              }}>
                {t.login}
              </button>
            )}
          </div>
        </div>
  );

  return (
    <div className={`app ${user ? "is-authenticated" : ""} ${heroSearchSubmitted ? "has-searched" : ""}`} data-view={myProfileRoute ? "profile" : appView} dir={isArabic ? "rtl" : "ltr"} lang={lang}>
      <PaymentReturnNotice supabase={supabase} lang={lang} />
      <nav className="navbar">
        <a
          className="logo"
          href="/#home"
          onClick={(event) => {
            event.preventDefault();
            navigateToHome("#home");
          }}
        >
          <BrandLogo className="navbar-brand-lockup" />
        </a>

        <button
          className="mobile-nav-toggle"
          type="button"
          aria-label={mobileNavOpen ? t.closeMenu : t.openMenu}
          aria-expanded={mobileNavOpen}
          aria-controls="mobile-primary-navigation"
          onClick={() => setMobileNavOpen((current) => !current)}
        >
          <span aria-hidden="true">{mobileNavOpen ? "×" : "☰"}</span>
        </button>

        {renderNavigation("desktop-primary-navigation")}

      </nav>
      {mobileNavOpen && createPortal(
        <div className="locahome-mobile-menu-root">
        <button
          className={`mobile-nav-backdrop ${mobileNavOpen ? "visible" : ""}`}
          type="button"
          aria-label={t.closeMenu}
          aria-hidden={!mobileNavOpen}
          tabIndex={mobileNavOpen ? 0 : -1}
          onClick={() => setMobileNavOpen(false)}
        />

        {renderNavigation("mobile-primary-navigation", true)}

        </div>,
        document.body
      )}


      <main>
        {myProfileRoute ? (
          user ? (
            <div className="my-profile-page" style={{ maxWidth: "1080px", margin: "0 auto", padding: "36px 20px 72px" }}>
              <button className="secondary" type="button" onClick={() => navigateToHome("#home")}>
                {t.backHome}
              </button>
              {renderProfileSection()}
            </div>
          ) : (
            <section className="my-profile-page" style={{ maxWidth: "720px", margin: "0 auto", padding: "72px 20px", textAlign: "center" }}>
              <h1>{t.myProfile}</h1>
              <p>{t.signInToViewProfile}</p>
              <button className="primary" type="button" onClick={() => { setAuthMode("login"); setAuthMessage(""); setShowAuth(true); }}>
                {t.login}
              </button>
            </section>
          )
        ) : publicProfileId !== null ? (
          <PublicProfilePage
            key={publicProfileId}
            supabase={supabase}
            profileId={publicProfileId}
            lang={lang}
            onBack={() => navigateToHome("#home")}
          />
        ) : propertyRouteId !== null ? (
          <PropertyDetailPage
            key={propertyRouteId}
            property={detailProperty}
            loading={Boolean(supabase) && detailLoading}
            error={propertyRouteId === ""
              ? ""
              : !supabase
                ? t.detailDataUnavailable
                : detailError}
            notFound={detailNotFound || propertyRouteId === ""}
            similarProperties={similarProperties}
            similarLoading={loading}
            propertyReviewSummaries={propertyReviewSummaries}
            similarError={message}
            availability={getAvailabilityFor(detailProperty)}
            occupancyPeriods={[...occupancyPeriods, ...acceptedBookingDates]}
            availabilityLoading={availabilityLoadingForCurrentProperties}
            availabilityError={occupancyError}
            onRetryAvailability={retryOccupancyLoad}
            user={user}
            favorite={Boolean(detailProperty && favorites.includes(String(detailProperty.id)))}
            favorites={favorites}
            userId={userId}
            contactError={contactError}
            contactPreview={contactPreview}
            onContinueContact={() => {
              if (!contactPreview?.conversationId) return;
              setSelectedConversationId(contactPreview.conversationId);
              setContactPreview(null);
              openDashboardPage("manage-messages", "messages");
            }}
            onCloseContactPreview={() => setContactPreview(null)}
            shareMessage={shareStatus}
            conversationOpening={conversationOpening}
            lang={lang}
            t={t}
            formatPrice={formatPrice}
            onBack={() => navigateToHome("#properties")}
            onRetry={retryPropertyDetail}
            onToggleFavorite={(property = detailProperty) => {
              if (property) toggleFavorite(property.id);
            }}
            onContact={openConversation}
            onViewHostProfile={navigateToPublicProfile}
            onShare={() => shareProperty(detailProperty)}
            onCopyLink={() => detailProperty && copyPropertyLink(detailProperty)}
            onSelectSimilar={navigateToProperty}
            onRequireLogin={requireLogin}
            onRequestBooking={requestRentalBooking}
            onVerifyIdentity={openIdentityVerification}
            onSubmitReport={submitMarketplaceReport}
          />
        ) : appView.startsWith("legal-") ? (
          <LegalCenter
            lang={lang}
            documentType={appView.slice("legal-".length)}
            onBack={() => {
              setAppView("home");
              window.history.replaceState(null, "", "/#home");
            }}
          />
        ) : appView === "trips" ? (
          <TripsMarketplace
            supabase={supabase}
            user={user}
            lang={lang}
            onRequireLogin={requireLogin}
          />
        ) : appView === "manage-hotels" ? (
          <section className="hotel-management-page dashboard-hotel-management-page" id="my-hotel">
            <div className="hotel-management-content">
              <div className="dashboard-heading">
                <div>
                  <p className="eyebrow">{t.hotelOwnerEyebrow}</p>
                  <h2>{t.hotelOwnerTitle}</h2>
                  <p>{t.hotelOwnerDescription}</p>
                </div>
                <button type="button" className="secondary" onClick={() => { setAppView("home"); window.history.pushState(null, "", "/#dashboard"); window.setTimeout(() => document.getElementById("dashboard")?.scrollIntoView({ behavior: "smooth", block: "start" }), 100); }}>
                  {t.back}
                </button>
              </div>
              <HotelOwnerDashboard key={`hotel-owner-standalone-${user?.id || "guest"}`} supabase={supabase} user={user} lang={lang} baseT={t} />
            </div>
          </section>
        ) : (
          <>
        <section className="hero" id="home">
          <div className="hero-layout">
            <div className="hero-content">
              <div className="hero-brand-stage">
                <BrandLogo className="hero-brand-lockup hero-brand-engraved" />
                <span className="hero-morocco-flag" role="img" aria-label="Worldwide destinations">
                  <span aria-hidden="true">🌍</span>
                </span>
              </div>
              <p className="hero-kicker">{t.hotelHeroKicker}</p>
              <p className="hero-welcome">
                {t.heroTitleFirst} <span>{t.heroTitleSecond}</span>
              </p>
              <p className="description">{t.hotelHeroDescription}</p>
              <div className="hero-benefits" aria-label={t.hotelBenefitsLabel}>
                <span><i aria-hidden="true">✓</i>{t.secureBookingRequests}</span>
                <span><i aria-hidden="true">↗</i>{t.worldwideStays}</span>
                <span><i aria-hidden="true">✆</i>{t.supportWhenNeeded}</span>
              </div>

              <form className="hero-search" onSubmit={submitHeroSearch}>
                <h2>{t.whereToGo}</h2>
                <div className="hero-search-fields">
                  <label className="hero-search-location" htmlFor="hero-location">
                    <span>{t.heroLocation}</span>
                    <input
                      id="hero-location"
                      type="search"
                      placeholder={t.city}
                      value={heroLocation}
                      onChange={(event) => setHeroLocation(event.target.value)}
                    />
                  </label>
                  <label htmlFor="hero-check-in">
                    <span>{t.checkInLabel}</span>
                    <input id="hero-check-in" type="date" value={heroCheckIn} onChange={(event) => setHeroCheckIn(event.target.value)} />
                  </label>
                  <label htmlFor="hero-check-out">
                    <span>{t.checkOutLabel}</span>
                    <input id="hero-check-out" type="date" min={heroCheckIn || undefined} value={heroCheckOut} onChange={(event) => setHeroCheckOut(event.target.value)} />
                  </label>
                  <label htmlFor="hero-guests">
                    <span>{t.adultsLabel}</span>
                    <select id="hero-guests" value={heroGuests} onChange={(event) => setHeroGuests(event.target.value)}>
                      {Array.from({ length: 12 }, (_, index) => index + 1).map((count) => (
                        <option key={count} value={String(count)}>{count} {count === 1 ? t.oneAdult : t.manyAdults}</option>
                      ))}
                    </select>
                  </label>
                  <label htmlFor="hero-children">
                    <span>{t.childrenLabel}</span>
                    <select id="hero-children" value={heroChildren} onChange={(event) => setHeroChildren(event.target.value)}>
                      {Array.from({ length: 11 }, (_, count) => count).map((count) => (
                        <option key={count} value={String(count)}>{count === 0 ? t.noChildren : `${count} ${count === 1 ? t.oneChild : t.manyChildren}`}</option>
                      ))}
                    </select>
                  </label>
                  <label htmlFor="hero-property-type">
                    <span>{t.propertyType}</span>
                    <select
                      id="hero-property-type"
                      value={heroPropertyType}
                      onChange={(event) => setHeroPropertyType(event.target.value)}
                    >
                      <option value="All">{t.allStays}</option>
                      <option value="Homes">{t.homesApartments}</option>
                      <option value="Hotels">{t.hotelsNav}</option>
                      <option value="Apartment">Appartements</option>
                      {propertyTypeValues.filter((propertyType) => propertyType !== "Apartment").map((propertyType) => (
                        <option key={propertyType} value={propertyType}>
                          {t.propertyTypeNames[propertyType]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label htmlFor="hero-budget">
                    <span>{t.heroBudget} ({heroPriceUnit})</span>
                    <div className="hero-budget-control">
                      <input
                        id="hero-budget"
                        type="number"
                        min="0"
                        step="any"
                        placeholder="—"
                        value={heroBudget}
                        onChange={(event) => setHeroBudget(event.target.value)}
                      />
                      <select
                        aria-label={t.currency}
                        value={heroCurrency}
                        onChange={(event) => setHeroCurrency(event.target.value)}
                      >
                        {SUPPORTED_CURRENCIES.map((currencyCode) => <option key={currencyCode} value={currencyCode}>{currencyCode}</option>)}
                      </select>
                    </div>
                  </label>
                  <button className="primary hero-search-button" type="submit">
                    <span aria-hidden="true">⌕</span>
                    {t.heroSearchButton}
                  </button>
                </div>
              </form>

            </div>

            <div className="hero-visual">
              <img
                src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1800&q=90"
                alt={t.heroImageAlt}
                fetchPriority="high"
              />
              <div className="hero-visual-caption">
                <span className="hero-visual-mark" aria-hidden="true">✦</span>
                <div>
                  <strong>{t.slogan}</strong>
                  <p>{t.destinationsWorldwide}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <nav className="home-quick-links" aria-label={t.homepageShortcuts}>
          <a className="home-quick-link home-quick-link-primary" href="#properties" onClick={(event) => { event.preventDefault(); setAppView("explore"); navigateToHome("#properties"); }}>
            <span className="home-quick-icon" aria-hidden="true">⌕</span>
            <span><strong>{t.exploreStays}</strong><small>{t.findYourPlace}</small></span>
          </a>
          <a className="home-quick-link" href="#categories" onClick={(event) => { event.preventDefault(); setAppView("explore"); navigateToHome("#categories"); }}>
            <span className="home-quick-icon" aria-hidden="true">▦</span>
            <span><strong>{t.homeCategories}</strong><small>{t.homeCategoriesDesc}</small></span>
          </a>
          <button className="home-quick-link" type="button" onClick={openFavorites}>
            <span className="home-quick-icon" aria-hidden="true">♡</span>
            <span><strong>{t.favoritesLabel}</strong><small>{t.savedStays}</small></span>
          </button>
          <button className="home-quick-link" type="button" onClick={() => {
            if (requireLogin()) openPropertyForm();
          }}>
            <span className="home-quick-icon" aria-hidden="true">＋</span>
            <span><strong>{t.listYourProperty}</strong><small>{t.forHosts}</small></span>
          </button>
        </nav>

        <HotelMarketplace
          sharedDestination={heroLocation}
          sharedCheckIn={heroCheckIn}
          sharedCheckOut={heroCheckOut}
          sharedGuests={heroGuests}
          sharedChildren={heroChildren}
          sharedStayType={appView === "hotels" ? "Hotels" : heroPropertyType}
          hideSearchBar
          supabase={supabase}
          user={user}
          lang={lang}
          baseT={t}
          onRequireLogin={requireLogin}
          favorites={favorites}
          onToggleFavorite={toggleFavorite}
          onManageHotel={openHotelManagement}
          isHost={false}
        />

        <section className="featured-section" id="featured" style={{ display: heroPropertyType === "Hotels" ? "none" : undefined }}>
          <div className="section-heading">
            <div>
              <p className="eyebrow">{t.eyebrow}</p>
              <h2>{t.featuredTitle}</h2>
              <p>{t.featuredDesc}</p>
            </div>
            <a className="text-link" href="#properties" onClick={(event) => { event.preventDefault(); setAppView("explore"); navigateToHome("#properties"); }}>
              {t.exploreBtn} <span aria-hidden="true">→</span>
            </a>
          </div>
          {loading ? (
            <p className="featured-empty" role="status">{t.loading}</p>
          ) : liveProperties.length > 0 ? (
            <div className="property-grid featured-grid">
              {liveProperties.slice(0, 3).map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  reviewSummary={propertyReviewSummaries[String(property.id)]}
                  favorite={favorites.includes(String(property.id))}
                  availabilityInfo={getAvailabilityFor(property)}
                  onToggleFavorite={() => toggleFavorite(property.id)}
                  onSelect={() => navigateToProperty(property)}
                  formatPrice={formatPrice}
                  lang={lang}
                  t={t}
                />
              ))}
            </div>
          ) : (
            <div className="featured-empty">
              <span aria-hidden="true">⌂</span>
              <p>{supabase ? t.featuredEmpty : t.listingsNotConfigured}</p>
            </div>
          )}
        </section>

        <section className="home-trust-strip" aria-label={t.homeBenefits}>
          <div className="home-trust-item"><span aria-hidden="true">◎</span><strong>{t.multipleDestinations}</strong></div>
          <div className="home-trust-item"><span aria-hidden="true">◇</span><strong>{t.secureRequests}</strong></div>
          <div className="home-trust-item"><span aria-hidden="true">◉</span><strong>{t.dedicatedSupport}</strong></div>
          <div className="home-trust-item"><span aria-hidden="true">☆</span><strong>{t.trustedCommunity}</strong></div>
        </section>

        <section className="categories-section" id="categories" style={{ display: heroPropertyType === "Hotels" ? "none" : undefined }}>
          <div className="section-heading">
            <div>
              <p className="eyebrow">{t.discover}</p>
              <h2>{t.browseCategories}</h2>
            </div>
          </div>
          <div className="category-grid">
            {[
              { value: "Apartment", icon: "▱" },
              { value: "House", icon: "⌂" },
              { value: "Villa", icon: "◇" },
              { value: "Studio", icon: "▣" },
            ].map((category) => {
              const count = liveProperties.filter((property) => property.property_type === category.value).length;
              return (
                <button
                  className="category-card"
                  key={category.value}
                  type="button"
                  onClick={() => selectPropertyCategory(category.value)}
                  aria-label={`${t.propertyTypeNames[category.value]} · ${count} ${t.listingCount}`}
                >
                  <span aria-hidden="true">{category.icon}</span>
                  <strong>{t.propertyTypeNames[category.value]}</strong>
                  <small className="category-count">{count} {t.listingCount}</small>
                  <span className="category-arrow" aria-hidden="true">↗</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="properties-section" id="properties" style={{ display: heroPropertyType === "Hotels" ? "none" : undefined }}>
          <div className="section-heading">
            <div>
              <p className="eyebrow">{t.discover}</p>
              <h2>{showFavorites ? t.yourFavorites : t.properties}</h2>
              <p>{t.propertyDesc}</p>
            </div>
            <button className="primary" onClick={() => {
              if (requireLogin()) openPropertyForm();
            }}>
              + {t.add}
            </button>
          </div>

          <div className="search-bar">
            <input
              aria-label={t.search}
              placeholder={t.search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              aria-label={t.listingPurpose}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="All">{t.all}</option>
              {listingPurposeOptions.map(({ value, label }) => (
                <option key={value} value={value}>{t[label]}</option>
              ))}
            </select>

            <select
              className="search-sort-select"
              aria-label={t.sortBy}
              title={t.sortBy}
              value={advancedFilters.sort}
              onChange={(e) => setAdvancedFilters((current) => ({
                ...current,
                sort: e.target.value
              }))}
            >
              <option value="newest">{t.newestFirst}</option>
              <option value="priceAscending">{t.priceAscending}</option>
              <option value="priceDescending">{t.priceDescending}</option>
            </select>

            {showFavorites && (
              <button className="clear-btn" onClick={() => setShowFavorites(false)}>
                {t.showAll}
              </button>
            )}

            <button
              className="secondary advanced-filter-toggle"
              type="button"
              aria-expanded={advancedFiltersOpen}
              aria-controls="advanced-property-filters"
              onClick={() => setAdvancedFiltersOpen((current) => !current)}
            >
              {t.advancedFilters}
              {activeAdvancedFilterCount > 0 && (
                <span className="active-filter-count">
                  {activeAdvancedFilterCount}
                </span>
              )}
            </button>
            <button
              className={`secondary search-map-toggle${searchMapOpen ? " is-active" : ""}`}
              type="button"
              aria-pressed={searchMapOpen}
              onClick={() => setSearchMapOpen((current) => !current)}
            >
              <span aria-hidden="true">⌖</span>
              {t.mapLabel}
            </button>
          </div>

          {advancedFiltersOpen && (
            <div className="advanced-filter-panel" id="advanced-property-filters">
              <div className="advanced-filter-grid">
                <div className="search-filter-field">
                  <label htmlFor="search-country">{t.country}</label>
                  <input
                    id="search-country"
                    type="text"
                    value={advancedFilters.country === "All" ? "" : advancedFilters.country}
                    placeholder={t.allCountriesPlaceholder}
                    onChange={(e) => setAdvancedFilters((current) => ({
                      ...current,
                      country: e.target.value.trim() || "All"
                    }))}
                  />
                </div>

                <div className="search-filter-field">
                  <label htmlFor="search-city">{t.city}</label>
                  <input
                    id="search-city"
                    value={advancedFilters.city}
                    onChange={(e) => setAdvancedFilters((current) => ({
                      ...current,
                      city: e.target.value
                    }))}
                  />
                </div>

                <div className="search-filter-field">
                  <label htmlFor="search-purpose">{t.listingPurpose}</label>
                  <select
                    id="search-purpose"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="All">{t.allOptions}</option>
                    {listingPurposeOptions.map(({ value, label }) => (
                      <option key={value} value={value}>{t[label]}</option>
                    ))}
                  </select>
                </div>

                <div className="search-filter-field">
                  <label htmlFor="search-property-type">{t.propertyType}</label>
                  <select
                    id="search-property-type"
                    value={advancedFilters.propertyType}
                    onChange={(e) => setAdvancedFilters((current) => ({
                      ...current,
                      propertyType: e.target.value
                    }))}
                  >
                    <option value="All">{t.allOptions}</option>
                    {propertyTypeValues.map((propertyType) => (
                      <option key={propertyType} value={propertyType}>
                        {t.propertyTypeNames[propertyType]}
                      </option>
                    ))}
                    <option value="Unspecified">{t.unspecified}</option>
                  </select>
                </div>

                <div className="search-filter-field">
                  <label htmlFor="search-currency">{t.currency}</label>
                  <select
                    id="search-currency"
                    value={advancedFilters.currency}
                    onChange={(e) => setAdvancedFilters((current) => ({
                      ...current,
                      currency: e.target.value
                    }))}
                  >
                    <option value="All">{t.allOptions}</option>
                    {SUPPORTED_CURRENCIES.map((currencyCode) => <option key={currencyCode} value={currencyCode}>{currencyCode}</option>)}
                  </select>
                </div>

                <div className="search-filter-field">
                  <label htmlFor="search-min-price">
                    {t.minimumPrice} ({searchPriceUnit})
                  </label>
                  <input
                    id="search-min-price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={advancedFilters.minimumPrice}
                    onChange={(e) => setAdvancedFilters((current) => ({
                      ...current,
                      minimumPrice: e.target.value
                    }))}
                  />
                </div>

                <div className="search-filter-field">
                  <label htmlFor="search-max-price">
                    {t.maximumPrice} ({searchPriceUnit})
                  </label>
                  <input
                    id="search-max-price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={advancedFilters.maximumPrice}
                    onChange={(e) => setAdvancedFilters((current) => ({
                      ...current,
                      maximumPrice: e.target.value
                    }))}
                  />
                </div>

                <div className="search-filter-field">
                  <label htmlFor="search-min-area">{t.minimumArea}</label>
                  <input
                    id="search-min-area"
                    type="number"
                    min="0"
                    step="0.01"
                    value={advancedFilters.minimumArea}
                    onChange={(e) => setAdvancedFilters((current) => ({
                      ...current,
                      minimumArea: e.target.value
                    }))}
                  />
                </div>

                <div className="search-filter-field">
                  <label htmlFor="search-max-area">{t.maximumArea}</label>
                  <input
                    id="search-max-area"
                    type="number"
                    min="0"
                    step="0.01"
                    value={advancedFilters.maximumArea}
                    onChange={(e) => setAdvancedFilters((current) => ({
                      ...current,
                      maximumArea: e.target.value
                    }))}
                  />
                </div>

                <div className="search-filter-field">
                  <label htmlFor="search-min-bedrooms">{t.minimumBedrooms}</label>
                  <input
                    id="search-min-bedrooms"
                    type="number"
                    min="0"
                    step="1"
                    value={advancedFilters.minimumBedrooms}
                    onChange={(e) => setAdvancedFilters((current) => ({
                      ...current,
                      minimumBedrooms: e.target.value
                    }))}
                  />
                </div>

                <div className="search-filter-field">
                  <label htmlFor="search-min-bathrooms">{t.minimumBathrooms}</label>
                  <input
                    id="search-min-bathrooms"
                    type="number"
                    min="0"
                    step="1"
                    value={advancedFilters.minimumBathrooms}
                    onChange={(e) => setAdvancedFilters((current) => ({
                      ...current,
                      minimumBathrooms: e.target.value
                    }))}
                  />
                </div>

                <div className="search-filter-field">
                  <label htmlFor="search-sort">{t.sortBy}</label>
                  <select
                    id="search-sort"
                    value={advancedFilters.sort}
                    onChange={(e) => setAdvancedFilters((current) => ({
                      ...current,
                      sort: e.target.value
                    }))}
                  >
                    <option value="newest">{t.newestFirst}</option>
                    <option value="priceAscending">{t.priceAscending}</option>
                    <option value="priceDescending">{t.priceDescending}</option>
                  </select>
                </div>
              </div>

              <p className="search-currency-hint">{t.currencyPriceHint}</p>
              <div className="advanced-filter-actions">
                <button
                  className="secondary"
                  type="button"
                  onClick={clearSearchFilters}
                >
                  {t.clearAllFilters}
                </button>
              </div>
            </div>
          )}

          <div className={`search-discovery-layout${searchMapOpen ? " has-map" : ""}`}>
            <div className="search-listings-column">
              <div className="search-results-summary" aria-live="polite">
                <strong>{searchResultCount}</strong> {t.matchingProperties}
                {searchLoading && (
                  <span className="search-loading">{t.searchingProperties}</span>
                )}
              </div>
              {searchError && <p className="search-error" role="alert">{searchError}</p>}

              {loading && <p>{t.loading}</p>}
              {message && (
                <p className="search-error" role="alert">
                  {t.propertiesLoadError}{message}
                </p>
              )}

              {!loading && (
                <div className="property-grid">
                  {filtered.map((p) => (
                    <PropertyCard
                      key={p.id}
                      property={p}
                      reviewSummary={propertyReviewSummaries[String(p.id)]}
                      favorite={favorites.includes(String(p.id))}
                      availabilityInfo={getAvailabilityFor(p)}
                      onToggleFavorite={() => toggleFavorite(p.id)}
                      onSelect={() => navigateToProperty(p)}
                      formatPrice={formatPrice}
                      lang={lang}
                      t={t}
                    />
                  ))}
                </div>
              )}

              {!loading && filtered.length === 0 && (
                <div className="empty-state">
                  <h3>{t.noProperties}</h3>
                  <p>{supabase ? t.noPropertiesDesc : t.listingsNotConfigured}</p>
                  <button className="primary" onClick={clearSearchFilters}>
                    {t.reset}
                  </button>
                </div>
              )}
            </div>

            {searchMapOpen && (
              <aside className="search-map-column" aria-label={t.mapLabel}>
                <SearchResultsMap
                  properties={searchResults}
                  onSelect={navigateToProperty}
                  onBoundsChange={setMapSearchBounds}
                  formatPrice={formatPrice}
                  favorites={favorites}
                  onToggleFavorite={(propertyId) => toggleFavorite(propertyId)}
                  reviewSummaries={propertyReviewSummaries}
                  occupancyPeriods={[...occupancyPeriods, ...acceptedBookingDates]}
                  availabilityLoading={availabilityLoadingForCurrentProperties}
                  availabilityError={occupancyError}
                  lang={lang}
                  onClose={() => setSearchMapOpen(false)}
                />
                {mapSearchBounds && (
                  <div className="map-area-search-status" aria-live="polite">
                    <span>{t.visibleMapResults}</span>
                    <button type="button" onClick={() => setMapSearchBounds(null)}>
                      {t.showAllResults}
                    </button>
                  </div>
                )}
              </aside>
            )}
          </div>
        </section>

        <section className="why-section">
          <div className="why-heading">
            <p className="eyebrow">{t.eyebrow}</p>
            <h2>{t.whyTitle}</h2>
            <p>{t.whyDesc}</p>
          </div>
          <div className="why-grid">
            <article className="why-card">
              <span className="why-icon" aria-hidden="true">⌂</span>
              <h3>{t.whyLiveTitle}</h3>
              <p>{t.whyLiveDesc}</p>
            </article>
            <article className="why-card">
              <span className="why-icon" aria-hidden="true">✦</span>
              <h3>{t.whyToolsTitle}</h3>
              <p>{t.whyToolsDesc}</p>
            </article>
            <article className="why-card">
              <span className="why-icon" aria-hidden="true">◎</span>
              <h3>{t.whyMarketsTitle}</h3>
              <p>{t.whyMarketsDesc}</p>
            </article>
          </div>
        </section>

        <section className="support-section" id="support">
          <div className="support-intro">
            <p className="eyebrow">{t.supportAvailability}</p>
            <h2>{t.supportTitle}</h2>
            <p>{t.supportDesc}</p>
          </div>
          {user ? <button className="primary support-open-ticket" type="button" onClick={() => {
            setAppView("manage-support");
            window.setTimeout(() => {
              document.getElementById("support-center")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 160);
          }}>{t.supportCenterTitle}</button> : <p className="support-login-note">{t.supportLoginNote}</p>}
          <div className="support-contact-grid">
            <a className="support-contact-card support-phone-card" href="tel:+212773237753">
              <span className="support-contact-icon" aria-hidden="true">☎</span>
              <span className="support-contact-copy"><small>{t.supportPhone}</small><strong dir="ltr">0773237753</strong></span>
              <span className="support-contact-arrow" aria-hidden="true">↗</span>
            </a>
            <a className="support-contact-card support-email-card" href="mailto:locahome.app@gmail.com">
              <span className="support-contact-icon" aria-hidden="true">✉</span>
              <span className="support-contact-copy"><small>{t.supportEmail}</small><strong dir="ltr">locahome.app@gmail.com</strong></span>
              <span className="support-contact-arrow" aria-hidden="true">↗</span>
            </a>
          </div>
        </section>

        <section className="dashboard-section" id="dashboard">
          {user ? (
            <>
              <aside className="dashboard-sidebar">
                <BrandLogo className="dashboard-sidebar-brand" />
                <div className="dashboard-sidebar-profile">
                  <UserAvatar
                    url={profile?.avatar_url}
                    name={profile?.full_name || user.email}
                    className="dashboard-sidebar-avatar"
                    unknownLabel={t.profile}
                  />
                  <strong>{profile?.full_name || user.email}</strong>
                  {profile?.verified_at && <span className="dashboard-sidebar-verified">✓ {t.profileVerified}</span>}
                </div>
                <button
                  type="button"
                  className={appView === "manage" ? "dashboard-sidebar-home is-active" : "dashboard-sidebar-home"}
                  onClick={() => {
                    setAppView("manage");
                    window.scrollTo({ top: document.getElementById("dashboard")?.offsetTop || 0, behavior: "smooth" });
                  }}
                >
                  <span aria-hidden="true">⌂</span>{t.dashboard}
                </button>
                <div className="dashboard-sidebar-caption">{t.dashboardNavigation}</div>
              <nav className={canManageListings ? "dashboard-nav dashboard-nav-owner" : "dashboard-nav dashboard-nav-tenant"} aria-label={t.dashboardNavigation}>
                {canManageListings && (
                  <>
                    <button type="button" className="dashboard-nav-reservations" onClick={() => openDashboardPage("manage-reservations", "reservations")}>
                      <span aria-hidden="true">▣</span>{t.reservations}
                      {(tenantBookings.length + ownerBookings.length) > 0 && <span className="dashboard-nav-count">{tenantBookings.length + ownerBookings.length > 99 ? "99+" : tenantBookings.length + ownerBookings.length}</span>}
                    </button>
                    <button type="button" onClick={() => openDashboardPage("manage-requests", "booking-requests")}><span aria-hidden="true">↗</span>{t.bookingRequests}</button>
                    <button type="button" onClick={() => openDashboardPage("manage-listings", "properties-dashboard")}><span aria-hidden="true">⌂</span>{t.myListings}</button>
                    <button type="button" onClick={openHotelManagement}><span aria-hidden="true">▤</span>{t.myHotel}</button>
                    <button type="button" onClick={() => openDashboardPage("manage-settings", "host-settings")}><span aria-hidden="true">⚙</span>{t.hostSettings}</button>
                  </>
                )}
                {canRequestRentalBookings && (
                  <>
                    <button type="button" onClick={() => openDashboardPage("manage-bookings", "bookings")}><span aria-hidden="true">▤</span>{t.myBookings}<span className="dashboard-nav-count">{tenantBookings.length || ""}</span></button>
                    <button type="button" onClick={() => openDashboardPage("manage-stays", "stays")}><span aria-hidden="true">◷</span>{t.upcomingAndActive}</button>
                    <button type="button" onClick={() => openDashboardPage("manage-history", "booking-history")}><span aria-hidden="true">◴</span>{t.bookingHistory}</button>
                    <button type="button" onClick={() => openDashboardPage("manage-favorites", "favorites-dashboard")}><span aria-hidden="true">♡</span>{t.myFavorites}</button>
                  </>
                )}
                <button type="button" onClick={() => openDashboardPage("manage-messages", "messages")}><span aria-hidden="true">✉</span>{t.messages}{unreadMessageCount > 0 && <span className="dashboard-nav-count">{unreadMessageCount > 99 ? "99+" : unreadMessageCount}</span>}</button>
                <button type="button" onClick={() => { openDashboardPage("manage-messages", "messages"); setNotificationPanelOpen(true); }}><span aria-hidden="true">♧</span>{t.notifications}{visibleNotificationUnreadCount > 0 && <span className="dashboard-nav-count">{visibleNotificationUnreadCount > 99 ? "99+" : visibleNotificationUnreadCount}</span>}</button>
                <button type="button" onClick={() => openDashboardPage("manage-trust", "trust-center")}><span aria-hidden="true">✓</span>{t.profileSettings}</button>
                <button type="button" onClick={() => openDashboardPage("manage-support", "support-center")}><span aria-hidden="true">?</span>{t.supportCenterTitle}</button>
              </nav>
                <div className="dashboard-sidebar-footer">
                  <span aria-hidden="true">✦</span>
                  <strong>LocaHome</strong>
                  <small>{t.dashboardSubtitle}</small>
                </div>
        
              </aside>

              <div className="dashboard-main-content">
              <header
                className="dashboard-welcome"
                style={{ "--dashboard-hero-image": `url("${dashboardHero}")` }}
              >
                <div className="dashboard-welcome-copy">
                  <span className="dashboard-welcome-kicker">LocaHome · {t.dashboard}</span>
                  <h2>{t.dashboard}</h2>
                  <p>{t.dashboardSubtitle}</p>
                  <button
                    type="button"
                    className="dashboard-welcome-cta"
                    onClick={() => openDashboardPage(
                      canManageListings ? "manage-listings" : "manage-bookings",
                      canManageListings ? "properties-dashboard" : "bookings"
                    )}
                  >
                    {canManageListings ? t.myListings : t.myBookings}
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
                {canManageListings && <button
                  type="button"
                  className="dashboard-hotel-entry"
                  onClick={openHotelManagement}
                >
                  <span aria-hidden="true">▤</span>
                  {t.addHotelRiad}
                </button>}
              </header>
              {appView === "manage-support" && <SupportCenter userId={userId} t={t} />}
              {appView === "manage-trust" && (
                <DashboardTrustCenter
                  userId={userId}
                  t={t}
                  bookingTrustError={[
                    trustDataError,
                    propertyReviewSummaryError
                  ].filter(Boolean).join(" · ")}
                  onCompleteProfile={openProfileEditor}
                />
              )}

              {appView.startsWith("manage-") && (
                <button
                  className="dashboard-page-back secondary"
                  type="button"
                  onClick={() => {
                    setAppView("manage");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  <span aria-hidden="true">←</span>
                  {t.backDashboard}
                </button>
              )}

              {appView === "manage" && (
                <section className="dashboard-quick-actions dashboard-tenant-quick-actions" aria-label={t.dashboardNavigation}>
                  {canManageListings && <button type="button" onClick={() => openDashboardPage("manage-reservations", "reservations")}><span className="dashboard-quick-icon is-blue" aria-hidden="true">▣</span><span><strong>{t.reservations}</strong><small>{t.bookingRequests}</small></span><span className="dashboard-quick-arrow">›</span></button>}
                  {canRequestRentalBookings && <button type="button" onClick={() => openDashboardPage("manage-bookings", "bookings")}><span className="dashboard-quick-icon is-cyan" aria-hidden="true">▤</span><span><strong>{t.myBookings}</strong><small>{t.sentRequestsDesc}</small></span><span className="dashboard-quick-arrow">›</span></button>}
                  {canRequestRentalBookings && <button type="button" onClick={() => openDashboardPage("manage-stays", "stays")}><span className="dashboard-quick-icon is-green" aria-hidden="true">◷</span><span><strong>{t.upcomingAndActive}</strong><small>{t.upcomingStays}</small></span><span className="dashboard-quick-arrow">›</span></button>}
                  {canRequestRentalBookings && <button type="button" onClick={() => openDashboardPage("manage-favorites", "favorites-dashboard")}><span className="dashboard-quick-icon is-violet" aria-hidden="true">♡</span><span><strong>{t.myFavorites}</strong><small>{t.saved}</small></span><span className="dashboard-quick-arrow">›</span></button>}
                  <button type="button" onClick={() => openDashboardPage("manage-messages", "messages")}><span className="dashboard-quick-icon is-teal" aria-hidden="true">✉</span><span><strong>{t.messages}</strong><small>{unreadMessageCount}</small></span><span className="dashboard-quick-arrow">›</span></button>
                  <button type="button" onClick={() => { openDashboardPage("manage-messages", "messages"); setNotificationPanelOpen(true); }}><span className="dashboard-quick-icon is-orange" aria-hidden="true">♧</span><span><strong>{t.notifications}</strong><small>{visibleNotificationUnreadCount}</small></span><span className="dashboard-quick-arrow">›</span></button>
                </section>
              )}

              {appView === "manage" && (canManageListings || canRequestRentalBookings) && (
                <section className="dashboard-overview" id="bookings">
                  <div className="dashboard-heading">
                    <h3>{t.bookings}</h3>
                    <button
                      className="secondary dashboard-refresh"
                      type="button"
                      disabled={bookingsLoading}
                      onClick={() => setBookingRefreshTick((current) => current + 1)}
                    >
                      {t.tryAgain}
                    </button>
                  </div>
                  {bookingsError && (
                    <p className="availability-error" role="alert">{bookingsError}</p>
                  )}
                  {trustDataError && (
                    <p className="availability-error" role="alert">{trustDataError}</p>
                  )}
                  {bookingsLoading && (
                    <p className="availability-state" role="status">{t.loading}</p>
                  )}
                  <div className="dashboard-stats">
                    <div className="stat-card">
                      <span className="stat-icon" aria-hidden="true">◷</span>
                      <div>
                        <h3>{bookingsLoading || bookingsError
                          ? "—"
                          : upcomingStayEntries.length}</h3>
                        <p>{t.upcomingStays}</p>
                      </div>
                    </div>
                    <div className="stat-card">
                      <span className="stat-icon" aria-hidden="true">⌂</span>
                      <div>
                        <h3>{bookingsLoading || bookingsError
                          ? "—"
                          : activeStayEntries.length}</h3>
                        <p>{t.activeStays}</p>
                      </div>
                    </div>
                    <div className="stat-card">
                      <span className="stat-icon" aria-hidden="true">↗</span>
                      <div>
                        <h3>{bookingsLoading || bookingsError
                          ? "—"
                          : canManageListings
                            ? pendingRequestEntries.length
                            : tenantBookings.filter((booking) => booking.status === "pending").length}</h3>
                        <p>{canManageListings ? t.bookingRequests : t.myBookings}</p>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {appView === "manage-hotels" && (
                <section
                  className="dashboard-role-section dashboard-hotel-management-page"
                  id="my-hotel"
                  style={{ display: "block", visibility: "visible", opacity: 1, height: "auto", minHeight: 320, overflow: "visible", position: "relative", zIndex: 1 }}
                >
                  <div className="dashboard-heading">
                    <div>
                      <h3>{t.hotelManagementTitle}</h3>
                      <p>{t.hotelManagementDesc}</p>
                    </div>
                  </div>
                  <div style={{ display: "block", visibility: "visible", opacity: 1, minHeight: 220 }}>
                    <HotelOwnerDashboard key={`hotel-owner-${user?.id || "guest"}-${appView}`} supabase={supabase} user={user} lang={lang} baseT={t} />
                  </div>
                </section>
              )}

              {appView === "manage-settings" && (
                <HostSettings supabase={supabase} user={user} lang={lang} />
              )}

              {appView === "manage-trust" && renderProfileSection()}


              {canManageListings && appView === "manage-listings" && (
                <div
                  className="dashboard-role-section dashboard-listings-section"
                  id="properties-dashboard"
                >
                  <div className="dashboard-heading">
                    <h3>{t.myListings}</h3>
                    <button className="primary" onClick={openPropertyForm}>
                      + {t.add}
                    </button>
                  </div>
                  {propertyDeleteError && <p className="property-form-error" role="alert">{propertyDeleteError}</p>}
                  {propertyDeleteNotice && <p className="property-form-success" role="status">{propertyDeleteNotice}</p>}
                  {ownedProperties.length > 0 ? (
                    <div className="dashboard-list">
                      {ownedProperties.map((property) => {
                        const availability = getAvailabilityFor(property);
                        const status = availability?.status === "rented"
                          ? "rented"
                          : property.availability_status || "available";
                        return (
                          <div className="dashboard-property-group" key={property.id}>
                            <div className="dashboard-item">
                              <img src={property.image} alt={property.title} />
                              <div>
                                <strong>{property.title}</strong>
                                <p>{property.city}</p>
                                <span>{formatPropertyPrice(property, formatPrice, t)}</span>
                              </div>
                              <button
                                className="secondary"
                                type="button"
                                onClick={() => openPropertyEditor(property)}
                              >
                                {t.editProperty}
                              </button>
                              <button
                                className="view-btn"
                                type="button"
                                onClick={() => navigateToProperty(property)}
                              >
                                {t.viewShort}
                              </button>
                              <button
                                className="secondary listing-delete-button"
                                type="button"
                                disabled={deletingPropertyId !== null}
                                onClick={() => deleteOwnedProperty(property)}
                              >
                                {deletingPropertyId === String(property.id) ? t.listingDeleting : t.delete}
                              </button>
                            </div>
                            {property.type === "Rent" && (
                              <PropertyAvailabilityManager
                                property={property}
                                periods={occupancyPeriods}
                                acceptedPeriods={acceptedBookingDates}
                                availability={availability}
                                status={status}
                                loading={availabilityLoadingForCurrentProperties}
                                error={occupancyError}
                                onRetryAvailability={retryOccupancyLoad}
                                lang={lang}
                                t={t}
                                onSetStatus={setPropertyAvailabilityStatus}
                                onCreatePeriod={createOccupancyPeriod}
                                onUpdatePeriod={updateOccupancyPeriod}
                                onCancelPeriod={cancelOccupancyPeriod}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="dashboard-empty">{t.noListings}</p>
                  )}
                  {archivedOwnedProperties.length > 0 && (
                    <details className="dashboard-archived-list">
                      <summary>{t.archivedListings} ({archivedOwnedProperties.length})</summary>
                      <div className="dashboard-list">
                        {archivedOwnedProperties.map((property) => (
                          <div className="dashboard-item" key={property.id}>
                            <div>
                              <strong>{property.title}</strong>
                              <p>{property.city}</p>
                            </div>
                            <button
                              className="secondary"
                              type="button"
                              disabled={deletingPropertyId !== null}
                              onClick={() => restoreOwnedProperty(property)}
                            >
                              {deletingPropertyId === String(property.id) ? t.listingDeleting : t.restoreListing}
                            </button>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                  <div className="host-hotel-listings-block">
                    <HotelOwnerDashboard supabase={supabase} user={user} lang={lang} baseT={t} />
                  </div>
                </div>
              )}

              {appView === "manage-reservations" && (
                <section className="dashboard-role-section dashboard-reservations-page" id="reservations">
                  <div className="dashboard-heading dashboard-reservations-heading">
                    <div>
                      <p className="dashboard-reservations-eyebrow">{t.stayManagementEyebrow}</p>
                      <h3>{t.reservations}</h3>
                      <p>{t.stayManagementIntro}</p>
                    </div>
                    <button className="secondary dashboard-refresh" type="button" disabled={bookingsLoading} onClick={() => setBookingRefreshTick((current) => current + 1)}>
                      <span aria-hidden="true">↻</span> {t.refresh}
                    </button>
                  </div>

                  <div className="dashboard-reservations-stats">
                    <article className="dashboard-reservation-stat">
                      <span className="dashboard-reservation-stat-icon">▣</span>
                      <div><strong>{allReservationEntries.length}</strong><span>{t.totalReservations}</span></div>
                    </article>
                    <article className="dashboard-reservation-stat is-pending">
                      <span className="dashboard-reservation-stat-icon">◷</span>
                      <div><strong>{pendingReservationCount}</strong><span>{t.awaitingResponse}</span></div>
                    </article>
                    <article className="dashboard-reservation-stat is-upcoming">
                      <span className="dashboard-reservation-stat-icon">⌂</span>
                      <div><strong>{upcomingReservationCount}</strong><span>{t.upcomingStays}</span></div>
                    </article>
                  </div>

                  <OwnerEarningsPanel bookings={ownerBookings} lang={lang} />

                  <OwnerBookingCalendar bookings={ownerBookings} lang={lang} t={t} />

                  <div className="dashboard-reservations-toolbar">
                    <label className="dashboard-reservations-search">
                      <span aria-hidden="true">⌕</span>
                      <input
                        type="search"
                        value={reservationSearch}
                        onChange={(event) => setReservationSearch(event.target.value)}
                        placeholder={t.searchBookingsPlaceholder}
                      />
                    </label>
                    <div className="dashboard-reservations-filters" role="group" aria-label={t.filterReservationsByStatus}>
                      {reservationFilters.map((filterOption) => (
                        <button
                          key={filterOption.value}
                          type="button"
                          className={reservationStatusFilter === filterOption.value ? "is-active" : ""}
                          aria-pressed={reservationStatusFilter === filterOption.value}
                          onClick={() => setReservationStatusFilter(filterOption.value)}
                        >
                          {filterOption.label}
                          {filterOption.value === "all" && <span>{allReservationEntries.length}</span>}
                        </button>
                      ))}
                    </div>
                  </div>

                  {bookingsError && <p className="availability-error" role="alert">{bookingsError}</p>}
                  {trustDataError && <p className="availability-error" role="alert">{trustDataError}</p>}
                  {bookingsLoading ? (
                    <p className="availability-state" role="status">{t.loading}</p>
                  ) : filteredReservationEntries.length === 0 ? (
                    <div className="dashboard-reservations-empty">
                      <span aria-hidden="true">▣</span>
                      <h4>{t.noReservationsFound}</h4>
                      <p>{reservationSearch || reservationStatusFilter !== "all"
                        ? (t.tryChangingSearch)
                        : (t.newRequestsAppear)}</p>
                      {(reservationSearch || reservationStatusFilter !== "all") && (
                        <button type="button" className="secondary" onClick={() => { setReservationSearch(""); setReservationStatusFilter("all"); }}>
                          {t.clearFilters}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="dashboard-reservations-results">
                      {filteredOwnerReservations.length > 0 && (
                        <div className="dashboard-reservations-group">
                          <div className="dashboard-reservations-group-title">
                            <h4>{t.incomingRequests}</h4>
                            <span>{filteredOwnerReservations.length}</span>
                          </div>
                          {renderBookingCards(filteredOwnerReservations)}
                        </div>
                      )}
                      {filteredTenantReservations.length > 0 && (
                        <div className="dashboard-reservations-group">
                          <div className="dashboard-reservations-group-title">
                            <h4>{t.myBookingRequests}</h4>
                            <span>{filteredTenantReservations.length}</span>
                          </div>
                          {renderBookingCards(filteredTenantReservations)}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="dashboard-hotel-reservations-section">
                    <HotelOwnerDashboard supabase={supabase} user={user} lang={lang} baseT={t} bookingsOnly preferredHotelId={focusedHotelId} />
                  </div>
                </section>
              )}

              {appView === "manage-bookings" && (
                <section className="dashboard-role-section dashboard-bookings-page dashboard-my-bookings-page" id="bookings">
                  <div className="dashboard-heading dashboard-my-bookings-heading">
                    <div>
                      <p className="dashboard-reservations-eyebrow">{t.stayManagementEyebrow}</p>
                      <h3>{t.myBookings}</h3>
                      <p>{t.sentRequestsDesc}</p>
                    </div>
                    <button className="secondary dashboard-refresh" type="button" disabled={bookingsLoading} onClick={() => setBookingRefreshTick((current) => current + 1)}>
                      <span aria-hidden="true">↻</span> {t.refresh}
                    </button>
                  </div>

                  <div className="dashboard-reservations-stats dashboard-my-bookings-stats">
                    <article className="dashboard-reservation-stat">
                      <span className="dashboard-reservation-stat-icon">▣</span>
                      <div><strong>{tenantBookings.length}</strong><span>{t.totalReservations}</span></div>
                    </article>
                    <article className="dashboard-reservation-stat is-pending">
                      <span className="dashboard-reservation-stat-icon">◷</span>
                      <div><strong>{tenantBookings.filter((booking) => booking.status === "pending").length}</strong><span>{t.awaitingResponse}</span></div>
                    </article>
                    <article className="dashboard-reservation-stat is-upcoming">
                      <span className="dashboard-reservation-stat-icon">⌂</span>
                      <div><strong>{tenantBookings.filter((booking) => booking.status === "accepted" && booking.check_out >= getCurrentDateKey()).length}</strong><span>{t.upcomingStays}</span></div>
                    </article>
                  </div>

                  <div className="dashboard-reservations-toolbar">
                    <label className="dashboard-reservations-search">
                      <span aria-hidden="true">⌕</span>
                      <input
                        type="search"
                        value={reservationSearch}
                        onChange={(event) => setReservationSearch(event.target.value)}
                        placeholder={t.searchBookingsPlaceholder}
                      />
                    </label>
                    <div className="dashboard-reservations-filters" role="group" aria-label={t.filterReservationsByStatus}>
                      {reservationFilters.map((filterOption) => (
                        <button
                          key={filterOption.value}
                          type="button"
                          className={reservationStatusFilter === filterOption.value ? "is-active" : ""}
                          aria-pressed={reservationStatusFilter === filterOption.value}
                          onClick={() => setReservationStatusFilter(filterOption.value)}
                        >
                          {filterOption.label}
                          {filterOption.value === "all" && <span>{tenantBookings.length}</span>}
                        </button>
                      ))}
                    </div>
                  </div>

                  {bookingsError && <p className="availability-error" role="alert">{bookingsError}</p>}
                  {trustDataError && <p className="availability-error" role="alert">{trustDataError}</p>}
                  {bookingsLoading ? (
                    <p className="availability-state" role="status">{t.loading}</p>
                  ) : filteredTenantReservations.length > 0 ? (
                    renderBookingCards(filteredTenantReservations)
                  ) : (
                    <div className="dashboard-reservations-empty">
                      <span aria-hidden="true">▣</span>
                      <h4>{tenantBookings.length === 0 ? t.noBookings : t.noReservationsFound}</h4>
                      <p>{tenantBookings.length === 0 ? t.newRequestsAppear : t.tryChangingSearch}</p>
                      {(reservationSearch || reservationStatusFilter !== "all") && (
                        <button type="button" className="secondary" onClick={() => { setReservationSearch(""); setReservationStatusFilter("all"); }}>
                          {t.clearFilters}
                        </button>
                      )}
                    </div>
                  )}
                  <HotelGuestBookings supabase={supabase} user={user} lang={lang} compact />
                </section>
              )}

              {(canManageListings || canRequestRentalBookings) && appView === "manage-stays" && (
                  <section
                    className="dashboard-role-section dashboard-stays-section"
                    id="stays"
                  >
                    <div className="dashboard-heading dashboard-stays-heading">
                      <div><h3>{t.upcomingAndActive}</h3><p className="dashboard-stays-map-hint">{lang === "ar" ? "تبع مواقع الإقامات المقبولة ديالك" : lang === "en" ? "See the locations of your accepted stays." : "Retrouvez sur la carte les logements de vos séjours acceptés."}</p></div>
                      <button className="secondary dashboard-stay-map-toggle" type="button" onClick={() => setTenantStayMapOpen((open) => !open)} aria-expanded={tenantStayMapOpen}>
                        <span aria-hidden="true">⌖</span> {tenantStayMapOpen ? (appVisualTranslations[lang]?.hideStayMap || "Close map") : (appVisualTranslations[lang]?.showStayMap || "View my stays on map")}
                      </button>
                    </div>
                    {tenantStayMapOpen && (
                      <div className="dashboard-tenant-stay-map" role="region" aria-label={t.upcomingAndActive}>
                        {tenantStayMapProperties.length > 0 ? (
                          <SearchResultsMap
                            properties={tenantStayMapProperties}
                            onSelect={navigateToProperty}
                            onBoundsChange={() => {}}
                            formatPrice={formatPrice}
                            favorites={favorites}
                            onToggleFavorite={(propertyId) => toggleFavorite(propertyId)}
                            reviewSummaries={propertyReviewSummaries}
                            occupancyPeriods={[...occupancyPeriods, ...acceptedBookingDates]}
                            availabilityLoading={availabilityLoadingForCurrentProperties}
                            availabilityError={occupancyError}
                            lang={lang}
                            onClose={() => setTenantStayMapOpen(false)}
                          />
                        ) : (
                          <p className="dashboard-empty">{lang === "ar" ? "ما كايناش إقامات مقبولة بموقع متاح فالخريطة دابا." : lang === "en" ? "No accepted stays with a mapped location are available yet." : "Aucun séjour accepté avec un emplacement cartographié pour le moment."}</p>
                        )}
                      </div>
                    )}
                    {renderBookingStatusGroup(t.activeStays, activeStayEntries)}
                    {renderBookingStatusGroup(t.upcomingStays, upcomingStayEntries)}
                    {activeStayEntries.length + upcomingStayEntries.length === 0
                      && !bookingsLoading
                      && !bookingsError
                      && <p className="dashboard-empty">{t.noActiveStays}</p>}
                  </section>
              )}

              {canManageListings && appView === "manage-requests" && (
                  <section
                    className="dashboard-role-section dashboard-requests-section"
                    id="booking-requests"
                  >
                    <div className="dashboard-heading">
                      <h3>{t.bookingRequests}</h3>
                    </div>
                    {pendingRequestEntries.length > 0 ? (
                      renderBookingCards(pendingRequestEntries)
                    ) : (
                      !bookingsLoading
                      && !bookingsError
                      && <p className="dashboard-empty">{t.noBookingRequests}</p>
                    )}
                  </section>
              )}

              {(canManageListings || canRequestRentalBookings) && appView === "manage-history" && (
                    <section
                      className="dashboard-role-section dashboard-history-section"
                      id="booking-history"
                    >
                      <div className="dashboard-heading">
                        <h3>{t.bookingHistory}</h3>
                      </div>
                      {bookingHistoryEntries.length > 0
                    ? renderBookingCards(bookingHistoryEntries)
                    : <p className="dashboard-empty">{t.noBookings}</p>}
                    </section>
              )}

              {appView === "manage-favorites" && (
                <div
                  className="dashboard-role-section dashboard-favorites-section"
                  id="favorites-dashboard"
                >
                  <div className="dashboard-heading">
                    <h3>{t.myFavorites}</h3>
                  </div>
                  {savedProperties.length > 0 ? (
                    <div className="dashboard-list">
                      {savedProperties.map((property) => (
                        <div className="dashboard-item" key={property.id}>
                          <img src={property.image} alt={property.title} />
                          <div>
                            <strong>{property.title}</strong>
                            <p>{property.city}</p>
                            <span>{formatPropertyPrice(property, formatPrice, t)}</span>
                          </div>
                          <button
                            className="view-btn"
                            onClick={() => navigateToProperty(property)}
                          >
                            {t.viewShort}
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="dashboard-empty">{t.noFavorites}</p>
                  )}
                  <div className="dashboard-favorite-hotels">
                    <HotelMarketplace
                      supabase={supabase}
                      user={user}
                      lang={lang}
                      baseT={t}
                      sharedStayType="Hotels"
                      hideSearchBar
                      favoritesOnly
                      hideGuestBookings
                      favorites={favorites}
                      onToggleFavorite={toggleFavorite}
                      onRequireLogin={requireLogin}
                      onManageHotel={openHotelManagement}
                    />
                  </div>
                </div>
              )}



              {appView === "manage-messages" && (
              <section className="dashboard-role-section messaging-section" id="messages">
                <div className="dashboard-heading">
                  <h3>{t.messages}</h3>
                  <div
                    className="notification-menu dashboard-notification-menu"
                    id="notifications"
                    ref={notificationMenuRef}
                  >
                    <button
                      className="notification-toggle"
                      type="button"
                      aria-label={`${t.notifications}${visibleNotificationUnreadCount ? ` (${visibleNotificationUnreadCount})` : ""}`}
                      aria-expanded={notificationPanelOpen}
                      aria-controls="notification-panel"
                      onClick={() => {
                        setNotificationsError("");
                        setNotificationPanelOpen((current) => !current);
                      }}
                    >
                      <span aria-hidden="true">🔔</span>
                      <span>{t.notifications}</span>
                      {visibleNotificationUnreadCount > 0 && (
                        <span className="notification-count">
                          {visibleNotificationUnreadCount > 99
                            ? "99+"
                            : visibleNotificationUnreadCount}
                        </span>
                      )}
                    </button>

                    {notificationPanelOpen && (
                      <div
                        className="notification-panel"
                        id="notification-panel"
                        role="region"
                        aria-label={t.notifications}
                      >
                        <div className="notification-panel-heading">
                          <h2>{t.notifications}</h2>
                          {visibleNotificationUnreadCount > 0 && (
                            <button
                              className="notification-mark-all"
                              type="button"
                              disabled={notificationsUpdating}
                              onClick={markAllNotificationsAsRead}
                            >
                              {t.markAllRead}
                            </button>
                          )}
                        </div>

                        {notificationsError && (
                          <p className="notification-error" role="alert">
                            {notificationsError}
                          </p>
                        )}

                        {notificationsLoading && notificationsOwnerId !== user.id ? (
                          <p className="notification-empty" role="status">{t.loading}</p>
                        ) : visibleNotifications.length === 0 ? (
                          <p className="notification-empty">{t.noNotifications}</p>
                        ) : (
                          <ul className="notification-list">
                            {visibleNotifications.map((notification) => {
                              const conversation = conversations.find(
                                (item) => item.id === notification.conversation_id
                              );
                              const relatedBooking = [
                                ...tenantBookings,
                                ...ownerBookings
                              ].find((item) =>
                                String(item.id) === String(notification.booking_id)
                              );
                              const property = properties.find(
                                (item) => String(item.id) === String(
                                  conversation?.property_id || relatedBooking?.property_id
                                )
                              );
                              const isBookingNotification =
                                notification.notification_type
                                && notification.notification_type !== "message";
                              const isRead = Boolean(notification.read_at);

                              return (
                                <li
                                  className={`notification-item ${isRead ? "read" : "unread"}`}
                                  key={notification.id}
                                >
                                  <button
                                    className="notification-open"
                                    type="button"
                                    disabled={notificationsUpdating}
                                    onClick={() => (
                                      isBookingNotification
                                        ? openBookingNotification(notification)
                                        : openMessageNotification(notification)
                                    )}
                                  >
                                    <span className="notification-copy">
                                      <strong>
                                        {isBookingNotification
                                          ? t.bookingNotificationTypes[
                                            notification.notification_type
                                          ] || t.bookings
                                          : t.newMessageNotification}
                                      </strong>
                                      <span>{notification.hotel_booking_id ? t.hotelsNav : (property?.title || t.unknownProperty)}</span>
                                      <time dateTime={notification.created_at}>
                                        {formatMessageTimestamp(notification.created_at)}
                                      </time>
                                      <small>{isRead ? t.read : t.unread}</small>
                                    </span>
                                  </button>
                                  {!isRead && (
                                    <button
                                      className="notification-mark-read"
                                      type="button"
                                      disabled={notificationsUpdating}
                                      onClick={() => markNotificationAsRead(notification)}
                                    >
                                      {t.markRead}
                                    </button>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                {realtimeFallback && (
                  <p className="messaging-refresh-note" role="status">
                    {t.realtimeFallback}
                  </p>
                )}
                {messageError && (
                  <p className="messaging-error" role="alert">{messageError}</p>
                )}
                {conversationProfilesError && (
                  <p className="messaging-error" role="alert">{conversationProfilesError}</p>
                )}

                <div className={`messaging-layout ${activeConversation ? "has-active-conversation" : ""}`}>
                  <div className="conversation-list" aria-label={t.messages}>
                    {conversationsLoading && conversations.length === 0 ? (
                      <p className="messaging-empty">{t.loading}</p>
                    ) : conversations.length === 0 ? (
                      <p className="messaging-empty">{t.noConversations}</p>
                    ) : (
                      conversations.map((conversation) => {
                        const property = properties.find(
                          (item) => String(item.id) === String(conversation.property_id)
                        );
                        const unreadCount = unreadCounts[conversation.id] || 0;

                        return (
                          <button
                            className={`conversation-item ${selectedConversationId === conversation.id ? "active" : ""}`}
                            type="button"
                            key={conversation.id}
                            aria-pressed={selectedConversationId === conversation.id}
                            disabled={messageSending}
                            onClick={() => setSelectedConversationId(conversation.id)}
                          >
                            <span className="conversation-item-heading">
                              {getPropertyImageUrls(property)[0] ? (
                                <img
                                  className="conversation-property-thumb"
                                  src={getPropertyImageUrls(property)[0]}
                                  alt={property?.title || t.unknownProperty}
                                  loading="lazy"
                                />
                              ) : (
                                <span className="conversation-property-thumb conversation-property-placeholder" aria-hidden="true">⌂</span>
                              )}
                              <span className="conversation-item-title">
                                <strong>{property?.title || t.unknownProperty}</strong>
                                <span>
                                  {conversationProfiles[conversation.id]?.full_name
                                    || t.otherParticipant}
                                </span>
                              </span>
                              {unreadCount > 0 && (
                                <span
                                  className="unread-badge"
                                  aria-label={`${unreadCount} ${t.unreadMessages}`}
                                >
                                  {unreadCount}
                                </span>
                              )}
                            </span>
                            <span className="conversation-item-meta">
                              {property?.city || t.otherParticipant}
                              {" · "}
                              {formatMessageTimestamp(
                                conversation.updated_at || conversation.created_at
                              )}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="message-thread">
                    {activeConversation ? (
                      <>
                        <div className="message-thread-heading">
                          <button
                            className="message-back-button"
                            type="button"
                            onClick={() => setSelectedConversationId(null)}
                            aria-label={t.messages}
                          >
                            <span aria-hidden="true">‹</span>
                            <span>{t.messages}</span>
                          </button>
                          {getPropertyImageUrls(activeConversationProperty)[0] ? (
                            <img
                              className="conversation-thread-property-thumb"
                              src={getPropertyImageUrls(activeConversationProperty)[0]}
                              alt={activeConversationProperty?.title || t.unknownProperty}
                            />
                          ) : (
                            <span className="conversation-thread-property-thumb conversation-property-placeholder" aria-hidden="true">⌂</span>
                          )}
                          <div>
                            <strong>
                              {activeConversationProperty?.title || t.unknownProperty}
                            </strong>
                            <span>
                              {activeConversationProfile?.full_name
                                || activeConversationProperty?.city
                                || t.otherParticipant}
                            </span>
                          </div>
                        </div>

                        <div
                          className="message-history"
                          ref={messageHistoryRef}
                          role="log"
                          aria-live="polite"
                          aria-relevant="additions text"
                        >
                          {messagesLoading && messages.length === 0 ? (
                            <p className="messaging-empty">{t.loading}</p>
                          ) : messages.length === 0 ? (
                            <p className="messaging-empty">{t.noMessages}</p>
                          ) : (
                            messages.map((item) => {
                              const sentByCurrentUser = item.sender_id === user.id;
                              return (
                                <article
                                  className={`message-bubble ${sentByCurrentUser ? "outgoing" : "incoming"}`}
                                  key={item.id}
                                >
                                  <p dir="auto">{item.body}</p>
                                  <div className="message-metadata">
                                    <span>
                                      {sentByCurrentUser ? t.you : t.otherParticipant}
                                    </span>
                                    <time dateTime={item.created_at}>
                                      {formatMessageTimestamp(item.created_at)}
                                    </time>
                                  </div>
                                </article>
                              );
                            })
                          )}
                        </div>

                        <form className="message-compose" onSubmit={sendMessage}>
                          <label className="visually-hidden" htmlFor="message-text">
                            {t.messagePlaceholder}
                          </label>
                          <textarea
                            id="message-text"
                            value={messageText}
                            maxLength="10000"
                            rows="2"
                            placeholder={t.messagePlaceholder}
                            onChange={(e) => setMessageText(e.target.value)}
                            disabled={messageSending}
                          />
                          <button
                            className="primary"
                            type="submit"
                            disabled={messageSending || !messageText.trim()}
                          >
                            {messageSending ? t.sendingMessage : t.sendMessage}
                          </button>
                        </form>
                      </>
                    ) : (
                      <p className="messaging-empty message-thread-placeholder">
                        {t.selectConversation}
                      </p>
                    )}
                  </div>
                </div>
              </section>
              )}
              </div>
            </>
          ) : (
            <div className="empty-state">
              <h2>{t.dashboard}</h2>
              <p>{t.accountRequired}</p>
              <button className="primary" onClick={() => {
                setAuthMode("login");
                setShowAuth(true);
              }}>
                {t.login}
              </button>
            </div>
          )}
        </section>

        <section className="ai-section" id="ai">
          <div className="ai-heading">
            <div className="ai-icon">✦</div>
            <p className="eyebrow">{t.assistant}</p>
            <h2>{t.meetAI}</h2>
            <p>{t.aiDesc}</p>
          </div>
          <div className="ai-chat-panel">
            <p className="ai-rule-notice" role="note">ⓘ {t.aiRuleNotice}</p>
            <div className="ai-chat-history" ref={assistantHistoryRef} aria-live="polite">
              {assistantMessages.length === 0 && (
                <article className="ai-message assistant">
                  <p dir="auto">{t.aiWelcome}</p>
                </article>
              )}
              {assistantMessages.map((chatMessage) => (
                <article
                  className={`ai-message ${chatMessage.role}`}
                  key={chatMessage.id}
                >
                  <p dir="auto">{chatMessage.text}</p>
                  {chatMessage.properties?.length > 0 && (
                    <div className="ai-property-results">
                      {chatMessage.properties.map((property) => (
                        <article className="ai-property-card" key={property.id}>
                          <div>
                            <h4>{property.title}</h4>
                            <p>
                              📍 {property.city}
                              {property.country
                                ? `, ${property.country}`
                                : ""}
                            </p>
                            <strong>{formatPropertyPrice(property, formatPrice, t)}</strong>
                            <span>
                              {property.area ? ` · ${property.area} m²` : ""}
                              {property.bedrooms ? ` · ${property.bedrooms} ${t.beds}` : ""}
                            </span>
                          </div>
                          <button
                            className="view-btn"
                            type="button"
                            onClick={() => navigateToProperty(property)}
                          >
                            {t.aiViewProperty}
                          </button>
                        </article>
                      ))}
                    </div>
                  )}
                  {chatMessage.comparison?.length > 0 && (
                    <div className="ai-comparison-scroll">
                      <table className="ai-comparison-table">
                        <thead>
                          <tr>
                            <th scope="col">{t.aiLocation}</th>
                            {chatMessage.comparison.map((property) => (
                              <th scope="col" key={property.id}>{property.title}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <th scope="row">{t.price}</th>
                            {chatMessage.comparison.map((property) => (
                              <td key={property.id}>
                                {formatPropertyPrice(property, formatPrice, t)}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <th scope="row">{t.area}</th>
                            {chatMessage.comparison.map((property) => (
                              <td key={property.id}>
                                {property.area ? `${property.area} m²` : t.unspecified}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <th scope="row">{t.bedrooms}</th>
                            {chatMessage.comparison.map((property) => (
                              <td key={property.id}>{property.bedrooms ?? t.unspecified}</td>
                            ))}
                          </tr>
                          <tr>
                            <th scope="row">{t.bathrooms}</th>
                            {chatMessage.comparison.map((property) => (                              <td key={property.id}>{property.bathrooms ?? t.unspecified}</td>
                            ))}
                          </tr>
                          <tr>
                            <th scope="row">{t.aiLocation}</th>
                            {chatMessage.comparison.map((property) => (
                              <td key={property.id}>
                                {[property.city, property.country].filter(Boolean).join(", ") || t.unspecified}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <th scope="row">{t.listingPurpose}</th>
                            {chatMessage.comparison.map((property) => (
                              <td key={property.id}>
                                {getPropertyPurposeLabel(property, t)}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <th scope="row">{t.propertyType}</th>
                            {chatMessage.comparison.map((property) => (
                              <td key={property.id}>
                                {t.propertyTypeNames[property.property_type] || t.unspecified}
                              </td>
                            ))}
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                  {chatMessage.estimate && (
                    <div className="ai-estimate-card">
                      <h4>{t.aiEstimateRange}</h4>
                      <strong>
                        {formatPrice(chatMessage.estimate.low, chatMessage.estimate.currency)}
                        {" – "}
                        {formatPrice(chatMessage.estimate.high, chatMessage.estimate.currency)}
                        {chatMessage.estimate.rentalPeriod
                          ? ` / ${t.rentalPeriodSuffixes[chatMessage.estimate.rentalPeriod]}`
                          : ""}
                      </strong>
                      <p>
                        {t.aiEstimateBasis
                          .replace("{count}", String(chatMessage.estimate.count))
                          .replace("{area}", String(chatMessage.estimate.area))
                          .replace("{city}", chatMessage.estimate.city)}
                      </p>
                      <p className="ai-estimate-disclaimer">{t.aiEstimateDisclaimer}</p>
                    </div>
                  )}
                  <time dateTime={chatMessage.created_at}>
                    {formatMessageTimestamp(chatMessage.created_at)}
                  </time>
                </article>
              ))}
            </div>

            <div className="ai-suggestions">
              <p>{t.aiSuggestions}</p>
              <div className="ai-suggestion-list">
                <button type="button" disabled={assistantBusy} onClick={() => beginAssistantTask("budget")}>
                  {t.aiBudgetPrompt}
                </button>
                <button type="button" disabled={assistantBusy} onClick={() => beginAssistantTask("city")}>
                  {t.aiCityPrompt}
                </button>
                <button type="button" disabled={assistantBusy} onClick={() => beginAssistantTask("compare")}>
                  {t.aiComparePrompt}
                </button>
                <button type="button" disabled={assistantBusy} onClick={() => beginAssistantTask("estimate")}>
                  {t.aiEstimatePrompt}
                </button>
                <button type="button" disabled={assistantBusy} onClick={() => beginAssistantTask("procedures")}>
                  {t.aiProcedurePrompt}
                </button>
              </div>
            </div>

            {assistantTask === "budget" && (
              <form className="ai-task-form" onSubmit={searchAssistantBudget}>
                <h3>{t.aiBudgetTitle}</h3>
                <p>{t.aiBudgetInstruction}</p>
                <div className="form-row">
                  <div>
                    <label htmlFor="ai-budget">{t.aiBudgetAmount}</label>
                    <input
                      id="ai-budget"
                      type="number"
                      min="1"
                      step="any"
                      required
                      value={assistantBudget}
                      onChange={(event) => setAssistantBudget(event.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="ai-budget-currency">{t.currency}</label>
                    <select
                      id="ai-budget-currency"
                      value={assistantBudgetCurrency}
                      onChange={(event) => setAssistantBudgetCurrency(event.target.value)}
                    >
                      {SUPPORTED_CURRENCIES.map((currencyCode) => <option key={currencyCode} value={currencyCode}>{currencyCode}</option>)}
                    </select>
                  </div>
                </div>
                <label htmlFor="ai-budget-city">{t.aiSelectCity}</label>
                <input
                  id="ai-budget-city"
                  type="text"
                  maxLength="120"
                  value={assistantBudgetCity}
                  onChange={(event) => setAssistantBudgetCity(event.target.value)}
                />
                <button className="primary" type="submit" disabled={assistantBusy}>
                  {t.aiFindListings}
                </button>
              </form>
            )}

            {assistantTask === "city" && (
              <form className="ai-task-form" onSubmit={searchAssistantCity}>
                <h3>{t.aiCityTitle}</h3>
                <p>{t.aiCityInstruction}</p>
                <label htmlFor="ai-city">{t.aiSelectCity}</label>
                <input
                  id="ai-city"
                  type="text"
                  maxLength="120"
                  required
                  value={assistantCity}
                  onChange={(event) => setAssistantCity(event.target.value)}
                />
                <button className="primary" type="submit" disabled={assistantBusy}>
                  {t.aiFindListings}
                </button>
              </form>
            )}

            {assistantTask === "compare" && (
              <form className="ai-task-form" onSubmit={compareAssistantProperties}>
                <h3>{t.aiCompareTitle}</h3>
                <p>{t.aiCompareInstruction}</p>
                {!supabase ? (
                  <p role="status">{t.aiDataUnavailable}</p>
                ) : liveProperties.length === 0 ? (
                  <p role="status">{t.aiNoLiveListings}</p>
                ) : (
                  <div className="ai-comparison-options">
                    {liveProperties.map((property) => (
                      <label className="ai-comparison-option" key={property.id}>
                        <input
                          type="checkbox"
                          checked={comparisonSelection.includes(String(property.id))}
                          onChange={(event) => setComparisonSelection((current) =>
                            event.target.checked
                              ? [...new Set([...current, String(property.id)])]
                              : current.filter((id) => id !== String(property.id))
                          )}
                        />
                        <span>
                          <strong>{property.title}</strong>
                          <small>
                            {property.city} · {formatPropertyPrice(property, formatPrice, t)}
                          </small>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
                <button
                  className="primary"
                  type="submit"
                  disabled={assistantBusy || comparisonSelection.length < 2}
                >
                  {t.aiCompareSelected}
                </button>
              </form>
            )}

            {assistantTask === "estimate" && (
              <form className="ai-task-form" onSubmit={estimateAssistantPrice}>
                <h3>{t.aiEstimateTitle}</h3>
                <p>{t.aiEstimateInstruction}</p>
                <label htmlFor="ai-estimate-city">{t.aiSelectCity}</label>
                <input
                  id="ai-estimate-city"
                  type="text"
                  maxLength="120"
                  required
                  value={assistantEstimate.city}
                  onChange={(event) => setAssistantEstimate((current) => ({
                    ...current,
                    city: event.target.value
                  }))}
                />
                <div className="form-row">
                  <div>
                    <label htmlFor="ai-estimate-type">{t.propertyType}</label>
                    <select
                      id="ai-estimate-type"
                      value={assistantEstimate.propertyType}
                      onChange={(event) => setAssistantEstimate((current) => ({
                        ...current,
                        propertyType: event.target.value
                      }))}
                    >
                      <option value="All">{t.allOptions}</option>
                      {propertyTypeValues.map((propertyType) => (
                        <option value={propertyType} key={propertyType}>
                          {t.propertyTypeNames[propertyType]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {assistantEstimate.purpose === "Rent" && (
                  <div>
                    <label htmlFor="ai-estimate-rental-period">{t.rentalPeriod}</label>
                    <select
                      id="ai-estimate-rental-period"
                      value={assistantEstimate.rentalPeriod}
                      onChange={(event) => setAssistantEstimate((current) => ({
                        ...current,
                        rentalPeriod: event.target.value
                      }))}
                    >
                      {rentalPeriodValues.map((period) => (
                        <option value={period} key={period}>
                          {t.rentalPeriods[period]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="form-row">
                  <div>
                    <label htmlFor="ai-estimate-area">{t.aiTargetArea}</label>
                    <input
                      id="ai-estimate-area"
                      type="number"
                      min="1"
                      step="any"
                      required
                      value={assistantEstimate.area}
                      onChange={(event) => setAssistantEstimate((current) => ({
                        ...current,
                        area: event.target.value
                      }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="ai-estimate-currency">{t.currency}</label>
                    <select
                      id="ai-estimate-currency"
                      value={assistantEstimate.currency}
                      onChange={(event) => setAssistantEstimate((current) => ({
                        ...current,
                        currency: event.target.value
                      }))}
                    >
                      {SUPPORTED_CURRENCIES.map((currencyCode) => <option key={currencyCode} value={currencyCode}>{currencyCode}</option>)}
                    </select>
                  </div>
                </div>
                <button className="primary" type="submit" disabled={assistantBusy}>
                  {t.aiEstimateAction}
                </button>
              </form>
            )}

            {assistantBusy && <p className="ai-working" role="status">{t.searchingProperties}</p>}
            <form className="ai-chat-compose" onSubmit={submitAssistantMessage}>
              <label className="visually-hidden" htmlFor="ai-chat-input">
                {t.aiPlaceholder}
              </label>
              <textarea
                id="ai-chat-input"
                rows="2"
                maxLength="2000"
                placeholder={t.aiPlaceholder}
                value={assistantDraft}
                onChange={(event) => setAssistantDraft(event.target.value)}
                disabled={assistantBusy}
              />
              <button
                className="primary"
                type="submit"
                disabled={assistantBusy || !assistantDraft.trim()}
              >
                {t.aiSend}
              </button>
            </form>
          </div>
        </section>
          </>
        )}
      </main>

      <a
        className="locahome-whatsapp-float"
        href="https://wa.me/212723223495"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contacter LocaHome sur WhatsApp"
        title="WhatsApp LocaHome"
      >
        <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <path d="M16 3.2A12.6 12.6 0 0 0 5.2 22.3L3.5 28.5l6.4-1.7A12.8 12.8 0 1 0 16 3.2Zm0 23.1c-2 0-3.9-.5-5.6-1.5l-.4-.2-3.8 1 1-3.7-.2-.4A10.4 10.4 0 1 1 16 26.3Zm5.7-7.8c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.5 8.5 0 0 1-2.5-1.5 9.4 9.4 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.7l.5-.6.3-.5c.1-.2 0-.4 0-.6s-.7-1.7-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4s-1.2 1.2-1.2 2.8 1.2 3.2 1.4 3.4a12.4 12.4 0 0 0 4.8 4.2c.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.6-.1 1.8-.7 2.1-1.4.3-.7.3-1.3.2-1.4s-.2-.2-.5-.4Z"/>
        </svg>
        <span>WhatsApp</span>
      </a>

      <footer
        className="footer"
        onClick={(event) => {
          if (propertyRouteId === null) return;
          const link = event.target.closest?.("a[href^='#']");
          if (!link) return;
          const target = link.getAttribute("href");
          if (
            ["#dashboard", "#messages"].includes(target)
            && !requireLogin()
          ) {
            return;
          }
          event.preventDefault();
          navigateToHome(target);
        }}
      >
        <div className="footer-brand">
          <a className="logo" href="#home">
            <BrandLogo className="footer-brand-lockup" />
          </a>
          <p>{t.slogan}</p>
          <small>© 2026 LocaHome. {t.footerRights}</small>
        </div>
        <div className="footer-column">
          <h2>{t.footerExplore}</h2>
          <a href="#properties">{t.explore}</a>
          <a href="#categories">{t.categoriesNav}</a>
          <a href="#ai">{t.ai}</a>
        </div>
        <div className="footer-column">
          <h2>{t.footerManage}</h2>
          <a href="#dashboard" onClick={(event) => {
            if (!requireLogin()) event.preventDefault();
          }}>{t.manage}</a>
          <a href="#messages" onClick={openMessagesFromFooter}>{t.footerMessages}</a>
        </div>
        <div className="footer-column footer-contact">
          <h2>{t.footerContact}</h2>
          <p>{t.footerContactDesc}</p>
          <a href="#support">{t.supportNav} <span aria-hidden="true">→</span></a>
          <a href="https://wa.me/212723223495" target="_blank" rel="noopener noreferrer" dir="ltr" aria-label="Contacter LocaHome sur WhatsApp">WhatsApp · +212 723 223 495</a>
          <a href="tel:+212773237753" dir="ltr">0773237753</a>
          <a href="mailto:locahome.app@gmail.com" dir="ltr">locahome.app@gmail.com</a>
        </div>
        <div className="footer-column footer-legal">
          <h2>{t.legalTitle}</h2>
          <button type="button" onClick={() => {
            setPropertyRouteId(null);
            setPublicProfileId(null);
            setMyProfileRoute(false);
            setAppView("legal-terms");
            window.history.pushState(null, "", "/#legal-terms");
          }}>{t.termsOfUse}</button>
          <button type="button" onClick={() => {
            setPropertyRouteId(null);
            setPublicProfileId(null);
            setMyProfileRoute(false);
            setAppView("legal-privacy");
            window.history.pushState(null, "", "/#legal-privacy");
          }}>{t.privacyPolicy}</button>
          <button type="button" onClick={() => {
            setPropertyRouteId(null);
            setPublicProfileId(null);
            setMyProfileRoute(false);
            setAppView("legal-cancellation");
            window.history.pushState(null, "", "/#legal-cancellation");
          }}>{t.cancellationPolicy}</button>
        </div>
        <div className="footer-language">
          <label htmlFor="footer-language">{t.footerLanguage}</label>
          <div className="language-picker language-picker-footer">
            <span className="language-picker-icon" aria-hidden="true">A</span>
            <select
              id="footer-language"
              value={lang}
              onChange={(event) => setLang(event.target.value)}
            >
              <option value="fr">Français</option>
              <option value="en">English</option>
              <option value="ar">العربية</option>
              <option value="de">Deutsch</option>
              <option value="es">Español</option>
              <option value="it">Italiano</option>
            </select>
            <span className="language-picker-chevron" aria-hidden="true">⌄</span>
          </div>
        </div>
        <div className="footer-social-bottom">
          <div className="footer-social-bottom-heading">
            <strong>{t.followLocaHome}</strong>
            <span>{t.followUpdates}</span>
          </div>
          <div className="footer-social-links" aria-label="Réseaux sociaux LocaHome">
            <a className="footer-social-link footer-social-instagram" href="https://www.instagram.com/locahome.app/" target="_blank" rel="noopener noreferrer" aria-label="Instagram LocaHome">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg><span>Instagram</span><b aria-hidden="true">↗</b>
            </a>
            <a className="footer-social-link footer-social-facebook" href="https://www.facebook.com/profile.php?id=61598217500359" target="_blank" rel="noopener noreferrer" aria-label="Facebook LocaHome">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3.5C10.5 4 9 5.8 9 9v2H6v4h3v5h4v-5h3.2l.8-4h-4V9c0-.7.3-1 1-1Z"/></svg><span>Facebook</span><b aria-hidden="true">↗</b>
            </a>
            <a className="footer-social-link footer-social-tiktok" href="https://www.tiktok.com/@locahome.app" target="_blank" rel="noopener noreferrer" aria-label="TikTok LocaHome">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h3c.2 2 1.3 3.4 3 4v3.1a9 9 0 0 1-6-2.2v7.2a5.7 5.7 0 1 1-5.7-5.7c.5 0 1 .1 1.4.2v3.2a2.6 2.6 0 1 0 1.3 2.3V3Z"/></svg><span>TikTok</span><b aria-hidden="true">↗</b>
            </a>
            <a className="footer-social-link footer-social-x" href="https://x.com/LocaHomeapp" target="_blank" rel="noopener noreferrer" aria-label="X LocaHome">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 3H22l-6.8 7.8L23 21h-6.2l-4.9-6.4L6.3 21H3.1l7.3-8.4L2.7 3h6.4l4.4 5.9L18.9 3Zm-1.1 16h1.7L8 4.9H6.2L17.8 19Z"/></svg><span>X</span><b aria-hidden="true">↗</b>
            </a>
          </div>
        </div>
      </footer>

      {showForm && user && (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget && !propertySaving) {
              closePropertyForm();
            }
          }}
        >
          <div className="modal-card form-card" onClick={(e) => e.stopPropagation()}>
            <button
              className="close-btn"
              type="button"
              aria-label={t.close}
              disabled={propertySaving}
              onClick={closePropertyForm}
            >
              ×
            </button>
            <div className="modal-body">
              <p className="eyebrow">{t.marketplace}</p>
              <h2>{editingPropertyId !== null ? t.editProperty : t.addTitle}</h2>

              <form className="property-form" onSubmit={addProperty}>
                <label>{t.title}</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />

                <label>{t.city}</label>
                <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Casablanca" />

                <label htmlFor="listing-country">{t.country}</label>
                <input
                  id="listing-country"
                  type="text"
                  required
                  autoComplete="country-name"
                  value={form.country}
                  placeholder={t.enterCountry}
                  onChange={(e) => { setForm({ ...form, country: e.target.value }); setMapLocation({ latitude: null, longitude: null }); }}
                />

                <label htmlFor="listing-currency">{t.currency}</label>
                <select
                  id="listing-currency"
                  required
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                >
                  {SUPPORTED_CURRENCIES.map((currencyCode) => <option key={currencyCode} value={currencyCode}>{currencyCode}</option>)}
                </select>

                <MoroccoMapPicker
                  country={form.country}
                  lang={lang}
                  value={mapLocation}
                  onChange={(next) => {
                    setMapLocation({ latitude: next.latitude, longitude: next.longitude });
                    if (next.city) setForm((current) => ({ ...current, city: next.city }));
                  }}
                />

                <label htmlFor="listing-property-type">{t.propertyType}</label>
                <select
                  id="listing-property-type"
                  required
                  value={form.property_type}
                  onChange={(e) => setForm({
                    ...form,
                    property_type: e.target.value
                  })}
                >
                  {propertyTypeValues.map((propertyType) => (
                    <option key={propertyType} value={propertyType}>
                      {t.propertyTypeNames[propertyType]}
                    </option>
                  ))}
                </select>

                {form.type === "Rent" && (
                  <>
                    <label htmlFor="listing-rental-period">{t.rentalPeriod}</label>
                    <select
                      id="listing-rental-period"
                      required
                      value={form.rental_period}
                      onChange={(event) => setForm({
                        ...form,
                        rental_period: event.target.value
                      })}
                    >
                      {rentalPeriodValues.map((period) => (
                        <option key={period} value={period}>
                          {t.rentalPeriods[period]}
                        </option>
                      ))}
                    </select>
                  </>
                )}

                {form.type === "Rent"
                  && ["daily", "weekly"].includes(form.rental_period) && (
                    <fieldset className="rental-availability-fields">
                      <legend>{t.availability}</legend>
                      <div className="form-row">
                        <div>
                          <label htmlFor="listing-availability-start">{t.availableFrom}</label>
                          <input
                            id="listing-availability-start"
                            type="date"
                            value={form.availability_start}
                            onChange={(event) => setForm({
                              ...form,
                              availability_start: event.target.value
                            })}
                          />
                        </div>
                        <div>
                          <label htmlFor="listing-availability-end">{t.availableUntil}</label>
                          <input
                            id="listing-availability-end"
                            type="date"
                            value={form.availability_end}
                            onChange={(event) => setForm({
                              ...form,
                              availability_end: event.target.value
                            })}
                          />
                        </div>
                      </div>
                      <div className="form-row">
                        <div>
                          <label htmlFor="listing-check-in">{t.checkIn}</label>
                          <input
                            id="listing-check-in"
                            type="time"
                            value={form.check_in_time}
                            onChange={(event) => setForm({
                              ...form,
                              check_in_time: event.target.value
                            })}
                          />
                        </div>
                        <div>
                          <label htmlFor="listing-check-out">{t.checkOut}</label>
                          <input
                            id="listing-check-out"
                            type="time"
                            value={form.check_out_time}
                            onChange={(event) => setForm({
                              ...form,
                              check_out_time: event.target.value
                            })}
                          />
                        </div>
                      </div>
                    </fieldset>
                  )}

                <label>
                  {t.price} ({form.currency || getCurrencyForCountry(form.country)}
                  {form.type === "Rent"
                    ? `/${t.rentalPeriodSuffixes[form.rental_period]}`
                    : ""})
                </label>
                <input required type="number" min="1" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />

                <label>{t.area}</label>
                <input required type="number" min="1" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />

                <div className="form-row">
                  <div>
                    <label>{t.bedrooms}</label>
                    <input type="number" min="0" value={form.bedrooms} onChange={(e) => setForm({ ...form, bedrooms: e.target.value })} />
                  </div>
                  <div>
                    <label>{t.bathrooms}</label>
                    <input type="number" min="0" value={form.bathrooms} onChange={(e) => setForm({ ...form, bathrooms: e.target.value })} />
                  </div>
                </div>
                <label htmlFor="listing-max-guests">{lang === "ar" ? "الحد الأقصى للضيوف" : lang === "fr" ? "Capacité maximale" : "Maximum guests"}</label>
                <input id="listing-max-guests" type="number" min="1" max="50" step="1" value={form.max_guests} onChange={(e) => setForm({ ...form, max_guests: e.target.value })} placeholder="2" />

                <fieldset className="listing-amenities-fieldset">
                  <legend>{t.availableAmenities}</legend>
                  <p className="property-role-hint">{t.selectAvailableAmenitiesOnly}</p>
                  <div className="listing-amenity-groups">
                    {PROPERTY_AMENITY_GROUPS.map((group) => (
                      <section className="listing-amenity-group" key={group.id}>
                        <h4>{amenityGroupLabel(group.id, lang)}</h4>
                        <div className="listing-amenities-options">
                          {group.items.map((amenityId) => (
                            <label className="listing-amenity-option" key={amenityId}>
                              <input
                                type="checkbox"
                                checked={form.amenities.includes(amenityId)}
                                onChange={(event) => setForm((current) => ({
                                  ...current,
                                  amenities: event.target.checked
                                    ? [...new Set([...current.amenities, amenityId])]
                                    : current.amenities.filter((item) => item !== amenityId)
                                }))}
                              />
                              <span>{amenityLabel(amenityId, lang)}</span>
                            </label>
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="property-photo-picker">
                  <legend>{t.addPhotos}</legend>
                  <p>{t.photoRequirements}</p>
                  <label className="photo-file-control" htmlFor="property-photo-files">
                    {t.choosePhoto}
                  </label>
                  <input
                    className="photo-file-input"
                    id="property-photo-files"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={propertySaving}
                    onChange={handlePropertyPhotoFiles}
                  />
                  <label htmlFor="property-photo-url">{t.addPhotoByUrl}</label>
                  <div className="photo-url-entry">
                    <input
                      id="property-photo-url"
                      type="url"
                      inputMode="url"
                      value={propertyPhotoUrlDraft}
                      disabled={propertySaving}
                      placeholder={t.photoUrlPlaceholder}
                      onChange={(event) => setPropertyPhotoUrlDraft(event.target.value)}
                    />
                    <button
                      className="secondary"
                      type="button"
                      disabled={propertySaving}
                      onClick={addPropertyPhotoUrl}
                    >
                      {t.addPhotoUrl}
                    </button>
                  </div>
                  <p className="photo-count">
                    {t.photoCount}: {propertyPhotos.length}/{MAX_PROPERTY_PHOTOS}
                  </p>
                  {propertyPhotos.length > 0 && (
                    <div className="property-photo-grid">
                      {propertyPhotos.map((photo, index) => (
                        <article className="property-photo-item" key={photo.id}>
                          <img src={photo.url} alt={`${t.addPhotos} ${index + 1}`} />
                          {index === 0 && (
                            <span className="cover-photo-badge">{t.coverPhoto}</span>
                          )}
                          <div className="property-photo-actions">
                            <button
                              className="secondary"
                              type="button"
                              disabled={propertySaving || index === 0}
                              aria-label={t.makeCover}
                              onClick={() => movePropertyPhoto(photo.id, -index)}
                            >
                              {t.makeCover}
                            </button>
                            <button
                              className="secondary"
                              type="button"
                              disabled={propertySaving || index === 0}
                              aria-label={t.movePhotoEarlier}
                              onClick={() => movePropertyPhoto(photo.id, -1)}
                            >
                              ‹
                            </button>
                            <button
                              className="secondary"
                              type="button"
                              disabled={
                                propertySaving || index === propertyPhotos.length - 1
                              }
                              aria-label={t.movePhotoLater}
                              onClick={() => movePropertyPhoto(photo.id, 1)}
                            >
                              ›
                            </button>
                            <button
                              className="secondary"
                              type="button"
                              disabled={propertySaving}
                              aria-label={t.removePhoto}
                              onClick={() => removePropertyPhoto(photo.id)}
                            >
                              {t.removePhoto}
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </fieldset>

                <label>{t.description}</label>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />

                {propertyFormError && (
                  <div className="property-form-error" role="alert">
                    <p>{propertyFormError}</p>
                    {propertyFormError.includes(t.hostListingApprovalRequired) && (
                      <button
                        className="secondary verification-profile-button"
                        type="button"
                        disabled={propertySaving}
                        onClick={() => {
                          closePropertyForm();
                          openIdentityVerification();
                        }}
                      >
                        {t.trustCenter}
                      </button>
                    )}
                  </div>
                )}
                <button
                  className="secondary full-btn listing-preview-trigger"
                  type="button"
                  disabled={propertySaving}
                  onClick={() => setShowListingPreview(true)}
                >
                  <span aria-hidden="true">◉</span>
                  {t.previewBeforePublish}
                </button>
                <button
                  className="primary full-btn"
                  type="submit"
                  disabled={propertySaving}
                >
                  {propertySaving
                    ? t.savingProperty
                    : editingPropertyId !== null ? t.updateProperty : t.publish}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {showListingPreview && showForm && (
        <div className="modal-backdrop listing-preview-backdrop" onClick={() => setShowListingPreview(false)}>
          <section className="modal-card listing-preview-modal" role="dialog" aria-modal="true" aria-labelledby="listing-preview-title" onClick={(event) => event.stopPropagation()}>
            <button className="close-btn" type="button" aria-label={t.closePreview} onClick={() => setShowListingPreview(false)}>×</button>
            <div className="listing-preview-content">
              <p className="eyebrow">{t.renterView}</p>
              <h2 id="listing-preview-title">{t.yourListingPreview}</h2>
              <div className="listing-preview-gallery">
                {propertyPhotos.length ? (
                  propertyPhotos.slice(0, 5).map((photo, index) => <img key={photo.id} src={photo.url} alt={form.title || "Property"} className={index === 0 ? "listing-preview-cover" : ""} />)
                ) : <div className="listing-preview-no-photo">{t.addPhotosToShow}</div>}
              </div>
              {form.amenities.length > 0 && (
                <div className="listing-amenities listing-preview-amenities">
                  <h3>{t.amenitiesAndServices}</h3>
                  <div className="listing-amenities-grid">
                    {form.amenities.map((amenity) => <span className="listing-amenity-chip" key={amenity}>{amenityLabel(amenity, lang)}</span>)}
                  </div>
                </div>
              )}
              <div className="listing-preview-heading">
                <div>
                  <h3>{form.title.trim() || (t.propertyTitlePlaceholder)}</h3>
                  <p>{[form.city, form.country].filter(Boolean).join(", ")}</p>
                </div>
                <strong>{form.price ? formatPrice(Number(form.price), form.currency || getCurrencyForCountry(form.country)) : "—"}<small> / {t.rentalPeriodSuffixes[form.rental_period] || ""}</small></strong>
              </div>
              <div className="listing-preview-facts">
                <span>{t.propertyTypeNames[form.property_type] || form.property_type}</span>
                <span>{form.area || "—"} m²</span>
                <span>{form.bedrooms || "0"} {t.bedrooms}</span>
                <span>{form.bathrooms || "0"} {t.bathrooms}</span>
              </div>
              <p className="listing-preview-description">{form.description.trim() || (t.propertyDescriptionPlaceholder)}</p>
              <div className="listing-preview-location">
                <span aria-hidden="true">⌖</span>
                {mapLocation.latitude !== null && mapLocation.longitude !== null
                  ? `${Number(mapLocation.latitude).toFixed(5)}, ${Number(mapLocation.longitude).toFixed(5)}`
                  : (t.locationNotPinned)}
              </div>
              <button className="primary full-btn" type="button" onClick={() => setShowListingPreview(false)}>
                {t.backToEditing}
              </button>
            </div>
          </section>
        </div>
      )}

      {showAuth && (
        <div className="modal-backdrop" onClick={() => setShowAuth(false)}>
          <div className="modal-card form-card" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setShowAuth(false)}>×</button>
            <div className="modal-body">
              <BrandLogo className="auth-brand-lockup" />
              <p className="eyebrow">{t.authEyebrow}</p>
              <h2>
                {authMode === "login"
                  ? t.loginTitle
                  : authMode === "signup"
                    ? t.signupTitle
                    : t.resetPasswordTitle}
              </h2>

              {authMode === "login" && authPhoneMode && (
                <form className="property-form" onSubmit={handlePhoneOtp}>
                  <label htmlFor="auth-phone">
                    {lang === "ar" ? "رقم الهاتف مع رمز الدولة" : lang === "fr" ? "Numéro de téléphone avec indicatif" : "Phone number with country code"}
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    inputMode="tel"
                    value={authPhone}
                    onChange={(e) => setAuthPhone(e.target.value)}
                    placeholder="+212600000000"
                    aria-describedby="auth-phone-help"
                  />
                  <small id="auth-phone-help">
                    {lang === "ar" ? "استعمل الصيغة الدولية، مثال +212600000000." : lang === "fr" ? "Format international, par exemple +212600000000." : "Use international format, e.g. +212600000000."}
                  </small>
                  {phoneOtpSent && (
                    <>
                      <label htmlFor="auth-phone-otp">
                        {lang === "ar" ? "رمز التحقق المكوّن من 6 أرقام" : lang === "fr" ? "Code de vérification à 6 chiffres" : "6-digit verification code"}
                      </label>
                      <input
                        id="auth-phone-otp"
                        type="text"
                        required
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        value={authPhoneOtp}
                        onChange={(e) => setAuthPhoneOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="••••••"
                      />
                    </>
                  )}
                  {authMessage && <p role="status" aria-live="polite">{authMessage}</p>}
                  <button className="primary full-btn" type="submit" disabled={authLoading || !authReady}>
                    {authLoading ? "..." : phoneOtpSent
                      ? (lang === "ar" ? "تحقق ودخول" : lang === "fr" ? "Vérifier et se connecter" : "Verify and sign in")
                      : (lang === "ar" ? "إرسال رمز SMS" : lang === "fr" ? "Envoyer le code SMS" : "Send SMS code")}
                  </button>
                  {phoneOtpSent && (
                    <button className="view-btn" type="button" onClick={resendPhoneOtp} disabled={authLoading}>
                      {lang === "ar" ? "إعادة إرسال الرمز" : lang === "fr" ? "Renvoyer le code" : "Resend code"}
                    </button>
                  )}
                  <button className="view-btn" type="button" onClick={() => {
                    setAuthPhoneMode(false);
                    setPhoneOtpSent(false);
                    setAuthPhoneOtp("");
                    setAuthMessage("");
                  }}>
                    {lang === "ar" ? "العودة للدخول بالبريد الإلكتروني" : lang === "fr" ? "Utiliser l’e-mail à la place" : "Use email instead"}
                  </button>
                </form>
              )}

              {!(authMode === "login" && authPhoneMode) && (
              <form className="property-form" onSubmit={handleAuth}>
                {authMode !== "update-password" && (
                  <>
                    <label htmlFor="auth-email">{t.email}</label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="name@example.com"
                    />
                  </>
                )}

                {!["reset-request"].includes(authMode) && (
                  <>
                    <label htmlFor="auth-password">
                      {authMode === "update-password" ? t.newPassword : t.password}
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength="6"
                      autoComplete={authMode === "login" ? "current-password" : "new-password"}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                  </>
                )}

                {authMode === "update-password" && (
                  <>
                    <label htmlFor="auth-password-confirm">{t.confirmPassword}</label>
                    <input
                      id="auth-password-confirm"
                      type="password"
                      required
                      minLength="6"
                      autoComplete="new-password"
                      value={authPasswordConfirm}
                      onChange={(e) => setAuthPasswordConfirm(e.target.value)}
                      placeholder="••••••••"
                    />
                  </>
                )}

                {authMessage && <p role="status">{authMessage}</p>}

                <button
                  className="primary full-btn"
                  type="submit"
                  disabled={authLoading || !authReady}
                >
                  {authLoading
                    ? "..."
                    : authMode === "login"
                      ? t.loginButton
                      : authMode === "signup"
                        ? t.signupButton
                        : authMode === "reset-request"
                          ? t.sendResetLink
                          : t.updatePassword}
                </button>
              </form>
              )}

              {authMode === "login" && !authPhoneMode && (
                <p className="auth-mode-switch">
                  <button className="view-btn" type="button" onClick={() => {
                    setAuthPhoneMode(true);
                    setPhoneOtpSent(false);
                    setAuthPhoneOtp("");
                    setAuthMessage("");
                  }}>
                    {lang === "ar" ? "الدخول برقم الهاتف (OTP)" : lang === "fr" ? "Se connecter par téléphone (OTP)" : "Continue with phone (OTP)"}
                  </button>
                </p>
              )}

              {authMode === "login" && !authPhoneMode && (
                <>
                  <p className="auth-mode-switch">
                    <button
                      className="view-btn"
                      type="button"
                      onClick={() => {
                        setAuthMode("reset-request");
                        setAuthMessage("");
                      }}
                    >
                      {t.forgotPassword}
                    </button>
                  </p>
                  <p>
                    {t.noAccount}{" "}
                    <button className="view-btn" type="button" onClick={() => {
                      setAuthMode("signup");
                      setAuthMessage("");
                    }}>
                      {t.signup}
                    </button>
                  </p>
                </>
              )}
              {authMode === "signup" && (
                <p>
                  {t.haveAccount}{" "}
                  <button className="view-btn" type="button" onClick={() => {
                    setAuthMode("login");
                    setAuthMessage("");
                  }}>
                    {t.login}
                  </button>
                </p>
              )}
              {authMode === "reset-request" && (
                <p>
                  {t.haveAccount}{" "}
                  <button className="view-btn" type="button" onClick={() => {
                    setAuthMode("login");
                    setAuthMessage("");
                  }}>
                    {t.login}
                  </button>
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;