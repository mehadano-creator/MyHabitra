import { useEffect, useMemo, useRef, useState } from "react";
import { HotelListingCard, HotelSearchBar } from "./HotelComponents.jsx";
import { hotelTranslations } from "./hotelTranslations.js";
import HotelOwnerDashboard from "./HotelOwnerDashboard.jsx";
import "./HotelMarketplace.css";

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function nightsBetween(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(checkIn + "T00:00:00");
  const end = new Date(checkOut + "T00:00:00");
  return Math.max(0, Math.round((end - start) / 86400000));
}

function mapHotel(row) {
  const roomTypes = row.hotel_room_types || [];
  const rooms = row.hotel_rooms || [];
  const prices = [...roomTypes.map((item) => Number(item.price_per_night)), ...rooms.map((item) => Number(item.price_per_night))]
    .filter((value) => Number.isFinite(value) && value > 0);
  const photos = [
    ...(Array.isArray(row.metadata?.photos) ? row.metadata.photos : []),
    ...roomTypes.flatMap((item) => item.photos || []),
    ...rooms.flatMap((item) => item.photos || [])
  ];
  const reviews = Array.isArray(row.hotel_reviews) ? row.hotel_reviews : [];
  const guestRating = reviews.length
    ? reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviews.length
    : 0;
  return {
    ...row,
    currency: row.currency || "MAD",
    hotel_category: row.category,
    star_rating: Number(row.metadata?.star_rating || 0),
    rating: Number(guestRating.toFixed(1)),
    review_count: reviews.length,
    amenities: Array.isArray(row.metadata?.amenities) ? row.metadata.amenities : [],
    price_per_night: prices.length ? Math.min(...prices) : 0,
    main_image_url: row.metadata?.main_image_url || photos[0] || "",
    hotel_room_types: roomTypes,
    hotel_rooms: rooms
  };
}

