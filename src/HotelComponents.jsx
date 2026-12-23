/**
 * LocaHome Hotel System Frontend Components & Utilities
 * 
 * This file provides reusable components and utilities for the hotel booking system.
 * These components integrate with the existing App.jsx via state props and callbacks.
 * 
 * Database Note: These are frontend-only components. Backend RPC functions and database
 * queries will be connected after migrations are approved and applied.
 */

// ============================================================================
// HOTEL LISTING CARD COMPONENT
// ============================================================================
export function HotelListingCard({
  hotel,
  favorite = false,
  onSelect = () => {},
  onToggleFavorite = () => {},
  formatPrice = (price) => `${price} DH`,
  lang = "fr",
  t = {}
}) {
  if (!hotel) return null;

  const rating = hotel.rating || 0;
  const reviewCount = hotel.review_count || 0;
  const image = hotel.main_image_url || "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=400&q=85";
  const pricePerNight = hotel.price_per_night || 0;
  const name = lang === "ar" && hotel.name_ar ? hotel.name_ar : hotel.name;

  return (
    <article className="hotel-card property-card" onClick={() => onSelect(hotel)}>
      <div className="property-image">
        <img src={image} alt={name} loading="lazy" />
        <div className="property-actions">
          <button
            type="button"
            className="favorite-btn"
            aria-label={favorite ? (t.removeFavoriteLabel || "Remove from favorites") : (t.addFavoriteLabel || "Add to favorites")}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite();
            }}
          >
            {favorite ? "♥" : "♡"}
          </button>
        </div>
        {hotel.hotel_category && (
          <span className="property-badge hotel-category-badge">
            {t[`hotelCategory_${hotel.hotel_category}`] || hotel.hotel_category}
          </span>
        )}
        {hotel.star_rating > 0 && <span className="hotel-card-stars" aria-label={`${hotel.star_rating} stars`}>{"★".repeat(hotel.star_rating)}</span>}
      </div>
      <div className="property-info">
        <div className="property-header">
          <div>
            <h3 className="property-title">{name}</h3>
            {hotel.city && (
              <p className="property-location">
                {lang === "ar" && hotel.city_ar ? hotel.city_ar : hotel.city}
              </p>
            )}
          </div>
        </div>

        {hotel.hasSearchAvailability === false && (
          <p className="hotel-availability-status" role="status">
            {lang === "ar" ? "عامر فهاد التواريخ — تقدر تسجل فالانتظار" : lang === "fr" ? "Complet à ces dates — liste d’attente disponible" : "Fully booked for these dates — join the waitlist"}
          </p>
        )}

        {rating > 0 && (
          <div className="property-rating">
            <span className="stars" aria-label={`${rating} stars`}>{"★".repeat(Math.floor(rating))}{"☆".repeat(5 - Math.floor(rating))}</span>
            <span className="review-count">{reviewCount} {t.reviews || "reviews"}</span>
          </div>
        )}

        <p className="property-description">{hotel.description?.substring(0, 100)}...</p>

        <div className="property-footer">
          <div className="price-section">
            <span className="price">{pricePerNight > 0 ? formatPrice(pricePerNight) : (lang === "ar" ? "السعر عند الطلب" : lang === "fr" ? "Prix sur demande" : "Price on request")}</span>
            <span className="unit">{t.nightPrice || "per night"}</span>
          </div>
          <button
            type="button"
            className="view-btn"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(hotel);
            }}
          >
            {t.view || "View"} →
          </button>
        </div>
      </div>
    </article>
  );
}

function hotelSearchLocalDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// ============================================================================
// HOTEL SEARCH COMPONENT
// ============================================================================
export function HotelSearchBar({
  destination = "",
  checkIn = "",
  checkOut = "",
  guests = "1",
  children = "0",
  rooms = "1",
  onDestinationChange = () => {},
  onCheckInChange = () => {},
  onCheckOutChange = () => {},
  onGuestsChange = () => {},
  onChildrenChange = () => {},
  onRoomsChange = () => {},
  onSearch = () => {},
  disabled = false,
  lang = "fr",
  t = {}
}) {
  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch();
  };

  return (
    <form className="hotel-search-bar" onSubmit={handleSubmit}>
      <div className="search-fields">
        <label className="search-field">
          <span>{t.hotelSearchDestination || "Destination"}</span>
          <input
            type="text"
            placeholder={t.city || "City"}
            value={destination}
            onChange={(e) => onDestinationChange(e.target.value)}
            disabled={disabled}
          />
        </label>

        <label className="search-field">
          <span>{t.hotelSearchCheckIn || "Check-in"}</span>
          <input
            type="date"
            min={hotelSearchLocalDate()}
            value={checkIn}
            onChange={(e) => {
              const nextCheckIn = e.target.value;
              onCheckInChange(nextCheckIn);
              if (checkOut && nextCheckIn && checkOut <= nextCheckIn) onCheckOutChange("");
            }}
            disabled={disabled}
          />
        </label>

        <label className="search-field">
          <span>{t.hotelSearchCheckOut || "Check-out"}</span>
          <input
            type="date"
            min={checkIn || hotelSearchLocalDate()}
            value={checkOut}
            onChange={(e) => onCheckOutChange(e.target.value)}
            disabled={disabled}
          />
        </label>

        <label className="search-field">
          <span>{t.hotelSearchGuests || (lang === "ar" ? "البالغون" : lang === "en" ? "Adults" : "Adultes")}</span>
          <input
            type="number"
            min="1"
            max="100"
            step="1"
            value={guests}
            onChange={(e) => onGuestsChange(String(Math.max(1, Math.min(100, Number(e.target.value) || 1))))}
            disabled={disabled}
          />
        </label>

        <label className="search-field">
          <span>{t.hotelSearchChildren || (lang === "ar" ? "الأطفال" : lang === "en" ? "Children" : "Enfants")}</span>
          <input
            type="number"
            min="0"
            max="100"
            step="1"
            value={children}
            onChange={(e) => onChildrenChange(String(Math.max(0, Math.min(100, Number(e.target.value) || 0))))}
            disabled={disabled}
          />
        </label>

        <label className="search-field">
          <span>{t.hotelSearchRooms || "Rooms"}</span>
          <input
            type="number"
            min="1"
            max="20"
            step="1"
            value={rooms}
            onChange={(e) => onRoomsChange(String(Math.max(1, Math.min(20, Number(e.target.value) || 1))))}
            disabled={disabled}
          />
        </label>

        <button className="primary search-button" type="submit" disabled={disabled}>
          <span aria-hidden="true">⌕</span>
          {t.search || "Search"}
        </button>
      </div>
    </form>
  );
}

