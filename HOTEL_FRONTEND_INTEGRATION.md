# LocaHome Hotel System — Frontend Integration Guide

## Overview

The hotel system frontend components are ready to integrate into the existing LocaHome application. These files provide:

1. **HotelComponents.jsx** — All React components for hotel functionality
2. **hotelTranslations.js** — Translation strings (fr, en, ar) for hotel-specific UI
3. **App.css** — Enhanced with hotel-specific styling
4. **HOTEL_FRONTEND_IMPLEMENTATION_PLAN.md** — Detailed implementation roadmap

## Files Created

### 1. `/src/HotelComponents.jsx` (23 KB)

Contains the following React components:

#### Search & Discovery
- **`HotelListingCard`** — Display hotel in grid with images, rating, price
- **`HotelSearchBar`** — Search form for destination, check-in/out, guests, rooms

#### Booking
- **`HotelBookingPanel`** — Sticky panel showing booking summary, price breakdown, action buttons
- **`RoomTypeSelector`** — Grid of room types with capacity, amenities, pricing

#### Dashboard (Hotel Owner)
- **`HotelRoomManagementTab`** — Manage room types or individual rooms in table view
- **`HotelReservationsTab`** — View upcoming reservations and pending booking requests

#### Utilities
- `calculateNights(checkIn, checkOut)` — Calculate nights between dates
- `calculateTotalPrice(pricePerNight, nights)` — Calculate total reservation cost
- `formatHotelPrice(price)` — Format price with MAD currency
- `isValidDateRange(checkIn, checkOut)` — Validate date range

All components:
- Accept translation object via `t` prop
- Support `lang` prop for localization (fr, en, ar)
- Use existing LocaHome design tokens (colors, typography)
- Are responsive and mobile-friendly
- Support light/dark mode via `.dark-mode` class
- Support RTL via `[dir="rtl"]` selector

### 2. `/src/hotelTranslations.js` (10.4 KB)

Translation object with keys for:
- Navigation and categories
- Hotel search fields
- Hotel detail pages
- Booking flows
- Hotel owner dashboard
- Home pathways
- Home pathway cards

**Usage:**
```javascript
import { hotelTranslations } from "./hotelTranslations.js";

// Merge with existing translations:
const translations = {
  fr: { ...existing.fr, ...hotelTranslations.fr },
  en: { ...existing.en, ...hotelTranslations.en },
  ar: { ...existing.ar, ...hotelTranslations.ar }
};
```

### 3. `/src/App.css` (enhanced with hotel styles)

New CSS sections added:
- `.hotel-search-bar` — Hotel search form styling
- `.hotel-card` — Hotel listing card with hover effects
- `.hotel-booking-panel` — Booking panel with sticky positioning
- `.room-type-selector` and `.room-type-card` — Room selection grid
- `.room-management-tab` and `.reservations-tab` — Dashboard tabs
- Dark mode support for all hotel components
- RTL support for Arabic
- Responsive breakpoints for mobile/tablet/desktop

## Integration Steps

### Step 1: Update Translations in App.jsx

Merge hotel translations into the existing `translations` object in App.jsx:

```javascript
import { hotelTranslations } from "./hotelTranslations.js";

const translations = {
  fr: {
    // ... existing translations ...
    ...hotelTranslations.fr
  },
  en: {
    // ... existing translations ...
    ...hotelTranslations.en
  },
  ar: {
    // ... existing translations ...
    ...hotelTranslations.ar
  }
};
```

### Step 2: Import Hotel Components

In App.jsx, add import at the top:

```javascript
import {
  HotelListingCard,
  HotelSearchBar,
  HotelBookingPanel,
  RoomTypeSelector,
  HotelRoomManagementTab,
  HotelReservationsTab,
  calculateNights,
  calculateTotalPrice,
  formatHotelPrice,
  isValidDateRange
} from "./HotelComponents.jsx";
```

### Step 3: Add Hotel State to App Component

In the App function, add state for hotel search and booking:

