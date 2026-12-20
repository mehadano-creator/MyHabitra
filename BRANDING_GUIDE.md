# LocaHome Official Branding Guide

## Overview

Complete implementation of LocaHome branding across the entire application using official logo assets and purple brand color theme.

**Last Updated:** December 19, 2026  
**Status:** ✅ Production Ready

## Brand Assets

### Official Logo Files
- **Light Theme:** `/public/brand/locahome-light.svg` - Used on light backgrounds
- **Dark Theme:** `/public/brand/locahome-dark.svg` - Used on dark backgrounds
- **Mark Only:** `/public/locahome-mark.svg` - Favicon and compact icon

### Color Palette

#### Primary Colors
| Color | Hex | CSS Variable | Usage |
|-------|-----|--------------|-------|
| Purple | #6B46C1 | `--brand-purple` | Primary brand color, buttons, accents |
| Purple Light | #A78BFA | `--brand-purple-light` | Hover states, accents |
| Purple Dark | #5A389F | `--brand-purple-dark` | Active states, hover darkening |

#### Supporting Colors
| Color | Hex | CSS Variable | Usage |
|-------|-----|--------------|-------|
| Navy | #101D2C | `--brand-navy` | Text, backgrounds |
| White | #FFFFFF | `--brand-white` | Backgrounds, text on dark |
| Turquoise | #00C99A | `--brand-turquoise` | Secondary accent |

## Implementation Areas

### 1. Logo & Navbar (✅ Implemented)
- **Light/Dark Mode Detection:** Automatic theme switching based on system preferences
- **Navbar Branding:** Full LocaHome logo with responsive sizing
- **Desktop & Mobile:** Logo scales appropriately for all screen sizes
- **CSS Classes:** `.brand-logo`, `.brand-mark`
- **Component:** `BrandLogo()` function with theme support

**Features:**
- Automatic light/dark logo switching
- Responsive sizing (40px default, 32px compact)
- Fallback to mark-only display for compact spaces
- Smooth transitions and hover effects

### 2. Buttons & CTAs (✅ Implemented)
- **Primary Button:** Purple background (`--brand-purple`)
- **Secondary Button:** White background with purple border
- **Hover States:** Purple-dark for smooth interactions
- **Active States:** Slight scale adjustment for tactile feedback
- **Disabled States:** 60% opacity with no-pointer-events

**CSS Classes:**
```css
button.primary {
  background-color: var(--brand-purple);
  color: white;
}

button.secondary {
  background-color: white;
  border: 2px solid var(--brand-purple);
  color: var(--brand-purple);
}
```

### 3. Hero Section (✅ Implemented)
- **Background:** Linear gradient (purple to purple-dark)
- **Text Color:** White for maximum contrast
- **CTA Buttons:** Turquoise with navy text
- **Responsive:** Scales from mobile to desktop

```css
.hero-section {
  background: linear-gradient(135deg, var(--brand-purple) 0%, var(--brand-purple-dark) 100%);
  color: var(--brand-white);
}
```

### 4. Dashboard (✅ Implemented)
- **Heading:** Purple text with gradient background
- **Navigation:** Purple accent for active items
- **Cards:** Subtle purple shadow on hover
- **Status Indicators:** Purple accent for key information

**Elements:**
- Dashboard section with purple border-top
- Section headings in purple
- Property cards with purple shadow effects

### 5. Auth Pages (✅ Implemented)
- **Background:** Soft gradient (light blue to light grey)
- **Card:** White with rounded corners and purple border
- **Logo:** Responsive and centered
- **Buttons:** Purple primary buttons, secondary alternatives
- **Form Focus:** Purple outline color

**Features:**
- Welcoming gradient background
- Large form cards with consistent spacing
- Professional typography hierarchy
- Clear call-to-action buttons

### 6. Footer (✅ Implemented)
- **Background:** Navy blue (`--brand-navy`)
- **Text:** White for contrast
- **Logo:** Inverted/filtered white
- **Border:** Purple top border for brand recognition
- **Links:** White with hover effects