// ============================================================================
// HOTEL BOOKING PANEL COMPONENT
// ============================================================================
export function HotelBookingPanel({
  hotel,
  checkIn = "",
  checkOut = "",
  guests = 1,
  rooms = 1,
  selectedRoomType = null,
  roomTypeDetails = null,
  pricePerNight = 0,
  totalPrice = 0,
  nights = 0,
  bookingMode = "instant", // or "request"
  onBooking = () => {},
  onRequestBooking = () => {},
  onCheckInChange = () => {},
  onCheckOutChange = () => {},
  onGuestsChange = () => {},
  onRoomsChange = () => {},
  onSelectRoomType = () => {},
  disabled = false,
  loading = false,
  lang = "fr",
  t = {}
}) {
  const handleInstantBooking = (e) => {
    e.preventDefault();
    onBooking({
      checkIn,
      checkOut,
      guests: parseInt(guests),
      rooms: parseInt(rooms),
      roomType: selectedRoomType,
      totalPrice,
      nights
    });
  };

  const handleRequestBooking = (e) => {
    e.preventDefault();
    onRequestBooking({
      checkIn,
      checkOut,
      guests: parseInt(guests),
      rooms: parseInt(rooms),
      roomType: selectedRoomType,
      totalPrice,
      nights
    });
  };

  if (!checkIn || !checkOut) {
    return (
      <div className="hotel-booking-panel">
        <h3>{t.selectDates || "Select dates to see availability"}</h3>
      </div>
    );
  }

  return (
    <div className="hotel-booking-panel">
      <h3>{t.bookYourStay || "Book Your Stay"}</h3>

      <div className="booking-summary">
        <div className="summary-row">
          <span>{t.checkIn || "Check-in"}:</span>
          <strong>{checkIn}</strong>
        </div>
        <div className="summary-row">
          <span>{t.checkOut || "Check-out"}:</span>
          <strong>{checkOut}</strong>
        </div>
        <div className="summary-row">
          <span>{t.nights || "Nights"}:</span>
          <strong>{nights}</strong>
        </div>
        <div className="summary-row">
          <span>{t.guests || "Guests"}:</span>
          <strong>{guests}</strong>
        </div>
        <div className="summary-row">
          <span>{t.rooms || "Rooms"}:</span>
          <strong>{rooms}</strong>
        </div>
      </div>

      {roomTypeDetails && (
        <div className="room-details">
          <h4>{roomTypeDetails.name}</h4>
          <p>{t.capacity || "Capacity"}: {roomTypeDetails.capacity} {t.guests || "guests"}</p>
          <p>{t.beds || "Beds"}: {roomTypeDetails.beds}</p>
          <div className="price-line">
            <span>{pricePerNight} {t.madCurrency || "DH"} × {nights} {t.nights || "nights"}</span>
            <strong>{totalPrice} {t.madCurrency || "DH"}</strong>
          </div>
        </div>
      )}

      <div className="price-breakdown">
        <div className="breakdown-item">
          <span>{pricePerNight} {t.madCurrency || "DH"} × {nights} {t.nights || "nights"}</span>
          <strong>{totalPrice} {t.madCurrency || "DH"}</strong>
        </div>
        <div className="breakdown-total">
          <span>{t.totalPrice || "Total Price"}:</span>
          <strong className="total">{totalPrice} {t.madCurrency || "DH"}</strong>
        </div>
      </div>

      <div className="booking-actions">
        {bookingMode === "instant" && (
          <button
            className="primary booking-btn"
            onClick={handleInstantBooking}
            disabled={disabled || loading}
          >
            {loading ? (t.processing || "Processing...") : (t.bookNow || "Book Now")}
          </button>
        )}
        {bookingMode === "request" && (
          <button
            className="primary booking-btn"
            onClick={handleRequestBooking}
            disabled={disabled || loading}
          >
            {loading ? (t.processing || "Processing...") : (t.sendRequest || "Send Request")}
          </button>
        )}
        {bookingMode === "both" && (
          <div className="dual-booking-buttons">
            <button
              className="primary booking-btn"
              onClick={handleInstantBooking}
              disabled={disabled || loading}
            >
              {loading ? (t.processing || "Processing...") : (t.bookNow || "Book Now")}
            </button>
            <button
              className="secondary booking-btn"
              onClick={handleRequestBooking}
              disabled={disabled || loading}
            >
              {t.sendRequest || "Send Request"}
            </button>
          </div>
        )}
      </div>

      <p className="booking-info">
        {bookingMode === "instant" ? (t.instantBookingInfo || "Your booking is confirmed immediately.") : (t.requestBookingInfo || "The hotel will review your request.")}
      </p>
    </div>
  );
}

