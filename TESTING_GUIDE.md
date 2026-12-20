# LocaHome Testing Guide

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Run development server
npm run dev

# 3. Run build (verify no errors)
npm run build

# 4. Check code quality
npm run lint
```

---

## Unit Testing Scenarios

### 1. Authentication & Authorization

#### Signup Flow
- [ ] Navigate to signup page
- [ ] Enter email, password, confirm password
- [ ] Click signup button
- [ ] Should create new user in Supabase auth
- [ ] Should redirect to login after successful signup
- [ ] Should show error for invalid email format
- [ ] Should show error for password too short
- [ ] Should show error if passwords don't match
- [ ] Should show error for existing email

#### Login Flow
- [ ] Navigate to login page
- [ ] Enter email and password
- [ ] Click login button
- [ ] Should authenticate with Supabase
- [ ] Should redirect to home/dashboard after login
- [ ] Should show error for incorrect credentials
- [ ] Should persist session on page refresh
- [ ] Should redirect to login if session expires

#### Logout Flow
- [ ] While logged in, click logout/profile menu
- [ ] Click logout button
- [ ] Should clear session
- [ ] Should redirect to login page
- [ ] Should require login to access protected pages

#### User Roles
- [ ] New user should have `tenant` role
- [ ] User can list property (`owner` role) after creating property
- [ ] Only `super_admin` can access admin dashboard
- [ ] Admin dashboard should be hidden for non-admin users

---

### 2. Property Listing Operations

#### Create Property
- [ ] Navigate to "Create Property" / "List Property"
- [ ] Fill in property details:
  - [x] Title (required)
  - [x] Description (optional)
  - [x] Property type (dropdown - only "Rent" available)
  - [x] City/Country
  - [x] Latitude/Longitude (optional)
  - [x] Area (square meters)
  - [x] Bedrooms
  - [x] Bathrooms
  - [x] Primary image URL
  - [x] Additional images (array)
  - [x] Price
  - [x] Currency (MAD or EUR only)
  - [x] Rental period (daily, weekly, monthly, yearly)
  - [x] Availability dates
- [ ] Should NOT allow "Buy" or "Sale" options
- [ ] Submit form
- [ ] Property should appear in search results
- [ ] Owner should be set to current user

#### View Properties
- [ ] Search by title/description
- [ ] Filter by country (Morocco/France only)
- [ ] Filter by city
- [ ] Filter by property type
- [ ] Filter by price range
- [ ] Properties should show:
  - [x] Primary image
  - [x] Title
  - [x] Location (city, country)
  - [x] Price and rental period
  - [x] Bedrooms, bathrooms, area
  - [x] Owner avatar and name
  - [x] Verification badge (if verified)
  - [x] Favorite button
- [ ] Click property card to view details
- [ ] Detailed view should show:
  - [x] Full description
  - [x] Image gallery
  - [x] Exact location on map
  - [x] Amenities
  - [x] Owner information
  - [x] Contact/Message button

#### Edit Property
- [ ] While logged in as owner, click edit on own property
- [ ] Modify property details
- [ ] Save changes
- [ ] Changes should be reflected in search and detail views
- [ ] Should NOT allow editing other users' properties
- [ ] Admin should be able to modify properties (verify this)

#### Delete Property
- [ ] While logged in as owner, click delete on own property
- [ ] Confirm deletion
- [ ] Property should no longer appear in search
- [ ] Should NOT allow deleting other users' properties
- [ ] Admin should be able to delete properties (verify this)

#### Image Management
- [ ] Add single primary image URL
- [ ] Add multiple images (array)
- [ ] Primary image displays in list view
- [ ] All images display in image gallery
- [ ] Remove image from gallery
- [ ] Update image URLs

---

### 3. Search & Filtering

#### Basic Search
- [ ] Search by property title
- [ ] Search by description keywords
- [ ] Search by city name
- [ ] Search results should update in real-time
- [ ] No results should show appropriate message

#### Advanced Filters
- [ ] Filter by country (Morocco/France only)
  - Should NOT show "Buy" or "Sale" options
- [ ] Filter by property type (Apartment, House, Villa, Studio, etc.)
  - Should NOT show "Buy" or "Sale" options
- [ ] Filter by price range (min-max)
- [ ] Filter by number of bedrooms
- [ ] Filter by number of bathrooms
- [ ] Combine multiple filters
- [ ] Clear filters button

#### Sorting
- [ ] Sort by newest first
- [ ] Sort by oldest first
- [ ] Sort by price (low to high)
- [ ] Sort by price (high to low)
- [ ] Sort by most relevant (search relevance)

---

### 4. Favorites / Saved Properties

#### Add to Favorites
- [ ] While viewing a property, click favorite/heart icon
- [ ] Property should appear in saved properties list
- [ ] Favorite button should show as active
- [ ] Can add multiple properties

#### View Favorites
- [ ] Navigate to "Saved Properties" / "My Favorites"
- [ ] Should display all favorited properties
- [ ] Should show count of saved properties
- [ ] Click property to view details

#### Remove from Favorites
- [ ] While viewing favorite property, click favorite icon again
- [ ] Property should be removed from saved list
- [ ] Favorite button should show as inactive
- [ ] Property should still be searchable

---

### 5. Booking & Reservation

#### Create Booking
- [ ] View property details
- [ ] Click "Book Now" or "Reserve" button
- [ ] Select check-in date (should allow available dates only)
- [ ] Select check-out date (must be after check-in)
- [ ] Review total price calculation
  - Price should be: `price × number_of_days × (1/rental_period_days)`
- [ ] Add optional messages/special requests
- [ ] Review booking details
- [ ] Confirm booking
- [ ] Should create booking in database

#### View Bookings
- [ ] Navigate to "My Bookings" (as tenant)
- [ ] Show all bookings (upcoming and past)
- [ ] Show booking status (pending, confirmed, cancelled, completed)
- [ ] Show booking details:
  - Property name and image
  - Check-in and check-out dates
  - Total price paid
  - Owner contact information

#### Cancel Booking
- [ ] View upcoming booking
- [ ] Click "Cancel Booking" button
- [ ] Confirm cancellation
- [ ] Booking should be marked as cancelled
- [ ] Should NOT be refundable (verify payment terms)

#### Manage Bookings (as Owner)
- [ ] Navigate to "My Bookings" (as owner)
- [ ] Show all bookings for owned properties
- [ ] Accept/confirm booking
- [ ] Reject booking with reason
- [ ] Mark as completed
- [ ] Leave review/rating (if available)

#### Availability
- [ ] Property shows available dates in calendar
- [ ] Can only book available dates
- [ ] Check-in/out times respected (if set)
- [ ] Cannot double-book same date range

---

### 6. User Profile

#### View Profile
- [ ] Navigate to user profile
- [ ] Should show:
  - [x] User avatar
  - [x] User name
  - [x] Email
  - [x] Phone (if provided)
  - [x] Bio/Description
  - [x] Verification status
  - [x] Joined date
  - [x] Number of properties listed (if owner)
  - [x] Number of bookings (if tenant)
  - [x] Rating/Reviews (if available)

#### Edit Profile
- [ ] Navigate to "Edit Profile"
- [ ] Update avatar/profile picture
- [ ] Update name
- [ ] Update email (requires verification)
- [ ] Update phone
- [ ] Update bio
- [ ] Update preferences (language, theme)
- [ ] Save changes
- [ ] Changes should be reflected immediately

#### Preferences
- [ ] Switch language (French/English/Arabic)
  - [ ] FR: All UI should be in French
  - [ ] EN: All UI should be in English
  - [ ] AR: All UI should be in Arabic with RTL layout
- [ ] Toggle dark/light theme
- [ ] Save notification preferences (if available)

---

### 7. Messaging & Conversations

#### Send Message
- [ ] While viewing property, click "Message Owner"
- [ ] Or navigate to Conversations
- [ ] Select recipient
- [ ] Type message
- [ ] Send message
- [ ] Message should appear in conversation

#### View Conversations
- [ ] Navigate to "Messages" / "Conversations"
- [ ] List all conversations
- [ ] Show last message preview
- [ ] Show timestamp
- [ ] Show unread count (if implemented)
- [ ] Click conversation to view full thread

#### Real-time Updates
- [ ] While viewing conversation
- [ ] Other user sends message in real-time
- [ ] New message should appear immediately
- [ ] Should trigger notification (if enabled)

---

### 8. Admin Dashboard

#### Access Control
- [ ] Regular user should NOT see admin menu
- [ ] Regular user should NOT be able to access `/admin` route
- [ ] Only `super_admin` user can access admin dashboard
- [ ] Should redirect to home if unauthorized

#### Admin Features
- [ ] View all users
- [ ] View user details
- [ ] Suspend/ban users
- [ ] View all properties
- [ ] Approve/verify properties
- [ ] Remove/hide inappropriate properties
- [ ] View all bookings
- [ ] Manage booking disputes
- [ ] View system statistics

#### Moderation
- [ ] Mark property as published/hidden/removed
- [ ] Verify property (is_verified = true)
- [ ] Add verification notes
- [ ] Suspend user (block from posting/booking)
- [ ] View suspension history
- [ ] Reinstate suspended user

---

### 9. Responsive Design Testing

#### Mobile (375px - 480px)
- [ ] All text readable without horizontal scroll
- [ ] Touch targets at least 44px × 44px
- [ ] Property images scale properly
- [ ] Search filters accessible (dropdown or sidebar)
- [ ] Booking calendar usable on small screen
- [ ] Forms stack vertically
- [ ] Navigation menu accessible (hamburger menu)
- [ ] Property gallery scrolls horizontally
- [ ] Price and details clearly visible

#### Tablet (768px - 1024px)
- [ ] Two-column layout (if applicable)
- [ ] Proper spacing between elements
- [ ] Image gallery displays correctly
- [ ] Forms are readable
- [ ] Booking calendar functional
- [ ] Admin dashboard accessible

#### Desktop (1200px+)
- [ ] Multi-column layouts work correctly
- [ ] Hover effects functional
- [ ] Property cards properly spaced
- [ ] Sidebar filters visible
- [ ] Admin dashboard fully functional
- [ ] No horizontal scroll

#### Orientation Testing
- [ ] Landscape mode on mobile (responsive)
- [ ] Portrait mode on tablet (responsive)
- [ ] Rotation transitions smooth

---

### 10. Internationalization (i18n)

#### French (FR)
- [ ] All UI text in French
- [ ] Date format: DD/MM/YYYY
- [ ] Price format: 1.000,00 €
- [ ] Right-to-left support (if Arabic selected)
- [ ] Number separators correct

#### English (EN)
- [ ] All UI text in English
- [ ] Date format: MM/DD/YYYY
- [ ] Price format: €1,000.00
- [ ] Left-to-right layout
- [ ] Number separators correct

#### Arabic (AR)
- [ ] All UI text in Arabic
- [ ] Right-to-left (RTL) layout
- [ ] Date format: YYYY/MM/DD (or Arabic format)
- [ ] Price format: €1,000.00
- [ ] Text direction: RTL
- [ ] Elements mirrored correctly

---

### 11. Error Handling

#### Network Errors
- [ ] Show error message if no internet connection
- [ ] Retry button appears
- [ ] No crash on API timeout
- [ ] Graceful degradation

#### Validation Errors
- [ ] Required fields show validation message
- [ ] Email format validation
- [ ] Phone format validation (if applicable)
- [ ] Price validation (positive numbers)
- [ ] Date validation (future dates for availability)
- [ ] Image URL validation (HTTP/HTTPS only)

#### Database Errors
- [ ] Duplicate property doesn't create duplicate entries
- [ ] Database constraint violations show friendly error
- [ ] No technical error messages shown to user
- [ ] Proper error logging on backend

---

### 12. Performance Testing

#### Load Time
- [ ] Home page loads in < 3 seconds
- [ ] Property search results load in < 2 seconds
- [ ] Property detail view loads in < 2 seconds
- [ ] Admin dashboard loads in < 3 seconds

#### Optimization
- [ ] Images lazy-load (not loaded until visible)
- [ ] No console errors or warnings
- [ ] No memory leaks (check DevTools)
- [ ] Smooth scroll and animations

---

### 13. Security Testing

#### Authentication
- [ ] Cannot access protected pages without login
- [ ] Session tokens properly managed
- [ ] CSRF protection in place
- [ ] XSS protection in place

#### Authorization
- [ ] Cannot edit other users' properties
- [ ] Cannot cancel other users' bookings
- [ ] Cannot access other users' messages
- [ ] Cannot access admin features without admin role

#### Data Protection
- [ ] No sensitive data in localStorage (check DevTools)
- [ ] No passwords visible in network requests
- [ ] Supabase service-role key NOT in frontend code
- [ ] API calls use proper authentication headers

#### RLS Policies
- [ ] User can only see own properties for editing
- [ ] User can only delete own properties
- [ ] User can only view own bookings
- [ ] Admin can override RLS policies

---

## Browser Testing

Test on these browsers:
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Edge (latest)
- [ ] Mobile Safari (iOS)
- [ ] Chrome Android

---

## Deployment Checklist

Before deploying to production:
1. [ ] All manual tests pass
2. [ ] No console errors
3. [ ] No broken images or links
4. [ ] Responsive design verified
5. [ ] Translations verified
6. [ ] Admin access control verified
7. [ ] RLS policies working
8. [ ] Database backups current
9. [ ] Environment variables configured
10. [ ] Build artifact verified

---

## Test Data Setup

### Create Test Users
1. Signup as "tenant@test.com" (tenant role)
2. Signup as "owner@test.com" (owner role after creating property)
3. Create super_admin user manually in Supabase:
   ```sql
   UPDATE public.users
   SET role = 'super_admin'
   WHERE email = 'admin@test.com';
   
   INSERT INTO public.platform_admins (user_id)
   SELECT id FROM auth.users WHERE email = 'admin@test.com';
   ```

### Create Test Properties
1. Login as owner@test.com
2. Create multiple test properties:
   - Apartment in Marrakech (Morocco)
   - Villa in Casablanca (Morocco)
   - House in Paris (France)
   - Studio in Lyon (France)
3. Vary prices, bedrooms, amenities

### Create Test Bookings
1. Login as tenant@test.com
2. Book properties from different owners
3. Test various date ranges
4. Test cancellations

---

## Debug Tips

### Check Supabase Logs
1. Go to Supabase Dashboard
2. Navigate to Logs
3. Check for SQL errors
4. Check RLS policy violations

### Browser DevTools
1. Console: Check for JavaScript errors
2. Network: Check API request/responses
3. Application > LocalStorage: Check stored data
4. Application > Cookies: Check session management

### React DevTools
1. Install React DevTools browser extension
2. Check component state
3. Check props passing
4. Profile performance

---

## Known Test Scenarios to Verify

After deployment, verify these critical flows:

### Critical Flow 1: User Signup and First Booking
1. Create new account
2. Search for properties
3. Book a property
4. Check booking appears in dashboard
5. Receive confirmation email (if configured)

### Critical Flow 2: Property Owner Workflow
1. Create account
2. Create property listing
3. Receive booking request
4. Accept/reject booking
5. Mark booking as completed

### Critical Flow 3: Admin Moderation
1. Admin views all properties
2. Approves/rejects property
3. Views user activity
4. Suspends problematic user
5. Verifies property ownership

### Critical Flow 4: Search and Discovery
1. Homepage loads
2. Search by title
3. Filter by country (verify no Buy options)
4. Filter by price range
5. View property details
6. Add to favorites
7. View saved properties

---

## Regression Testing After Updates

After any code changes, verify:
1. [ ] Build succeeds (`npm run build`)
2. [ ] No new lint errors (`npm run lint`)
3. [ ] Homepage loads without errors
4. [ ] Authentication flow works
5. [ ] Can create property
6. [ ] Can search properties
7. [ ] Can book property
8. [ ] No console errors
9. [ ] Admin dashboard accessible by admin only

---

**Test Status:** Ready for manual testing  
**Last Updated:** December 2024
