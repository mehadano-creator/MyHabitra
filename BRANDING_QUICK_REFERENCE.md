# LocaHome Branding - Quick Reference Card

## 🎨 Official Brand Colors

| Color | Hex | Usage | CSS Variable |
|-------|-----|-------|--------------|
| **Purple** | #6B46C1 | Primary buttons, headings, accents | `--brand-purple` |
| **Purple Light** | #A78BFA | Hover states, light accents | `--brand-purple-light` |
| **Purple Dark** | #5A389F | Active states, hover darkening | `--brand-purple-dark` |
| **Navy** | #101D2C | Text, backgrounds | `--brand-navy` |
| **White** | #FFFFFF | Light backgrounds, text on dark | `--brand-white` |
| **Turquoise** | #00C99A | Secondary accent | `--brand-turquoise` |

## 📂 Brand Assets Location

```
public/
├── brand/
│   ├── locahome-light.svg   (773 bytes) - Light theme
│   └── locahome-dark.svg    (774 bytes) - Dark theme
└── locahome-mark.svg        (favicon & compact icon)
```

## 🔧 Using the BrandLogo Component

```jsx
// Full logo with automatic theme detection
<BrandLogo />

// Icon-only (compact)
<BrandLogo hideText={true} />

// Custom class
<BrandLogo className="my-class" />

// Compact variant
<BrandLogo hideText={true} variant="compact" />
```

## 🎯 CSS Variables Reference

```css
/* Primary color */
color: var(--brand-purple);

/* Hover state */
color: var(--brand-purple-dark);

/* Light accent */
color: var(--brand-purple-light);

/* Text color */
color: var(--brand-navy);

/* Secondary accent */
color: var(--brand-turquoise);
```

## 🔘 Button Classes

```jsx
{/* Purple button */}
<button className="primary">Action</button>

{/* Purple border button */}
<button className="secondary">Alternative</button>
```

## 📱 Responsive Breakpoints

| Screen | Logo Size | Layout |
|--------|-----------|--------|
| Mobile (320px) | 32px compact | Full-width |
| Tablet (768px) | 40px normal | 2-column |
| Desktop (1024px+) | 40px normal | Multi-column |

## 🌙 Dark Mode Support

Automatic detection via system preference:
```css
@media (prefers-color-scheme: dark) {
  /* Dark theme adjustments */
}
```

Logo automatically switches to dark variant.

## 🛠 Maintenance Tasks

### Update Brand Purple
1. Find `:root` in `src/index.css` and `src/App.css`
2. Change `--brand-purple: #6B46C1` to new color
3. Update logo SVGs if needed
4. Test on all pages

### Add Dark Mode Support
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

### Add Purple Accent
```css
/* Use this for new elements */
border-color: var(--brand-purple);
background: var(--brand-purple-light);
```

## ✅ Testing Checklist

- [ ] Logo displays correctly on light background
- [ ] Logo displays correctly on dark background
- [ ] Logo scales properly on mobile
- [ ] All buttons are purple
- [ ] Footer has purple border
- [ ] Hero section has purple gradient
- [ ] Dark mode toggle switches logo
- [ ] Hover states work (darker purple)
- [ ] No white text on light backgrounds

## 📊 File Locations

| Item | Location |
|------|----------|
| Brand colors | `src/index.css` `:root` block |
| Branding CSS | `src/App.css` lines 1-275 |
| BrandLogo component | `src/App.jsx` lines 1545-1583 |
| BrandColors object | `src/App.jsx` lines 1545-1559 |
| PWA branding | `index.html` meta tags |
| Light logo | `public/brand/locahome-light.svg` |
| Dark logo | `public/brand/locahome-dark.svg` |

## 🚀 Deployment Notes

✅ No configuration needed  
✅ Branding works automatically  
✅ Ready for immediate deployment  
✅ Zero breaking changes  
✅ All assets in place  

## 📚 Full Documentation

- **Comprehensive Guide:** See `BRANDING_GUIDE.md`
- **Implementation Report:** See `BRANDING_IMPLEMENTATION_REPORT.md`
- **Code Examples:** Check commented sections in CSS files

## 🆘 Quick Help

**Logo not showing?**
- Check if `.brand-logo` class is applied
- Verify SVG file exists at specified path
- Clear browser cache

**Wrong colors showing?**
- Inspect element and check CSS variables
- Verify `:root` block has all variables
- Check for color overrides in component styles

**Dark mode not working?**
- Check system dark mode preference
- Verify `@media (prefers-color-scheme: dark)` is present
- Test with Firefox Dark Reader

---

**Last Updated:** December 19, 2026  
**Status:** Production Ready  
**Version:** 1.0