```javascript
// Hotel Search & Browse
const [hotelDestination, setHotelDestination] = useState("");
const [hotelCheckIn, setHotelCheckIn] = useState("");
const [hotelCheckOut, setHotelCheckOut] = useState("");
const [hotelGuests, setHotelGuests] = useState("1");
const [hotelRooms, setHotelRooms] = useState("1");
const [hotelFilter, setHotelFilter] = useState("All");
const [hotels, setHotels] = useState([]);
const [hotelLoading, setHotelLoading] = useState(false);
const [hotelError, setHotelError] = useState("");

// Hotel Detail & Booking
const [selectedHotel, setSelectedHotel] = useState(null);
const [selectedRoomType, setSelectedRoomType] = useState(null);
const [roomTypes, setRoomTypes] = useState([]);

// Hotel Owner Dashboard
const [hotelOwnerHotels, setHotelOwnerHotels] = useState([]);
const [hotelOwnerCurrentHotel, setHotelOwnerCurrentHotel] = useState(null);
const [hotelOwnerTab, setHotelOwnerTab] = useState("management"); // management, rooms, pricing, availability, reservations, analytics, settings
```

### Step 4: Add Hotel Sections to Render

In the main return statement, add hotel sections:

#### A. Add to Hero Search (optional dual search)

```jsx
<label htmlFor="hero-purpose">
  <span>{t.listingPurpose}</span>
  <select id="hero-purpose" value={heroPurpose} onChange={...}>
    <option value="All">{t.allOptions}</option>
    <option value="rent">{t.rent}</option>
    <option value="hotel">{t.hotels}</option>  {/* NEW */}
  </select>
</label>
```

#### B. Add Hotel Pathway Card (after Rent pathway)

```jsx
<article className="home-pathway-card hotel-pathway-card">
  <span className="home-pathway-icon" aria-hidden="true">🏨</span>
  <h3>{t.hotelPathwayTitle}</h3>
  <p>{t.hotelPathwayDesc}</p>
  <button
    type="button"
    className="home-pathway-action"
    onClick={() => navigateToHome("#hotels")}
  >
    {t.hotelPathwayAction}<span aria-hidden="true">→</span>
  </button>
</article>
```

#### C. Add Hotel Search & Browse Section

```jsx
{/* Hotel Browse Section */}
<section className="hotels-section" id="hotels">
  <div className="section-heading">
    <div>
      <p className="eyebrow">{t.discover}</p>
      <h2>{t.hotels}</h2>
      <p>{t.propertyDesc}</p>
    </div>
    <button className="primary" onClick={() => {
      if (requireLogin()) openHotelForm();
    }}>
      + {t.listHotel || "List Hotel"}
    </button>
  </div>

  <HotelSearchBar
    destination={hotelDestination}
    checkIn={hotelCheckIn}
    checkOut={hotelCheckOut}
    guests={hotelGuests}
    rooms={hotelRooms}
    onDestinationChange={setHotelDestination}
    onCheckInChange={setHotelCheckIn}
    onCheckOutChange={setHotelCheckOut}
    onGuestsChange={setHotelGuests}
    onRoomsChange={setHotelRooms}
    onSearch={() => searchHotels()}
    disabled={hotelLoading}
    lang={lang}
    t={t}
  />

  {hotelLoading ? (
    <p className="hotel-loading" role="status">{t.loading}</p>
  ) : hotelError ? (
    <div className="error-message">
      <p>{t.hotelLoadError || "Error loading hotels"}: {hotelError}</p>
      <button onClick={() => searchHotels()}>{t.retry || "Retry"}</button>
    </div>
  ) : hotels.length > 0 ? (
    <div className="property-grid hotels-grid">
      {hotels.map((hotel) => (
        <HotelListingCard
          key={hotel.id}
          hotel={hotel}
          favorite={favorites.includes(hotel.id)}
          onSelect={(h) => {
            setSelectedHotel(h);
            navigateToHotelDetail(h.id);
          }}
          onToggleFavorite={() => toggleFavorite(hotel.id)}
          formatPrice={formatHotelPrice}
          lang={lang}
          t={t}
        />
      ))}
    </div>
  ) : (
    <div className="no-hotels">
      <p>{t.noHotels || "No hotels found"}</p>
    </div>
  )}
</section>
```