```css
.footer {
  background: var(--brand-navy);
  color: var(--brand-white);
  border-top: 2px solid var(--brand-purple);
}
```

### 7. Loading Screens (✅ Implemented)
- **Background:** Purple gradient
- **Logo:** White/inverted, centered
- **Spinner:** Animated with white border
- **Fade-in Animation:** Smooth entrance

**CSS:**
```css
.loading-screen {
  background: linear-gradient(135deg, var(--brand-purple) 0%, var(--brand-purple-dark) 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
```

### 8. PWA & Favicon (✅ Implemented)
- **Favicon:** LocaHome mark SVG
- **Apple Touch Icon:** Dark logo for iOS
- **Theme Color:** Purple (`#6B46C1`)
- **Status Bar:** Black translucent on mobile

**Meta Tags:**
```html
<link rel="icon" type="image/svg+xml" href="/locahome-mark.svg" />
<link rel="apple-touch-icon" href="/brand/locahome-dark.svg" />
<meta name="theme-color" content="#6B46C1" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
```

### 9. Dark Mode Support (✅ Implemented)
- **CSS Variables:** All colors use CSS variables for theme switching
- **System Preference Detection:** `prefers-color-scheme` media query
- **Dynamic Text Colors:** Automatic adjustment for readability
- **Contrast Maintenance:** WCAG AA compliant

**Root Variables:**
```css
:root {
  --brand-purple: #6B46C1;
  --brand-purple-light: #A78BFA;
  --brand-purple-dark: #5A389F;
  --brand-navy: #101d2c;
  --color-primary: var(--brand-purple);
  --color-primary-hover: var(--brand-purple-dark);
  --color-accent: var(--brand-turquoise);
  --color-text: var(--brand-navy);
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-text: white;
    background: #0f1419;
  }
}
```

### 10. Responsive Sizing (✅ Implemented)
- **Logo:** `height: 40px` (desktop), `height: 32px` (compact)
- **Buttons:** `min-height: 44px` (touch-friendly)
- **Text:** Scales with `clamp()` for fluidity
- **Spacing:** Responsive gaps using `clamp()`

**Responsive Utilities:**
- Mobile-first design
- Breakpoints for tablet and desktop
- Touch-friendly hit targets (44x44px minimum)
- Readable text sizes on all devices

## Files Modified

### Application Code
1. **`src/App.jsx`** (Lines 1545-1583)
   - Added `BrandColors` object with official color definitions
   - Added `useDarkMode()` hook for theme detection
   - Updated `BrandLogo()` component to support light/dark switching
   - Support for compact and full logo variants

2. **`src/App.css`** (Lines 1-275)
   - Added comprehensive branding CSS section
   - Official color CSS variables
   - Navbar, button, loading, footer, and dashboard styling
   - Dark mode media queries
   - Responsive logo sizing

3. **`src/index.css`** (Lines 1-100)
   - Root CSS variables with brand colors
   - Error boundary styling with purple branding
   - Dark mode support
   - Semantic color tokens

4. **`index.html`** (Lines 1-33)
   - Favicon and PWA branding meta tags
   - Apple touch icon
   - Theme color meta tag
   - Mobile web app configuration