// ============================================================================
// ROOM TYPE SELECTOR COMPONENT
// ============================================================================
export function RoomTypeSelector({
  roomTypes = [],
  selectedRoomType = null,
  checkIn = "",
  checkOut = "",
  guests = 1,
  rooms = 1,
  onSelectRoomType = () => {},
  formatPrice = (price) => `${price} DH`,
  lang = "fr",
  t = {}
}) {
  if (!roomTypes || roomTypes.length === 0) {
    return <p className="no-rooms">{t.noRooms || "No rooms available"}</p>;
  }

  return (
    <div className="room-type-selector">
      <h3>{t.selectRoom || "Select a Room Type"}</h3>
      <div className="room-types-grid">
        {roomTypes.map((roomType) => {
          const name = lang === "ar" && roomType.name_ar ? roomType.name_ar : roomType.name;
          const isSelected = selectedRoomType?.id === roomType.id;
          const isAvailable = roomType.available_quantity > 0;

          return (
            <button
              key={roomType.id}
              className={`room-type-card ${isSelected ? "selected" : ""} ${!isAvailable ? "unavailable" : ""}`}
              onClick={() => isAvailable && onSelectRoomType(roomType)}
              disabled={!isAvailable}
              type="button"
            >
              <div className="room-type-header">
                <h4>{name}</h4>
                {roomType.available_quantity <= 3 && isAvailable && (
                  <span className="availability-warning">{roomType.available_quantity} {t.available || "available"}</span>
                )}
              </div>
              <div className="room-type-details">
                <span>👥 {roomType.capacity} {t.guests || "guests"}</span>
                <span>🛏️ {roomType.beds}</span>
              </div>
              <div className="room-type-amenities">
                {roomType.amenities && roomType.amenities.slice(0, 3).map((amenity, idx) => (
                  <span key={idx} className="amenity-tag">{amenity}</span>
                ))}
              </div>
              <div className="room-type-price">
                <span className="price">{formatPrice(roomType.price_per_night)}</span>
                <span className="unit">{t.nightPrice || "per night"}</span>
              </div>
              {!isAvailable && (
                <span className="unavailable-label">{t.unavailable || "Unavailable"}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// HOTEL DASHBOARD - ROOM MANAGEMENT TAB
// ============================================================================
export function HotelRoomManagementTab({
  hotel,
  roomManagementMode = "room_types", // or "individual_rooms"
  roomTypes = [],
  individualRooms = [],
  onAddRoomType = () => {},
  onEditRoomType = () => {},
  onDeleteRoomType = () => {},
  onAddRoom = () => {},
  onEditRoom = () => {},
  onDeleteRoom = () => {},
  disabled = false,
  lang = "fr",
  t = {}
}) {
  if (roomManagementMode === "room_types") {
    return (
      <div className="room-management-tab">
        <div className="tab-header">
          <h3>{t.roomTypes || "Room Types"}</h3>
          <button
            className="primary"
            onClick={onAddRoomType}
            disabled={disabled}
            type="button"
          >
            + {t.addRoomType || "Add Room Type"}
          </button>
        </div>

        {roomTypes.length === 0 ? (
          <p className="no-data">{t.noRoomTypes || "No room types created yet"}</p>
        ) : (
          <div className="room-types-table">
            <table>
              <thead>
                <tr>
                  <th>{t.name || "Name"}</th>
                  <th>{t.capacity || "Capacity"}</th>
                  <th>{t.quantity || "Quantity"}</th>
                  <th>{t.pricePerNight || "Price/Night"}</th>
                  <th>{t.actions || "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {roomTypes.map((roomType) => (
                  <tr key={roomType.id}>
                    <td>{roomType.name}</td>
                    <td>{roomType.capacity} {t.guests || "guests"}</td>
                    <td>{roomType.total_quantity}</td>
                    <td>{roomType.price_per_night} DH</td>
                    <td className="actions">
                      <button
                        onClick={() => onEditRoomType(roomType)}
                        disabled={disabled}
                        type="button"
                      >
                        {t.edit || "Edit"}
                      </button>
                      <button
                        onClick={() => onDeleteRoomType(roomType.id)}
                        disabled={disabled}
                        type="button"
                      >
                        {t.delete || "Delete"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (roomManagementMode === "individual_rooms") {
    return (
      <div className="room-management-tab">
        <div className="tab-header">
          <h3>{t.individualRooms || "Individual Rooms"}</h3>
          <button
            className="primary"
            onClick={onAddRoom}
            disabled={disabled}
            type="button"
          >
            + {t.addRoom || "Add Room"}
          </button>
        </div>

        {individualRooms.length === 0 ? (
          <p className="no-data">{t.noRooms || "No rooms created yet"}</p>
        ) : (
          <div className="rooms-table">
            <table>
              <thead>
                <tr>
                  <th>{t.roomNumber || "Room Number"}</th>
                  <th>{t.capacity || "Capacity"}</th>
                  <th>{t.pricePerNight || "Price/Night"}</th>
                  <th>{t.status || "Status"}</th>
                  <th>{t.actions || "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {individualRooms.map((room) => (
                  <tr key={room.id}>
                    <td>{room.room_number}</td>
                    <td>{room.capacity} {t.guests || "guests"}</td>
                    <td>{room.price_per_night} DH</td>
                    <td>{room.status}</td>
                    <td className="actions">
                      <button
                        onClick={() => onEditRoom(room)}
                        disabled={disabled}
                        type="button"
                      >
                        {t.edit || "Edit"}
                      </button>
                      <button
                        onClick={() => onDeleteRoom(room.id)}
                        disabled={disabled}
                        type="button"
                      >
                        {t.delete || "Delete"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }
}

// ============================================================================
// HOTEL DASHBOARD - RESERVATIONS TAB
// ============================================================================
export function HotelReservationsTab({
  reservations = [],
  pendingRequests = [],
  onAcceptRequest = () => {},
  onRejectRequest = () => {},
  onCancelBooking = () => {},
  disabled = false,
  lang = "fr",
  t = {}
}) {
  return (
    <div className="reservations-tab">
      <div className="reservations-section">
        <h3>{t.upcomingReservations || "Upcoming Reservations"}</h3>
        {reservations.length === 0 ? (
          <p className="no-data">{t.noReservations || "No upcoming reservations"}</p>
        ) : (
          <div className="reservations-list">
            {reservations.map((reservation) => (
              <div key={reservation.id} className="reservation-card">
                <div className="reservation-header">
                  <div>
                    <h4>{reservation.guest_name}</h4>
                    <p className="reservation-dates">
                      {reservation.check_in} → {reservation.check_out}
                    </p>
                  </div>
                  <span className={`reservation-status ${reservation.status}`}>
                    {reservation.status}
                  </span>
                </div>
                <div className="reservation-details">
                  <span>👥 {reservation.guests} {t.guests || "guests"}</span>
                  <span>🛏️ {reservation.rooms} {t.rooms || "rooms"}</span>
                  <span>💰 {reservation.total_price} DH</span>
                </div>
                <div className="reservation-actions">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => { /* view details */ }}
                  >
                    {t.viewDetails || "View Details"}
                  </button>
                  {reservation.status === "confirmed" && (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onCancelBooking(reservation.id)}
                      className="danger"
                    >
                      {t.cancel || "Cancel"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pending-requests-section">
        <h3>{t.pendingBookingRequests || "Pending Booking Requests"}</h3>
        {pendingRequests.length === 0 ? (
          <p className="no-data">{t.noPendingRequests || "No pending requests"}</p>
        ) : (
          <div className="requests-list">
            {pendingRequests.map((request) => (
              <div key={request.id} className="request-card">
                <div className="request-header">
                  <div>
                    <h4>{request.guest_name}</h4>
                    <p className="request-dates">
                      {request.check_in} → {request.check_out}
                    </p>
                  </div>
                  <span className="request-time">
                    {t.requestedAt || "Requested"}: {request.created_at}
                  </span>
                </div>
                <div className="request-details">
                  <span>👥 {request.guests} {t.guests || "guests"}</span>
                  <span>🛏️ {request.rooms} {t.rooms || "rooms"}</span>
                  <span>💰 {request.total_price} DH</span>
                </div>
                <div className="request-actions">
                  <button
                    className="primary"
                    type="button"
                    disabled={disabled}
                    onClick={() => onAcceptRequest(request.id)}
                  >
                    {t.accept || "Accept"}
                  </button>
                  <button
                    className="secondary"
                    type="button"
                    disabled={disabled}
                    onClick={() => onRejectRequest(request.id)}
                  >
                    {t.reject || "Reject"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

export function calculateNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const diff = end - start;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function calculateTotalPrice(pricePerNight, nights) {
  if (!pricePerNight || nights <= 0) return 0;
  return Math.round(pricePerNight * nights);
}

export function formatHotelPrice(price) {
  if (!price) return "0 DH";
  return `${price.toLocaleString("fr-FR")} DH`;
}

export function isValidDateRange(checkIn, checkOut) {
  if (!checkIn || !checkOut) return false;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  return end > start;
}