#### D. Add Hotel Detail & Booking Section (dynamic route)

```jsx
{hotelDetailId !== null && selectedHotel ? (
  <section className="hotel-detail-page">
    <button onClick={() => navigateToHome("#hotels")}>
      ← {t.backToListings}
    </button>

    <div className="hotel-detail-layout">
      <div className="hotel-detail-main">
        <HotelGallery hotel={selectedHotel} />
        <HotelInfo hotel={selectedHotel} t={t} lang={lang} />
        
        <RoomTypeSelector
          roomTypes={roomTypes}
          selectedRoomType={selectedRoomType}
          checkIn={hotelCheckIn}
          checkOut={hotelCheckOut}
          guests={parseInt(hotelGuests)}
          rooms={parseInt(hotelRooms)}
          onSelectRoomType={setSelectedRoomType}
          formatPrice={formatHotelPrice}
          lang={lang}
          t={t}
        />

        <HotelReviews hotel={selectedHotel} t={t} lang={lang} />
      </div>

      <div className="hotel-detail-sidebar">
        <HotelBookingPanel
          hotel={selectedHotel}
          checkIn={hotelCheckIn}
          checkOut={hotelCheckOut}
          guests={hotelGuests}
          rooms={hotelRooms}
          selectedRoomType={selectedRoomType}
          roomTypeDetails={selectedRoomType}
          pricePerNight={selectedRoomType?.price_per_night || 0}
          nights={calculateNights(hotelCheckIn, hotelCheckOut)}
          totalPrice={calculateTotalPrice(
            selectedRoomType?.price_per_night || 0,
            calculateNights(hotelCheckIn, hotelCheckOut)
          )}
          bookingMode={selectedHotel.booking_mode || "instant"}
          onBooking={(bookingData) => handleHotelBooking(bookingData)}
          onRequestBooking={(requestData) => handleHotelRequest(requestData)}
          onCheckInChange={setHotelCheckIn}
          onCheckOutChange={setHotelCheckOut}
          onGuestsChange={setHotelGuests}
          onRoomsChange={setHotelRooms}
          onSelectRoomType={setSelectedRoomType}
          disabled={hotelLoading}
          loading={hotelLoading}
          lang={lang}
          t={t}
        />
      </div>
    </div>
  </section>
) : (
  /* existing property detail or nothing */
)}
```

### Step 5: Add Hotel Owner Dashboard Tab

In the dashboard section, add new tabs:

```jsx
{user && userRole === "hotel_owner" && (
  <>
    <a href="#hotel-dashboard" className="dashboard-nav-link">
      <span aria-hidden="true">🏨</span>{t.hotelDashboard}
    </a>
    <a href="#hotel-rooms" className="dashboard-nav-link">
      <span aria-hidden="true">🛏️</span>{t.roomManagement}
    </a>
    <a href="#hotel-reservations" className="dashboard-nav-link">
      <span aria-hidden="true">📋</span>{t.reservations}
    </a>
  </>
)}

{/* Hotel Dashboard Content */}
{hotelOwnerTab === "management" && (
  <HotelManagementTab
    hotel={hotelOwnerCurrentHotel}
    onEdit={openHotelEditor}
    t={t}
    lang={lang}
  />
)}

{hotelOwnerTab === "rooms" && (
  <HotelRoomManagementTab
    hotel={hotelOwnerCurrentHotel}
    roomManagementMode={hotelOwnerCurrentHotel?.room_management_mode}
    roomTypes={roomTypes}
    individualRooms={rooms}
    onAddRoomType={openRoomTypeForm}
    onEditRoomType={editRoomType}
    onDeleteRoomType={deleteRoomType}
    onAddRoom={openRoomForm}
    onEditRoom={editRoom}
    onDeleteRoom={deleteRoom}
    t={t}
    lang={lang}
  />
)}

{hotelOwnerTab === "reservations" && (
  <HotelReservationsTab
    reservations={reservations}
    pendingRequests={pendingRequests}
    onAcceptRequest={acceptBookingRequest}
    onRejectRequest={rejectBookingRequest}
    onCancelBooking={cancelBooking}
    t={t}
    lang={lang}
  />
)}
```