export default function HotelMarketplace({ supabase, user, lang = "fr", baseT = {}, onRequireLogin, onManageHotel, favorites = [], onToggleFavorite, favoritesOnly = false, hideGuestBookings = false, sharedDestination = "", sharedCheckIn = "", sharedCheckOut = "", sharedGuests = "2", sharedChildren = "0", sharedStayType = "All", hideSearchBar = false, isHost = false }) {
  const t = { ...(hotelTranslations[lang] || hotelTranslations.fr), ...baseT };
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [availabilityIds, setAvailabilityIds] = useState(null);
  const [availabilityError, setAvailabilityError] = useState("");
  const [minimumStars, setMinimumStars] = useState("0");
  const [minimumPrice, setMinimumPrice] = useState("");
  const [maximumPrice, setMaximumPrice] = useState("");
  const [sortOrder, setSortOrder] = useState("recommended");
  const [hotelCategoryFilter, setHotelCategoryFilter] = useState("all");
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [destination, setDestination] = useState(sharedDestination);
  const [checkIn, setCheckIn] = useState(sharedCheckIn);
  const [checkOut, setCheckOut] = useState(sharedCheckOut);
  const [guests, setGuests] = useState(sharedGuests);
  const [children, setChildren] = useState(sharedChildren);
  const [rooms, setRooms] = useState("1");
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [selectedRoomTypeId, setSelectedRoomTypeId] = useState("");
  const [selectedRoomIds, setSelectedRoomIds] = useState([]);
  const [seasonalRates, setSeasonalRates] = useState([]);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMessage, setBookingMessage] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [guestBookings, setGuestBookings] = useState([]);
  const [guestBookingRefreshTick, setGuestBookingRefreshTick] = useState(0);
  const [waitlistRefreshTick, setWaitlistRefreshTick] = useState(0);
  const waitlistSnapshotRef = useRef({ userId: null, availableIds: null });
  const [waitlistRequests, setWaitlistRequests] = useState([]);
  const [guestBookingsError, setGuestBookingsError] = useState("");
  const [cancellingBookingId, setCancellingBookingId] = useState("");
  const [reviewedBookingIds, setReviewedBookingIds] = useState([]);
  const [reviewBookingId, setReviewBookingId] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);

  useEffect(() => {
    setDestination(sharedDestination);
    setCheckIn(sharedCheckIn);
    setCheckOut(sharedCheckOut);
    setGuests(sharedGuests);
    setChildren(sharedChildren);
  }, [sharedDestination, sharedCheckIn, sharedCheckOut, sharedGuests, sharedChildren]);

  useEffect(() => {
    let active = true;
    async function loadHotels() {
      if (!supabase) {
        setHotels([]);
        setLoadError(t.listingsNotConfigured || "Hotel service is unavailable.");
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("hotels")
          .select("id, owner_id, name, description, address, city, website, room_management_mode, verification_status, category, currency, created_at, updated_at, metadata, country, booking_mode, hotel_room_types(id, hotel_id, name, description, capacity, beds, price_per_night, currency, total_rooms, amenities, photos, created_at, updated_at), hotel_rooms(id, hotel_id, description, capacity, beds, price_per_night, currency, status, amenities, photos, created_at, updated_at), hotel_reviews(id, hotel_id, rating, comment, created_at)")
          .eq("verification_status", "verified")
          .order("created_at", { ascending: false });
        if (error) throw error;
        if (active) {
          setHotels((data || []).map(mapHotel));
          setLoadError("");
        }
      } catch (error) {
        if (active) setLoadError(error?.message || "Could not load hotels.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHotels();
    return () => { active = false; };
  }, [supabase, t.listingsNotConfigured]);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    const channel = supabase
      .channel("locahome-public-hotel-reviews")
      .on("postgres_changes", { event: "*", schema: "public", table: "hotel_reviews" }, async () => {
        const { data, error } = await supabase
          .from("hotels")
          .select("id, owner_id, name, description, address, city, website, room_management_mode, verification_status, category, currency, created_at, updated_at, metadata, country, booking_mode, hotel_room_types(id, hotel_id, name, description, capacity, beds, price_per_night, currency, total_rooms, amenities, photos, created_at, updated_at), hotel_rooms(id, hotel_id, description, capacity, beds, price_per_night, currency, status, amenities, photos, created_at, updated_at), hotel_reviews(id, hotel_id, rating, comment, created_at)")
          .eq("verification_status", "verified")
          .order("created_at", { ascending: false });
        if (!active || error || !data) return;
        const refreshed = data.map(mapHotel);
        setHotels(refreshed);
        setSelectedHotel((current) => current ? refreshed.find((item) => item.id === current.id) || current : current);
      })
      .subscribe();
    return () => { active = false; supabase.removeChannel(channel); };
  }, [supabase]);

  useEffect(() => {
    let active = true;
    async function loadSeasonalRates() {
      if (!selectedHotel?.id || !checkIn || !checkOut || checkOut <= checkIn) {
        setSeasonalRates([]);
        return;
      }
      const { data, error } = await supabase
        .from("hotel_seasonal_rates")
        .select("id, room_type_id, hotel_room_id, start_date, end_date, price_per_night")
        .eq("hotel_id", selectedHotel.id)
        .eq("is_active", true)
        .lt("start_date", checkOut)
        .gt("end_date", checkIn);
      if (!active) return;
      if (error) setBookingError(error.message);
      else setSeasonalRates(data || []);
    }
    loadSeasonalRates();
    return () => { active = false; };
  }, [selectedHotel?.id, checkIn, checkOut, supabase]);

  useEffect(() => {
    let active = true;
    async function loadGuestBookings() {
      if (!user || !supabase) {
        setGuestBookings([]);
        return;
      }
      const [{ data, error }, { data: reviews, error: reviewsError }] = await Promise.all([
        supabase
          .from("hotel_bookings")
          .select("*, hotels(name, city, country)")
          .eq("guest_id", user.id)
          .order("created_at", { ascending: false }),
        supabase.rpc("get_my_hotel_reviewed_booking_ids")
      ]);
      if (!active) return;
      if (error) setGuestBookingsError(error.message);
      else {
        setGuestBookings(data || []);
        setGuestBookingsError("");
      }
      if (!reviewsError) setReviewedBookingIds((reviews || []).map((review) => String(review.booking_id)));
    }
    loadGuestBookings();
    return () => { active = false; };
  }, [supabase, user?.id, guestBookingRefreshTick]);

  useEffect(() => {
    if (!user?.id || !supabase) return undefined;
    const channel = supabase
      .channel(`locahome-hotel-guest-updates-${user.id}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "hotel_bookings", filter: `guest_id=eq.${user.id}`
      }, () => setGuestBookingRefreshTick((current) => current + 1))
      .on("postgres_changes", {
        event: "*", schema: "public", table: "hotel_waitlist_requests", filter: `guest_id=eq.${user.id}`
      }, () => setWaitlistRefreshTick((current) => current + 1))
      .subscribe();
    const fallbackPoll = window.setInterval(() => {
      setGuestBookingRefreshTick((current) => current + 1);
      setWaitlistRefreshTick((current) => current + 1);
    }, 20000);
    return () => {
      window.clearInterval(fallbackPoll);
      supabase.removeChannel(channel);
    };
  }, [supabase, user?.id]);

  async function submitHotelReview(bookingId) {
    if (!user || !supabase || reviewBusy) return;
    setReviewBusy(true);
    setGuestBookingsError("");
    try {
      const { error } = await supabase.rpc("submit_hotel_review", {
        p_booking_id: bookingId,
        p_rating: reviewRating,
        p_comment: reviewComment.trim()
      });
      if (error) throw error;
      setReviewedBookingIds((current) => [...current, String(bookingId)]);
      setReviewBookingId("");
      setReviewComment("");
      setReviewRating(5);
      const { data } = await supabase
        .from("hotels")
        .select("id, owner_id, name, description, address, city, website, room_management_mode, verification_status, category, currency, created_at, updated_at, metadata, country, booking_mode, hotel_room_types(id, hotel_id, name, description, capacity, beds, price_per_night, currency, total_rooms, amenities, photos, created_at, updated_at), hotel_rooms(id, hotel_id, description, capacity, beds, price_per_night, currency, status, amenities, photos, created_at, updated_at), hotel_reviews(id, hotel_id, rating, comment, created_at)")
        .eq("verification_status", "verified");
      if (data) setHotels(data.map(mapHotel));
    } catch (error) {
      setGuestBookingsError(error?.message || "Could not submit your review.");
    } finally {
      setReviewBusy(false);
    }
  }

  async function cancelGuestBooking(bookingId) {
    const confirmationMessage = lang === "ar"
      ? "واش متأكد بغيتي تلغي هاد الحجز؟ هاد العملية ما يمكنش التراجع عليها."
      : lang === "fr"
        ? "Voulez-vous vraiment annuler cette réservation ? Cette action ne peut pas être annulée."
        : "Are you sure you want to cancel this booking? This action cannot be undone.";
    if (!window.confirm(confirmationMessage)) return;
    setCancellingBookingId(bookingId);
    setGuestBookingsError("");
    try {
      const { error } = await supabase.rpc("cancel_hotel_booking", { p_booking_id: bookingId });
      if (error) throw error;
      setGuestBookings((current) => current.map((booking) =>
        booking.id === bookingId ? { ...booking, status: "cancelled" } : booking
      ));
    } catch (error) {
      setGuestBookingsError(error?.message || "Could not cancel booking.");
    } finally {
      setCancellingBookingId("");
    }
  }

  useEffect(() => {
    if (!selectedHotel) return;
    setSelectedRoomTypeId(selectedHotel.hotel_room_types?.[0]?.id || "");
    setSelectedRoomIds([]);
    setBookingMessage("");
    setBookingError("");
  }, [selectedHotel]);

  useEffect(() => {
    let active = true;
    let knownAvailable = new Set();
    async function loadWaitlist() {
      if (!user || !supabase) {
        setWaitlistRequests([]);
        waitlistSnapshotRef.current = { userId: null, availableIds: null };
        return;
      }
      const { data, error } = await supabase
        .from("hotel_waitlist_requests")
        .select("*, hotels(name, city, country)")
        .eq("guest_id", user.id)
        .order("created_at", { ascending: false });
      if (!active || error) return;
      const requests = data || [];
      const availableIds = new Set(requests
        .filter((request) => request.status === "availability_open")
        .map((request) => request.id));
      const previousSnapshot = waitlistSnapshotRef.current;
      const isFirstSnapshotForUser = previousSnapshot.userId !== user.id
        || previousSnapshot.availableIds === null;
      const newlyAvailable = isFirstSnapshotForUser
        ? []
        : requests.filter((request) =>
            request.status === "availability_open"
            && !previousSnapshot.availableIds.has(request.id)
          );
      waitlistSnapshotRef.current = { userId: user.id, availableIds };
      setWaitlistRequests(requests);
      if (newlyAvailable.length) {
        setBookingMessage(lang === "ar"
          ? "تفرغات غرفة فالفندق ديالك. دخل للائحة الانتظار وعاود جرّب الحجز."
          : lang === "fr"
            ? "Une chambre s’est libérée pour votre demande. Réessayez votre réservation."
            : "A room may now be available for your waitlist request. Please retry your booking.");
      }
    }
    loadWaitlist();
    const refreshInterval = window.setInterval(loadWaitlist, 20000);
    return () => { active = false; window.clearInterval(refreshInterval); };
  }, [supabase, user?.id, lang, waitlistRefreshTick]);

  useEffect(() => {
    let active = true;
    setAvailabilityIds(null);
    async function searchAvailability() {
      if (!supabase || !checkIn || !checkOut || checkOut <= checkIn) {
        setAvailabilityError("");
        return;
      }
      const { data, error } = await supabase.rpc("search_hotel_availability", {
        p_check_in: checkIn,
        p_check_out: checkOut,
        p_num_adults: Math.max(1, Number.parseInt(guests, 10) || 1),
        p_num_children: Math.max(0, Number.parseInt(children, 10) || 0),
        p_num_rooms: Math.max(1, Number.parseInt(rooms, 10) || 1)
      });
      if (!active) return;
      if (error) {
        setAvailabilityError(error.message || "Availability could not be checked.");
        setAvailabilityIds(null);
      } else {
        setAvailabilityError("");
        setAvailabilityIds(new Set((data || []).filter((item) => item.has_availability).map((item) => String(item.hotel_id))));
      }
    }
    const debounceId = window.setTimeout(searchAvailability, 350);
    return () => {
      active = false;
      window.clearTimeout(debounceId);
    };
  }, [supabase, checkIn, checkOut, guests, children, rooms]);

  const availableHotelCategories = useMemo(() =>
    [...new Set(hotels.map((hotel) => hotel.hotel_category).filter(Boolean))].sort(),
  [hotels]);
  const availableHotelAmenities = useMemo(() =>
    [...new Set(hotels.flatMap((hotel) => hotel.amenities || []).filter(Boolean))].sort(),
  [hotels]);

  const filteredHotels = useMemo(() => {
    if (sharedStayType !== "All" && sharedStayType !== "Hotels") return [];
    const query = destination.trim().toLocaleLowerCase();
    const matchingHotels = (query ? hotels.filter((hotel) =>
      [hotel.name, hotel.city, hotel.country, hotel.address]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase().includes(query))
    ) : hotels).map((hotel) => ({
      ...hotel,
      hasSearchAvailability: availabilityIds
        ? availabilityIds.has(String(hotel.id))
        : null
    })).filter((hotel) =>
      Number(hotel.star_rating || 0) >= Number(minimumStars) &&
      (hotelCategoryFilter === "all" || hotel.hotel_category === hotelCategoryFilter) &&
      selectedAmenities.every((amenity) => (hotel.amenities || []).includes(amenity)) &&
      (!minimumPrice || Number(hotel.price_per_night || 0) >= Number(minimumPrice)) &&
      (!maximumPrice || Number(hotel.price_per_night || 0) <= Number(maximumPrice))
    );
    const sortedHotels = [...matchingHotels].sort((a, b) => {
      if (sortOrder === "price_asc") return Number(a.price_per_night || 0) - Number(b.price_per_night || 0);
      if (sortOrder === "price_desc") return Number(b.price_per_night || 0) - Number(a.price_per_night || 0);
      if (sortOrder === "rating") return Number(b.rating || 0) - Number(a.rating || 0) || Number(b.star_rating || 0) - Number(a.star_rating || 0);
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
    return favoritesOnly
      ? sortedHotels.filter((hotel) => favorites.map(String).includes(String(hotel.id)))
      : sortedHotels;
  }, [hotels, destination, sharedStayType, favoritesOnly, favorites, availabilityIds, minimumStars, minimumPrice, maximumPrice, sortOrder, hotelCategoryFilter, selectedAmenities]);

  const selectedRoomType = selectedHotel?.hotel_room_types?.find((item) => item.id === selectedRoomTypeId);
  const selectedRooms = selectedHotel?.hotel_rooms?.filter((item) => selectedRoomIds.includes(item.id)) || [];
  const roomCount = selectedHotel?.room_management_mode === "individual_rooms"
    ? Math.max(1, selectedRoomIds.length)
    : Math.max(1, Number.parseInt(rooms, 10) || 1);
  const nights = nightsBetween(checkIn, checkOut);
  const stayDates = Array.from({ length: Math.max(0, nights) }, (_, index) => {
    const day = new Date(`${checkIn}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + index);
    return day.toISOString().slice(0, 10);
  });
  const rateForDate = (targetId, basePrice, day) => {
    const seasonal = seasonalRates.find((rate) =>
      (rate.room_type_id === targetId || rate.hotel_room_id === targetId)
      && rate.start_date <= day && rate.end_date > day
    );
    return Number(seasonal?.price_per_night ?? basePrice ?? 0);
  };
  const basePricePerNight = selectedHotel?.room_management_mode === "individual_rooms"
    ? selectedRooms.reduce((sum, item) => sum + Number(item.price_per_night || 0), 0)
    : Number(selectedRoomType?.price_per_night || 0) * roomCount;
  const pricePerNight = nights > 0
    ? stayDates.reduce((sum, day) => sum + (selectedHotel?.room_management_mode === "individual_rooms"
      ? selectedRooms.reduce((roomSum, room) => roomSum + rateForDate(room.id, room.price_per_night, day), 0)
      : rateForDate(selectedRoomType?.id, selectedRoomType?.price_per_night, day) * roomCount), 0) / nights
    : basePricePerNight;
  const totalPrice = pricePerNight * nights;
  const bookingMode = selectedHotel?.booking_mode || "request_to_book";
  const isOwnHotel = Boolean(user?.id && selectedHotel?.owner_id === user.id);
  const ownHotelBookingMessage = lang === "ar"
    ? "هذا الفندق ملكك، لا يمكنك حجزه من نفس الحساب."
    : lang === "fr"
      ? "Vous ne pouvez pas réserver votre propre établissement."
      : "You cannot book your own hotel.";
  const bookingDatesValid = Boolean(checkIn && checkOut && nights > 0);
  const bookingRoomSelected = selectedHotel?.room_management_mode === "individual_rooms"
    ? selectedRoomIds.length === roomCount
    : Boolean(selectedRoomTypeId);

  async function submitBooking(mode) {
    setBookingMessage("");
    setBookingError("");
    if (!user) {
      onRequireLogin?.();
      return;
    }
    if (!selectedHotel) return;
    if (selectedHotel.owner_id && selectedHotel.owner_id === user.id) {
      setBookingError(ownHotelBookingMessage);
      return;
    }
    if (!checkIn || !checkOut || nights < 1) {
      setBookingError(t.selectDates || "Choose valid check-in and check-out dates.");
      return;
    }
    const adultCount = Math.max(1, Number.parseInt(guests, 10) || 1);
    const childCount = Math.max(0, Number.parseInt(children, 10) || 0);
    if (adultCount > 100 || childCount > 100) {
      setBookingError(t.guestCountInvalid || "Guest count is invalid.");
      return;
    }
    if (selectedHotel.room_management_mode === "room_types" && selectedRoomType) {
      if (roomCount > Number(selectedRoomType.total_rooms || 0)) {
        setBookingError(t.roomCountExceeded || "Requested rooms exceed this room type inventory.");
        return;
      }
      if (adultCount + childCount > Number(selectedRoomType.capacity || 0) * roomCount) {
        setBookingError(t.guestCapacityExceeded || "Guest count exceeds the selected rooms capacity.");
        return;
      }
    }
    if (selectedHotel.room_management_mode === "room_types" && !selectedRoomTypeId) {
      setBookingError(t.selectRoom || "Choose a room type.");
      return;
    }

    const unavailableForSearch = availabilityIds !== null
      && !availabilityIds.has(String(selectedHotel.id));
    if (unavailableForSearch) {
      setBookingBusy(true);
      try {
        const { data: waitlistId, error: waitlistError } = await supabase.rpc("join_hotel_waitlist", {
          p_hotel_id: selectedHotel.id,
          p_check_in: checkIn,
          p_check_out: checkOut,
          p_num_adults: adultCount,
          p_num_children: childCount,
          p_num_rooms: roomCount,
          p_room_type_id: selectedHotel.room_management_mode === "room_types" ? selectedRoomTypeId : null
        });
        if (waitlistError) throw waitlistError;
        setWaitlistRequests((current) => [{
          id: waitlistId,
          hotel_id: selectedHotel.id,
          guest_id: user.id,
          check_in: checkIn,
          check_out: checkOut,
          num_rooms: roomCount,
          status: "waiting",
          hotels: { name: selectedHotel.name, city: selectedHotel.city, country: selectedHotel.country }
        }, ...current]);
        setBookingError("");
        setBookingMessage(lang === "ar"
          ? "الفندق عامر فهاد التواريخ. زدناك للائحة الانتظار وغادي نعلموك إلا توفرت غرفة."
          : lang === "fr"
            ? "L’hôtel est complet pour ces dates. Vous êtes sur la liste d’attente et serez averti si une chambre se libère."
            : "This hotel is fully booked for these dates. You have joined the waitlist and will be notified if a room opens.");
      } catch (waitlistError) {
        setBookingError(waitlistError?.message || "Could not join the hotel waitlist.");
      } finally {
        setBookingBusy(false);
      }
      return;
    }

    if (selectedHotel.room_management_mode === "individual_rooms" && selectedRooms.reduce((sum, room) => sum + Number(room.capacity || 0), 0) < adultCount + childCount) {
      setBookingError(t.selectedRoomCapacity || "Selected rooms do not have enough capacity.");
      return;
    }

    if (selectedHotel.room_management_mode === "individual_rooms" && selectedRoomIds.length !== roomCount) {
      setBookingError(t.selectRoom || "Choose the requested number of rooms.");
      return;
    }
    setBookingBusy(true);
    try {
      const { data: identityProfile, error: identityError } = await supabase
        .from("profiles")
        .select("identity_verified_at")
        .eq("id", user.id)
        .maybeSingle();
      if (identityError) throw identityError;
      if (!identityProfile?.identity_verified_at) {
        throw new Error(t.bookingIdentityRequired || "Identity verification is required before booking.");
      }

      const { data: createdBookingId, error } = await supabase.rpc("create_hotel_booking", {
        p_hotel_id: selectedHotel.id,
        p_check_in: checkIn,
        p_check_out: checkOut,
        p_num_adults: adultCount,
        p_num_children: childCount,
        p_num_rooms: roomCount,
        p_booking_mode: mode,
        p_room_type_id: selectedHotel.room_management_mode === "room_types" ? selectedRoomTypeId : null,
        p_room_ids: selectedHotel.room_management_mode === "individual_rooms" ? selectedRoomIds : null
      });
      if (error) throw error;
      setBookingMessage(mode === "instant"
        ? (t.hotelBookingConfirmed || "Your booking is confirmed.")
        : (t.hotelBookingRequestSent || "Your booking request has been sent."));
      setSelectedRoomIds([]);
      if (createdBookingId) {
        const { data: refreshedBookings, error: refreshError } = await supabase
          .from("hotel_bookings")
          .select("*, hotels(name, city, country)")
          .eq("guest_id", user.id)
          .order("created_at", { ascending: false });
        if (refreshError) setGuestBookingsError(refreshError.message);
        else {
          setGuestBookings(refreshedBookings || []);
          setGuestBookingsError("");
        }
      }
    } catch (error) {
      const errorMessage = error?.message || "Booking could not be completed.";
      const soldOut = /not enough rooms|unavailable|already booked|select exactly the requested individual rooms/i.test(errorMessage);
      if (soldOut) {
        try {
          const { data: waitlistId, error: waitlistError } = await supabase.rpc("join_hotel_waitlist", {
            p_hotel_id: selectedHotel.id,
            p_check_in: checkIn,
            p_check_out: checkOut,
            p_num_adults: adultCount,
            p_num_children: childCount,
            p_num_rooms: roomCount,
            p_room_type_id: selectedHotel.room_management_mode === "room_types" ? selectedRoomTypeId : null
          });
          if (waitlistError) throw waitlistError;
          setWaitlistRequests((current) => [{
            id: waitlistId,
            hotel_id: selectedHotel.id,
            guest_id: user.id,
            check_in: checkIn,
            check_out: checkOut,
            num_rooms: roomCount,
            status: "waiting",
            hotels: { name: selectedHotel.name, city: selectedHotel.city, country: selectedHotel.country }
          }, ...current]);
          setBookingError("");
          setBookingMessage(lang === "ar"
            ? "الفندق عامر بالكامل. تسجل طلبك فـ لائحة الانتظار، وغادي يبان ليك ملي تفرغ شي غرفة."
            : lang === "fr"
              ? "L’hôtel est complet. Votre demande est ajoutée à la liste d’attente. Vous serez informé lorsqu’une chambre se libérera."
              : "The hotel is fully booked. Your request is on the waitlist and will be marked when a room becomes available.");
        } catch (waitlistError) {
          setBookingError(waitlistError?.message || errorMessage);
        }
      } else {
        setBookingError(errorMessage);
      }
    } finally {
      setBookingBusy(false);
    }
  }

  if (sharedStayType !== "Hotels") return null;

  return (
    <section className="hotel-marketplace-section" id="hotels">
      <div className="section-heading hotel-section-heading">
        <div>
          <p className="eyebrow">{t.hotelsNav || "Hotels"}</p>
          <h2>{t.hotelSearchTitle || "Find your stay"}</h2>
          <p>{t.hotelSectionDescription || "Verified hotels, riads and serviced stays."}</p>
        </div>
        {onManageHotel && (
          <button type="button" className="secondary hotel-owner-entry" onClick={onManageHotel}>
            {t.listHotel || "List your hotel or riad"}
          </button>
        )}
      </div>

      {!hideSearchBar && <HotelSearchBar
        destination={destination}
        checkIn={checkIn}
        checkOut={checkOut}
        guests={guests}
        children={children}
        rooms={rooms}
        onDestinationChange={setDestination}
        onCheckInChange={setCheckIn}
        onCheckOutChange={setCheckOut}
        onGuestsChange={setGuests}
        onChildrenChange={setChildren}
        onRoomsChange={setRooms}
        onSearch={() => setSelectedHotel(null)}
        lang={lang}
        t={t}
      />}
      {!selectedHotel && (
        <div className="hotel-results-toolbar">
          <p>{filteredHotels.length} {t.availableStays || "available stays"}</p>
          <label>
            {t.stayType || "Stay type"}
            <select value={hotelCategoryFilter} onChange={(event) => setHotelCategoryFilter(event.target.value)}>
              <option value="all">{t.allTypes || "All types"}</option>
              {availableHotelCategories.map((category) => <option key={category} value={category}>{t[`hotelCategory_${category}`] || category}</option>)}
            </select>
          </label>
          <details className="hotel-amenity-filter">
            <summary>{lang === "ar" ? `التجهيزات ${selectedAmenities.length ? `(${selectedAmenities.length})` : ""}` : lang === "en" ? `Amenities ${selectedAmenities.length ? `(${selectedAmenities.length})` : ""}` : `Équipements ${selectedAmenities.length ? `(${selectedAmenities.length})` : ""}`}</summary>
            <div className="hotel-amenity-filter-options">
              {availableHotelAmenities.map((amenity) => (
                <label key={amenity}>
                  <input type="checkbox" checked={selectedAmenities.includes(amenity)} onChange={(event) => setSelectedAmenities((current) => event.target.checked ? [...current, amenity] : current.filter((item) => item !== amenity))} />
                  <span>{amenity}</span>
                </label>
              ))}
              {!availableHotelAmenities.length && <small>{t.noAmenities || "No amenities listed."}</small>}
            </div>
          </details>
          <label>
            {t.minimumStars || "Minimum stars"}
            <select value={minimumStars} onChange={(event) => setMinimumStars(event.target.value)}>
              <option value="0">{t.any || "Any"}</option>
              {[1, 2, 3, 4, 5].map((stars) => <option key={stars} value={String(stars)}>{stars} ★+</option>)}
            </select>
          </label>
          <label>
            {t.minPriceNight || "Min price / night"}
            <input type="number" min="0" value={minimumPrice} onChange={(event) => setMinimumPrice(event.target.value)} placeholder="0" />
          </label>
          <label>
            {t.maxPriceNight || "Max price / night"}
            <input type="number" min="0" value={maximumPrice} onChange={(event) => setMaximumPrice(event.target.value)} placeholder="—" />
          </label>
          {(hotelCategoryFilter !== "all" || selectedAmenities.length > 0 || minimumStars !== "0" || minimumPrice || maximumPrice) && (
            <button type="button" className="secondary hotel-clear-filters" onClick={() => { setHotelCategoryFilter("all"); setSelectedAmenities([]); setMinimumStars("0"); setMinimumPrice(""); setMaximumPrice(""); }}>
              {t.clearFilters || "Clear filters"}
            </button>
          )}
          <label>
            {t.sortBy || "Sort by"}
            <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
              <option value="recommended">{t.newest || "Newest"}</option>
              <option value="price_asc">{t.priceLowHigh || "Price: low to high"}</option>
              <option value="price_desc">{t.priceHighLow || "Price: high to low"}</option>
              <option value="rating">{t.highestRated || "Highest rated"}</option>
            </select>
          </label>
        </div>
      )}
      {availabilityError && <p className="hotel-feedback" role="status">{lang === "ar" ? "تعذر التحقق من التوفر المباشر؛ الحجوزات النهائية كتعاود تتحقق من قاعدة البيانات." : lang === "fr" ? "Disponibilité en direct indisponible ; le stock sera revérifié au moment de la réservation." : "Live availability could not be checked; inventory is still validated when booking."}</p>}

      {loading && <p className="hotel-feedback">{t.loading || "Loading hotels..."}</p>}
      {!loading && loadError && <p className="hotel-feedback error" role="alert">{loadError}</p>}
      {!loading && !loadError && filteredHotels.length === 0 && (
        favoritesOnly ? (
          <p className="hotel-feedback">{lang === "ar" ? "مازال ما عندك حتى فندق فالمفضلة." : lang === "en" ? "You have no favorite hotels yet." : "Vous n'avez pas encore d'hôtel favori."}</p>
        ) : (
          <div className="hotel-empty-state">
            <div className="hotel-empty-icon" aria-hidden="true">⌂</div>
            <div className="hotel-empty-copy">
              <p className="eyebrow">{t.hotelEmptyEyebrow || "A new place to stay"}</p>
              <h3>{t.hotelEmptyTitle || "No verified hotels in this search yet"}</h3>
              <p>{t.noHotelsFound || "No verified hotels found for this destination."}</p>
              <p>{t.hotelEmptyDescription || "Own a hotel or riad? Publish it on LocaHome and welcome your first guests."}</p>
              {onManageHotel && (
                <button type="button" className="primary hotel-empty-action" onClick={onManageHotel}>
                  {t.hotelOwnerPathwayAction || "List your hotel or riad"}
                </button>
              )}
            </div>
          </div>
        )
      )}

      {selectedHotel ? (
        <div className="hotel-detail-panel">
          <button type="button" className="hotel-back-link" onClick={() => setSelectedHotel(null)}>
            ← {t.hotelsNav || "All hotels"}
          </button>
          <div className="hotel-detail-header">
            {selectedHotel.main_image_url && <img src={selectedHotel.main_image_url} alt={selectedHotel.name} />}
            <div>
              <p className="eyebrow">{t["hotelCategory_" + selectedHotel.category] || selectedHotel.category}</p>
              <h3>{selectedHotel.name}</h3>
              <p>{[selectedHotel.address, selectedHotel.city, selectedHotel.country].filter(Boolean).join(", ")}</p>
              <p>{selectedHotel.description}</p>
              {selectedHotel.star_rating > 0 && <p className="hotel-detail-stars">{"★".repeat(selectedHotel.star_rating)} <span>{selectedHotel.star_rating}/5</span></p>}
              {selectedHotel.amenities?.length > 0 && <div className="hotel-detail-amenities"><strong>{t.amenitiesAndFacilities || "Amenities & facilities"}</strong><p>{selectedHotel.amenities.join(" · ")}</p></div>}
              {(selectedHotel.metadata?.check_in_time || selectedHotel.metadata?.check_out_time) && <p className="hotel-detail-times">{t.checkInLabel || "Check-in"}: {selectedHotel.metadata?.check_in_time || "15:00"} · {t.checkOutLabel || "Check-out"}: {selectedHotel.metadata?.check_out_time || "11:00"}</p>}
              {selectedHotel.metadata?.house_rules && <p className="hotel-detail-rules">{selectedHotel.metadata.house_rules}</p>}
            </div>
          </div>

          <section className="hotel-public-reviews" aria-label={t.guestReviews || "Guest reviews"}>
            <div className="section-heading">
              <h3>{t.guestReviews || "Guest reviews"}</h3>
              {selectedHotel.hotel_reviews?.length > 0 && (
                <strong>★ {(selectedHotel.hotel_reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / selectedHotel.hotel_reviews.length).toFixed(1)} · {selectedHotel.hotel_reviews.length}</strong>
              )}
            </div>
            {selectedHotel.hotel_reviews?.length ? (
              <div className="hotel-public-review-list">
                {selectedHotel.hotel_reviews.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map((review) => (
                  <article className="hotel-public-review" key={review.id}>
                    <strong>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</strong>
                    {review.comment && <p>{review.comment}</p>}
                    <small>{new Date(review.created_at).toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "en" ? "en" : "fr-FR")}</small>
                  </article>
                ))}
              </div>
            ) : <p className="hotel-feedback">{t.noGuestReviews || "No guest reviews yet."}</p>}
          </section>

          <div className="hotel-booking-form">
            <h3>{t.bookYourStay || "Book your stay"}</h3>
            <div className="hotel-booking-guest-counts">
              <label>{t.checkInDate || "Check-in date"}
                <input type="date" min={localDateString()} value={checkIn} onChange={(event) => { setCheckIn(event.target.value); if (checkOut && event.target.value >= checkOut) setCheckOut(""); }} />
              </label>
              <label>{t.checkOutDate || "Check-out date"}
                <input type="date" min={checkIn || localDateString()} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} />
              </label>
            </div>
            <p>{checkIn && checkOut ? (nights + " " + (t.nights || "nights")) : (t.selectDates || "Choose dates to continue.")}</p>
            {selectedHotel.room_management_mode === "room_types" ? (
              <label>
                {t.selectRoom || "Room type"}
                <select value={selectedRoomTypeId} onChange={(event) => setSelectedRoomTypeId(event.target.value)}>
                  <option value="">{t.selectRoom || "Select a room"}</option>
                  {selectedHotel.hotel_room_types.map((roomType) => (
                    <option key={roomType.id} value={roomType.id}>
                      {roomType.name} · {roomType.capacity} {t.guests || "guests"} · {roomType.price_per_night} {selectedHotel.currency}/{t.nightPrice || "night"}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                {t.selectRoom || "Select rooms"}
                <select multiple value={selectedRoomIds} onChange={(event) => setSelectedRoomIds(Array.from(event.target.selectedOptions, (option) => option.value))}>
                  {selectedHotel.hotel_rooms.filter((room) => room.status === "available").map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.room_number} · {room.capacity} {t.guests || "guests"} · {room.price_per_night} {selectedHotel.currency}/{t.nightPrice || "night"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {((selectedRoomType?.photos?.length || 0) + selectedRooms.reduce((sum, room) => sum + (room.photos?.length || 0), 0)) > 0 && (
              <div className="hotel-selected-room-photos" aria-label={t.roomPhotos || "Room photos"}>
                {(selectedHotel.room_management_mode === "room_types"
                  ? (selectedRoomType?.photos || [])
                  : selectedRooms.flatMap((room) => room.photos || [])
                ).map((url) => <img key={url} src={url} alt={selectedHotel.name + " " + (t.roomType || "room")} loading="lazy" />)}
              </div>
            )}
            <div className="hotel-booking-guest-counts">
              {selectedHotel.room_management_mode === "room_types" && (
                <label>{t.roomsLabel || "Rooms"}
                  <input type="number" min="1" max="20" value={rooms} onChange={(event) => setRooms(String(Math.max(1, Math.min(20, Number(event.target.value) || 1))))} />
                </label>
              )}
              <label>{t.hotelSearchGuests || (lang === "ar" ? "البالغون" : lang === "en" ? "Adults" : "Adultes")}
                <input type="number" min="1" max="100" value={guests} onChange={(event) => setGuests(String(Math.max(1, Math.min(100, Number(event.target.value) || 1))))} />
              </label>
              <label>{t.hotelSearchChildren || (lang === "ar" ? "الأطفال" : lang === "en" ? "Children" : "Enfants")}
                <input type="number" min="0" max="100" value={children} onChange={(event) => setChildren(String(Math.max(0, Math.min(100, Number(event.target.value) || 0))))} />
              </label>
            </div>
            <div className="hotel-price-summary" aria-live="polite">
              <div className="hotel-price-breakdown">
                <span>{t.averagePriceNight || "Average price per night"}</span>
                <strong>{pricePerNight.toLocaleString()} {selectedHotel.currency}</strong>
                <small>
                  {nights} {t.nightsUnit || "nights"}
                  {" · "}
                  {roomCount} {t.roomsUnit || "rooms"}
                  {" · "}
                  {Number(guests) || 1} {t.adultsUnit || "adults"}
                  {Number(children) > 0 ? ` · ${children} ${t.childrenUnit || "children"}` : ""}
                </small>
              </div>
              <div className="hotel-price-total">
                <span>{t.totalPrice || (t.estimatedTotal || "Estimated total")}</span>
                <strong>{totalPrice.toLocaleString()} {selectedHotel.currency}</strong>
              </div>
              <small className="hotel-price-note">
                {lang === "ar" ? "الثمن محسوب حسب الغرفة والتواريخ المختارة، دون رسوم إضافية غير محددة." : lang === "fr" ? "Calculé selon la chambre et les dates choisies, hors frais supplémentaires non indiqués." : "Calculated from the selected room and dates; excludes any additional fees not listed."}
              </small>
            </div>
            {isOwnHotel && <p className="hotel-feedback" role="note">{ownHotelBookingMessage}</p>}
            {bookingError && <p className="hotel-feedback error" role="alert">{bookingError}</p>}
            {bookingMessage && <p className="hotel-feedback success" role="status">{bookingMessage}</p>}
            <div className="hotel-booking-actions">
              {(bookingMode === "instant" || bookingMode === "both") && (
                <button type="button" className="primary" disabled={bookingBusy || isOwnHotel || !bookingDatesValid || !bookingRoomSelected} onClick={() => submitBooking("instant")}>
                  {bookingBusy ? (t.processing || "Processing...") : (t.bookNow || "Book now")}
                </button>
              )}
              {(bookingMode === "request_to_book" || bookingMode === "both") && (
                <button type="button" className="secondary" disabled={bookingBusy || isOwnHotel || !bookingDatesValid || !bookingRoomSelected} onClick={() => submitBooking("request_to_book")}>
                  {bookingBusy ? (t.processing || "Processing...") : (t.sendRequest || "Request to book")}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="hotel-cards-grid">
          {filteredHotels.map((hotel) => (
            <HotelListingCard
              key={hotel.id}
              hotel={hotel}
              favorite={favorites.map(String).includes(String(hotel.id))}
              onSelect={setSelectedHotel}
              onToggleFavorite={() => onToggleFavorite?.(hotel.id, "hotel")}
              lang={lang}
              t={t}
              formatPrice={(price) => `${new Intl.NumberFormat(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-US", { maximumFractionDigits: 2 }).format(Number(price) || 0)} ${hotel.currency || "MAD"}`}
            />
          ))}
        </div>
      )}
      {user && !hideGuestBookings && (
        <div className="hotel-guest-bookings">
          <h3>{t.myHotelBookings || "My hotel reservations"}</h3>
          {guestBookingsError && <p className="hotel-feedback error" role="alert">{guestBookingsError}</p>}
          {guestBookings.length === 0 ? <p>{t.noHotelBookings || "No hotel reservations yet."}</p> : (
            <div className="hotel-owner-bookings">
              {guestBookings.map((booking) => (
                <article className="hotel-owner-booking hotel-guest-booking-card" key={booking.id}>
                  <div className="hotel-guest-booking-main">
                    <div className="hotel-guest-booking-heading">
                      <strong>{booking.hotels?.name || (t.hotelsNav || "Hotel")}</strong>
                      <span className={`hotel-booking-status status-${["pending", "accepted", "rejected", "cancelled", "checked_out"].includes(booking.status) ? booking.status : "other"}`}>
                        {t.bookingStatusLabels?.[booking.status] || booking.status}
                      </span>
                    </div>
                    <p className="hotel-guest-booking-dates">
                      {new Date(`${booking.check_in}T00:00:00`).toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : lang === "de" ? "de-DE" : lang === "es" ? "es-ES" : lang === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "short", year: "numeric" })}
                      <span aria-hidden="true"> → </span>
                      {new Date(`${booking.check_out}T00:00:00`).toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : lang === "de" ? "de-DE" : lang === "es" ? "es-ES" : lang === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "short", year: "numeric" })}
                      <span> · {booking.num_rooms} {t.rooms || "rooms"}</span>
                    </p>
                    <strong className="hotel-guest-booking-total">
                      {new Intl.NumberFormat(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : lang === "de" ? "de-DE" : lang === "es" ? "es-ES" : lang === "it" ? "it-IT" : "en-GB", { maximumFractionDigits: 2 }).format(Number(booking.total_price) || 0)} {booking.currency || "MAD"}
                    </strong>
                    {["accepted", "checked_out"].includes(booking.status) && booking.check_out <= localDateString() && (
                      reviewedBookingIds.includes(String(booking.id)) ? (
                        <small className="hotel-review-submitted">{t.thanksReview || "Thanks — review submitted"}</small>
                      ) : (
                        <div className="hotel-review-editor">
                          {reviewBookingId === booking.id ? (
                            <>
                              <label>{t.yourRating || "Your rating"}
                                <select value={reviewRating} onChange={(event) => setReviewRating(Number(event.target.value))}>
                                  {[5,4,3,2,1].map((value) => <option key={value} value={value}>{"★".repeat(value)} ({value}/5)</option>)}
                                </select>
                              </label>
                              <textarea
                                maxLength={2000}
                                value={reviewComment}
                                onChange={(event) => setReviewComment(event.target.value)}
                                aria-label={lang === "ar" ? "تعليق اختياري على الإقامة" : lang === "fr" ? "Commentaire facultatif sur le séjour" : lang === "de" ? "Optionaler Kommentar zum Aufenthalt" : lang === "es" ? "Comentario opcional sobre la estancia" : lang === "it" ? "Commento facoltativo sul soggiorno" : "Optional comment about your stay"}
                                placeholder={lang === "ar" ? "تعليق اختياري: شارك تجربتك..." : lang === "fr" ? "Commentaire facultatif : partagez votre expérience..." : lang === "de" ? "Optionaler Kommentar: Teilen Sie Ihre Erfahrung..." : lang === "es" ? "Comentario opcional: comparte tu experiencia..." : lang === "it" ? "Commento facoltativo: racconta la tua esperienza..." : "Optional comment: share your experience..."}
                              />
                              <div>
                                <button type="button" className="primary" disabled={reviewBusy} onClick={() => submitHotelReview(booking.id)}>{reviewBusy ? (t.processing || "Processing...") : (t.submitReview || "Submit review")}</button>
                                <button type="button" className="secondary" disabled={reviewBusy} onClick={() => setReviewBookingId("")}>{t.cancel || "Cancel"}</button>
                              </div>
                            </>
                          ) : <button type="button" className="secondary" onClick={() => { setReviewBookingId(booking.id); setReviewComment(""); setReviewRating(5); }}>{t.rateStay || "Rate your stay"}</button>}
                        </div>
                      )
                    )}
                  </div>
                  {(booking.status === "pending" || booking.status === "accepted") && (
                    <button type="button" className="secondary" disabled={cancellingBookingId === booking.id} onClick={() => cancelGuestBooking(booking.id)}>
                      {t.cancel || "Cancel"}
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}
      {user && waitlistRequests.length > 0 && (
        <div className="hotel-guest-bookings">
          <h3>{t.waitlistTitle || "My hotel waitlist"}</h3>
          <div className="hotel-owner-bookings">
            {waitlistRequests.map((request) => (
              <article className="hotel-owner-booking" key={request.id}>
                <div>
                  <strong>{request.hotels?.name || t.hotelsNav || "Hotel"}</strong>
                  <p>{request.check_in} → {request.check_out} · {request.num_rooms} {t.rooms || "rooms"}</p>
                  <small>{request.status === "availability_open"
                    ? (t.availabilityOpen || "Availability detected — retry your booking")
                    : request.status === "waiting"
                      ? (t.waiting || "Waiting")
                      : request.status}</small>
                </div>
                <button
                  type="button"
                  className="secondary hotel-waitlist-action"
                  disabled={!hotels.some((hotel) => String(hotel.id) === String(request.hotel_id))}
                  onClick={() => {
                    const targetHotel = hotels.find((hotel) => String(hotel.id) === String(request.hotel_id));
                    if (!targetHotel) return;
                    setDestination(targetHotel.city || targetHotel.name || "");
                    setCheckIn(request.check_in);
                    setCheckOut(request.check_out);
                    setRooms(String(request.num_rooms || 1));
                    setSelectedHotel(targetHotel);
                    setBookingMessage("");
                    setBookingError("");
                  }}
                >
                  {request.status === "availability_open"
                    ? (t.retryBooking || "Try booking again")
                    : (t.viewHotel || "View hotel")}
                </button>
              </article>
            ))}
          </div>
        </div>
      )}
      {isHost && (
        <HotelOwnerDashboard
          supabase={supabase}
          user={user}
          lang={lang}
          baseT={baseT}
        />
      )}
    </section>
  );
}
