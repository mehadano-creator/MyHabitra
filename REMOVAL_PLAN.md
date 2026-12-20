# LocaHome Frontend Cleanup Plan

**Objective:** Remove Buy/For Sale, Land, and Warehouse categories from the LocaHome frontend while preserving all rental and hotel functionality.

## Items to Remove

### 1. Translation Keys
- `forSale` (all languages)
- `buyer` (all languages)
- Property type translations for "Land" and "Warehouse"

### 2. Data Structure Changes
- Remove "Land" from propertyTypeValues array
- Remove "Warehouse" if present
- Keep only: "Apartment", "House", "Villa", "Studio", "Commercial", "Other"

### 3. UI Changes
- Remove "Land" category card from browse categories section
- Keep only: Apartment, House, Villa, Studio, Commercial
- Remove any "Buy" / "For Sale" options (already not present in listing form)
- Keep only "Rent" options with rental periods

### 4. Form Changes
- Listing form: Keep all rental types
- Filter options: Remove "sale" if present
- Keep all rental options

### 5. Functions
- Keep getPropertyPurposeValue (remove "Buy" handling)
- Keep getPropertyPurposeLabel (remove "sale" label)
- Keep formatPropertyPrice (already rent-focused)

## Implementation Steps

1. Update translations (remove forSale, buyer, Land translations)
2. Update propertyTypeValues (remove "Land")
3. Update category grid (remove Land category card)
4. Test build and verify no errors
5. Test all remaining categories work
6. Verify property listing form only shows rental options

## Critical Notes

- Do NOT modify database or Supabase
- Do NOT delete any existing properties
- Do NOT break existing rental functionality
- Do NOT remove Hotel system
- Keep all rental-related code intact