### Step 6: Implement Handler Functions

Add these functions to your App component:

```javascript
// Hotel Search
async function searchHotels() {
  if (!hotelDestination && !hotelCheckIn) {
    setHotelError(t.pleaseEnterDetails || "Please enter search details");
    return;
  }

  setHotelLoading(true);
  setHotelError("");
  
  try {
    // TODO: When database migrations are approved, query supabase:
    // const { data, error } = await supabase
    //   .from("hotels")
    //   .select("*")
    //   .ilike("city", `%${hotelDestination}%`);
    
    // For now, mock data or placeholder
    setHotels([]);
  } catch (err) {
    setHotelError(err.message);
  } finally {
    setHotelLoading(false);
  }
}

// Hotel Booking
function handleHotelBooking(bookingData) {
  if (!user) {
    requireLogin();
    return;
  }

  if (!isValidDateRange(bookingData.checkIn, bookingData.checkOut)) {
    setHotelError(t.invalidDates || "Invalid date range");
    return;
  }

  // TODO: When migrations are approved, call RPC:
  // const { data, error } = await supabase.rpc("book_hotel_room", {
  //   p_hotel_id: selectedHotel.id,
  //   p_guest_id: userId,
  //   p_room_type_id: selectedRoomType.id,
  //   p_check_in: bookingData.checkIn,
  //   p_check_out: bookingData.checkOut,
  //   ...
  // });

  console.log("Hotel booking (not yet connected to database):", bookingData);
}

function handleHotelRequest(requestData) {
  if (!user) {
    requireLogin();
    return;
  }

  // TODO: Call create_hotel_booking_request RPC

  console.log("Hotel request (not yet connected to database):", requestData);
}
```

## Important Notes

### Database Connections: PENDING

All database operations are COMMENTED OUT in this guide because:

1. **Hotel database migrations are not yet applied** — They failed technical audit with 8 critical issues
2. **Migrations require your explicit approval** — After corrections are made and reviewed
3. **Backend RPC functions must be tested** — Before frontend calls them

When migrations are approved and applied, replace the TODO comments with actual Supabase queries.

### Component Features

✅ **Fully styled** — All CSS included in App.css
✅ **Responsive** — Mobile, tablet, desktop layouts
✅ **Multilingual** — French, English, Arabic with RTL support
✅ **Dark mode** — Automatically uses existing `.dark-mode` class
✅ **Accessible** — Semantic HTML, ARIA labels where needed
✅ **Reusable** — Can be dropped into any React component
✅ **No dependencies** — Uses only React, no external UI libraries

### Next Steps

1. **Merge translations** into App.jsx translations object
2. **Import components** into App.jsx
3. **Add state variables** for hotel search, detail, and booking
4. **Render components** in appropriate sections
5. **Implement handler functions** (without database calls for now)
6. **Test UI/UX** — Form submission, navigation, responsive design
7. **Run npm run build** — Verify no errors
8. **Wait for database approval** — Then connect backend RPC functions

## Testing Checklist

Before connecting to the database:

- [ ] Hotel search form appears and accepts input
- [ ] Hotel listing cards display correctly
- [ ] Hotel detail page loads and shows booking panel
- [ ] Room type selector works (can click and select)
- [ ] Price calculation updates as dates/rooms change
- [ ] Hotel owner dashboard tabs render
- [ ] Forms handle validation errors gracefully
- [ ] Mobile layout is responsive (<768px)
- [ ] Dark mode works (toggle with existing button)
- [ ] Arabic/RTL layout is correct
- [ ] All translations display (no missing keys)
- [ ] No console errors or warnings

## Support

For component-specific questions:
- Review HotelComponents.jsx prop definitions
- Check hotelTranslations.js for available keys
- Inspect App.css for styling classes

For integration issues:
- Verify import statements are correct
- Ensure translations are merged before rendering
- Check that state variables are initialized
- Confirm component props match expected types