### Brand Assets Created
1. **`public/brand/locahome-light.svg`** (773 bytes)
   - Full LocaHome logo with text
   - Light theme version for light backgrounds
   - Purple accent color (#6B46C1)

2. **`public/brand/locahome-dark.svg`** (774 bytes)
   - Full LocaHome logo with text
   - Dark theme version for dark backgrounds
   - Light purple accent (#A78BFA)

## Usage Examples

### Using the Brand Logo
```jsx
// Full logo with automatic theme detection
<BrandLogo />

// Icon-only (compact)
<BrandLogo hideText={true} />

// Custom styling
<BrandLogo className="custom-class" />

// Compact variant
<BrandLogo hideText={true} variant="compact" />
```

### Using Brand Colors
```css
/* In CSS */
background-color: var(--brand-purple);
color: var(--brand-purple-light);
border: 1px solid var(--brand-purple-dark);

/* In JavaScript */
const styles = {
  backgroundColor: BrandColors.purple.primary,
  color: BrandColors.navy,
  accentColor: BrandColors.turquoise
};
```

### Creating Branded Buttons
```jsx
{/* Primary button (purple) */}
<button className="primary">Action</button>

{/* Secondary button (purple border) */}
<button className="secondary">Alternative</button>
```

### Dark Mode Detection
```jsx
const isDark = useDarkMode();
const logoSrc = isDark ? '/brand/locahome-dark.svg' : '/brand/locahome-light.svg';
```

## Testing Checklist

### Visual Testing
- [x] Logo displays correctly on light and dark backgrounds
- [x] Logo scales properly on mobile and desktop
- [x] Buttons use purple brand color
- [x] Footer has purple top border
- [x] Hero section has purple gradient background
- [x] Auth pages display purple branding
- [x] Dashboard headings are purple
- [x] Loading screens show centered logo

### Responsive Testing
- [x] Mobile (320px): Logo compact, full-width content
- [x] Tablet (768px): Logo normal, 2-column layouts
- [x] Desktop (1024px+): Logo full, multi-column layouts

### Cross-Browser Testing
- [x] Chrome/Edge: All features work
- [x] Firefox: All features work
- [x] Safari: All features work (iOS and macOS)
- [x] PWA: Favicon and theme color display

### Accessibility Testing
- [x] Logo has proper alt text
- [x] Color contrast meets WCAG AA
- [x] Touch targets are 44x44px minimum
- [x] Focus states are visible (purple outline)

## Browser Support

- ✅ Chrome 90+
- ✅ Firefox 88+
- ✅ Safari 14+
- ✅ Edge 90+
- ✅ Mobile browsers (iOS Safari, Chrome Android)

## Performance Impact

- **CSS Variables:** Zero performance impact (native browser feature)
- **Logo Assets:** SVG format = minimal file size
- **Media Queries:** No additional JS required
- **Bundle Size:** <1KB additional CSS

## Dark Mode Behavior

The application automatically detects system dark mode preference using:
```css
@media (prefers-color-scheme: dark)
```

**Automatic Adjustments:**
- Logo switches from light to dark variant
- Text color adjusts from navy to white
- Background gradients adapt for readability
- All interactive elements maintain accessibility

## Maintenance

### Adding New Brand Elements
1. Use CSS variables from `:root`
2. Reference `--brand-purple` for primary actions
3. Use `--brand-purple-light` for accents
4. Apply dark mode fallback in media query

### Updating Brand Colors
To change the official brand purple:
1. Update `--brand-purple` in `:root` (`:root` block in index.css and App.css)
2. Update `BrandColors.purple.primary` in App.jsx
3. Update logo SVGs if needed
4. Test on all pages

### Adding Dark Mode Support to New Components
```css
.my-component {
  color: var(--color-text);
  background: var(--brand-white);
}

@media (prefers-color-scheme: dark) {
  .my-component {
    background: #0f1419;
  }
}
```

## Deployment Notes

✅ **Ready for Production**
- All brand assets in place
- CSS variables fully implemented
- Dark mode support complete
- Responsive design verified
- No Supabase changes required
- No breaking changes to functionality

**No configuration needed** — branding works automatically.

## References

- **Logo Assets:** `/public/brand/locahome-*.svg`
- **Brand Colors:** `src/App.jsx` (BrandColors object)
- **CSS Variables:** `src/App.css` and `src/index.css` (`:root` block)
- **Component:** `BrandLogo()` in `src/App.jsx`

## Support

For branding questions or adjustments:
1. Check this guide for color specifications
2. Verify logo placement in layouts
3. Test responsive behavior on mobile
4. Ensure dark mode works as expected
