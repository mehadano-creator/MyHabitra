# LocaHome Hotel System — Frontend Implementation Plan

**Status:** Ready for implementation
**Database:** Migrations not yet applied (pending approval)
**Scope:** Frontend UI/UX only — no database changes

---

## Existing Frontend Architecture

### Current Structure
- **Framework:** React 19 + Vite (SPA)
- **Styling:** App.css (single stylesheet)
- **Routing:** Hash-based (#home, #properties, #dashboard, #ai)
- **State Management:** React hooks + Supabase client
- **Translations:** Inline translations object (fr, en, ar)
- **Theme:** Light/Dark mode + RTL support (Arabic)

### Current Pages/Sections
1. **Landing Page** (#home)
   - Hero section with property search form
   - Featured properties grid
   - Home pathways (Rent, Publish, Services)
   - Categories browser

2. **Properties Browse** (#properties)
   - Search bar + advanced filters
   - Property grid with cards
   - Favorites toggle
   - Category filters

3. **Property Detail** (dynamic route)
   - Property images, description, features
   - Availability calendar
   - Booking date picker
   - Contact property owner
   - Similar properties

4. **Dashboard** (#dashboard)
   - Tabs: Stays, Requests, Messages
   - Manage listings (#properties-dashboard)
   - Manage favorites (#favorites-dashboard)
   - Trust center
   - Profile editor

5. **AI Assistant** (#ai)
   - Rule-based assistant interface

### Current Components
- Navbar (desktop + mobile menu)
- PropertyCard (listing card in grid)
- PropertyDetailPage (full property view)
- AvailabilityCalendar (view-only)
- BookingDatePicker (select check-in/out)
- Forms (property creation, profile)
- Trust center

---

## Hotel System Requirements

### 1. Hotels as Main Category
- Add "Hotels" as top-level category alongside "Rentals"
- Two distinct marketplace experiences:
  - **Rentals:** Existing rental properties
  - **Hotels:** New hotel + room booking system
- Keep them technically separate (different database tables, different flows)

### 2. Hotel Search & Discovery
- **Search Page:** Destination, check-in, check-out, guests, rooms
- **Filters:** Hotel category, price range, amenities, rating
- **Hotel Listing Cards:** Image, name, rating, price range, review count
- **Hotel Categories:** Hotels, Riads, Guesthouses, Resorts, Boutique hotels, Serviced apartments

### 3. Hotel Detail Page
- Hotel profile, photos, description, amenities
- **Room Selection:**
  - **If Hotel uses Room Types Mode:**
    - Display room types (Standard, Deluxe, Suite, Family, Custom)
    - Quantity available, price per night, capacity, beds, amenities
  - **If Hotel uses Individual Rooms Mode:**
    - Display individual rooms by number/identifier
    - Availability calendar
    - Room-specific amenities and features
- Availability calendar (check-in, check-out)
- Booking button (Instant Book or Request to Book, depending on hotel config)
- Reviews and ratings
- Contact hotel

### 4. Booking Experience
- **Instant Booking Path:**
  - Guest selects dates and rooms
  - Sees total price breakdown
  - Confirms booking immediately
  - Receives booking confirmation

- **Request to Book Path:**
  - Guest submits booking request
  - Hotel reviews request
  - Hotel accepts/rejects
  - Guest notified of status

### 5. Hotel Owner Dashboard
- **Hotel Management Tab:**
  - Hotel list (if owner has multiple hotels)
  - Hotel profile editing
  - Hotel verification status
  
- **Room Management Tab:**
  - Choose room management mode (locked after first booking)
  - Room types: Create/edit types, set prices, quantities
  - Individual rooms: Create/edit rooms, set prices, availability
  
- **Pricing Tab:**
  - Manage base prices
  - Seasonal pricing (future phase)
  - Length-of-stay discounts (future phase)
  
- **Availability Tab:**
  - Calendar view of blocked dates
  - Block dates for maintenance
  
- **Reservations Tab:**
  - Upcoming bookings
  - Pending requests (Request to Book)
  - Accept/reject requests
  - Check-in/check-out management
  - Guest information
  - Cancellation handling
  
- **Revenue & Analytics Tab:**
  - Revenue summary
  - Booking trends
  - Occupancy rate
  
- **Settings Tab:**
  - Booking mode (Instant/Request to Book)
  - Cancellation policies
  - House rules
  - Contact information

### 6. Customer Dashboard Updates
- **My Bookings Tab:**
  - Rental bookings (existing)
  - Hotel bookings (new)
  - Unified view or separate tabs?
  
- **Pending Requests Tab:**
  - Rental requests (existing)
  - Hotel booking requests (new)

---

## Frontend Implementation Checklist

### Phase 1: Hotel Search & Discovery
- [ ] Add "Hotels" section to hero search (alongside "Rentals" purpose)
- [ ] Add "Hotels & Accommodation" to home pathways
- [ ] Create HotelSearchPage component (#hotels)
- [ ] Create HotelListingCard component
- [ ] Add hotel filters (category, price, amenities, rating)
- [ ] Create HotelDetailPage component
- [ ] Add translations for hotel-specific terms
- [ ] Add hotel categories to dropdown
- [ ] Create hotel card grid display

### Phase 2: Hotel Booking Interface
- [ ] Create HotelBookingPanel component
- [ ] Add Instant Booking UI
- [ ] Add Request to Book UI
- [ ] Create booking confirmation screen
- [ ] Add booking date picker for hotels (check-in/out)
- [ ] Create guest count selector
- [ ] Create room count selector
- [ ] Display price breakdown

### Phase 3: Hotel Owner Dashboard
- [ ] Add "Hotel Owner" dashboard tab
- [ ] Create HotelManagementTab component
- [ ] Create RoomManagementTab component
- [ ] Create PricingTab component
- [ ] Create AvailabilityTab component
- [ ] Create ReservationsTab component
- [ ] Create RevenueAnalyticsTab component
- [ ] Create HotelSettingsTab component

### Phase 4: Integration & Polish
- [ ] Update navbar with hotel section link
- [ ] Update dashboard navigation
- [ ] Add hotel icons/emojis
- [ ] Responsive mobile design
- [ ] Dark mode support
- [ ] RTL/Arabic support
- [ ] Error handling and loading states
- [ ] Form validation

### Phase 5: Testing & Build
- [ ] Test all pages on desktop and mobile
- [ ] Test light/dark mode
- [ ] Test RTL (Arabic)
- [ ] Test responsive layouts
- [ ] Run npm run build
- [ ] Fix any build errors

---

## Component Architecture

```
App.jsx (main controller)
├── Navbar (existing)
├── [Section: Landing]
│   ├── Hero (update with hotel option)
│   ├── Featured (keep for rentals)
│   └── HomePathways (add hotel pathway)
├── [Section: Hotels] (NEW)
│   ├── HotelSearchPage
│   │   ├── HotelSearchBar
│   │   ├── HotelFilters
│   │   └── HotelListingCard (grid)
│   └── HotelDetailPage (dynamic route)
│       ├── HotelGallery
│       ├── HotelInfo
│       ├── RoomSelection (Room Types or Individual)
│       ├── HotelBookingPanel
│       └── HotelReviews
├── [Section: Properties] (existing)
├── [Section: Dashboard]
│   └── Tabs (existing + new hotel tabs)
│       ├── [Existing] Stays
│       ├── [Existing] Requests
│       ├── [Existing] Messages
│       ├── [Existing] Listings
│       ├── [NEW] Hotel Management
│       ├── [NEW] Room Management
│       ├── [NEW] Reservations
│       └── [NEW] Analytics
└── Footer (existing)
```

---

## Translations Required

French (fr):
- hotelCategory: "Hôtels et hébergement"
- hotelSearchTitle: "Trouvez votre séjour"
- hotelSearchDestination: "Destination"
- hotelSearchCheckIn: "Arrivée"
- hotelSearchCheckOut: "Départ"
- hotelSearchGuests: "Nombre d'hôtes"
- hotelSearchRooms: "Nombre de chambres"
- hotelCategories: "Catégories d'hôtels"
- hotel: "Hôtel"
- riad: "Riad"
- guesthouse: "Maison d'hôtes"
- resort: "Resort"
- boutique: "Hôtel Boutique"
- serviced: "Résidence de services"
- instantBooking: "Réservation instantanée"
- requestToBook: "Demande de réservation"
- roomTypes: "Types de chambres"
- individualRooms: "Chambres individuelles"
- nightPrice: "par nuit"
- totalPrice: "Prix total"
- priceBreakdown: "Détail du prix"
- hotelDashboard: "Gestion de l'hôtel"
- roomManagement: "Gestion des chambres"
- pricing: "Tarification"
- reservations: "Réservations"
- hotelAnalytics: "Analyses"
- hotelSettings: "Paramètres"
- And more...

English (en):
- Similar hotel-specific strings

Arabic (ar):
- Similar hotel-specific strings

---

## Database Connection Strategy

**IMPORTANT:** Do not attempt database operations until migrations are approved and applied.

### Frontend-Only Implementation (Phase 1-4)
- Create UI/UX components
- Build form structures
- Handle state management
- **NO Supabase queries**
- **NO database operations**
- Placeholder data or mock data only

### After Migration Approval (Phase 5)
- Connect HotelSearchPage to `hotels` table
- Connect HotelDetailPage to `hotel_room_types` / `hotel_rooms`
- Connect HotelBookingPanel to booking RPC functions
- Connect HotelOwnerDashboard to hotel management RPCs
- Connect ReservationsTab to bookings table

---

## Design Consistency

- **Colors:** Keep existing violet, cool green, white palette
- **Icons:** Use existing emoji/Unicode icon style
- **Typography:** Match existing H1/H2/H3 and body text styles
- **Layout:** Grid-based, mobile-first responsive
- **Components:** Reuse existing button, input, card styles where possible
- **Spacing:** Follow existing App.css spacing patterns
- **Dark Mode:** Apply existing dark mode class (.dark-mode)

---

## Responsive Breakpoints (from existing CSS)
- Mobile: 320px - 767px
- Tablet: 768px - 1024px
- Desktop: 1025px+

---

## Success Criteria

- [ ] All hotel components render without errors
- [ ] Hotel search and discovery pages are functional
- [ ] Hotel owner dashboard structure is complete
- [ ] Responsive design works on mobile and desktop
- [ ] Light/dark modes work correctly
- [ ] Arabic RTL layout works
- [ ] All new strings are translated (fr, en, ar)
- [ ] npm run build passes with no errors
- [ ] No existing rental functionality is broken
- [ ] All pages match LocaHome visual identity

---

## Notes

- **Backend Blocking Issue:** Hotel database migrations contain 8 critical issues. Front-end implementation can proceed independently, but database connection phase is blocked until migrations are fixed and approved.
- **Payments:** Not included in this phase. All prices are displayed in MAD only.
- **Multi-Language:** All UI text must support fr, en, ar with RTL support.
- **Date Handling:** Use ISO date format for all date values.
- **Price Currency:** Always display prices in MAD (DH).
