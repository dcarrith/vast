# Design System: Vast Pool - Matrix Theme
**Project ID:** 4448146038688045834

## 1. Visual Theme & Atmosphere
A dense, utilitarian hacker-terminal aesthetic. The interface feels like a command console for monitoring blockchain infrastructure — dark, glowing, and data-rich. The overall mood is cyberpunk-utilitarian with a digital-void atmosphere. Monospaced typography dominates, giving everything a raw, machine-readable quality.

## 2. Color Palette & Roles
- **Terminal Black** (`#0D0D0D`) — Primary background, conveying deep digital void
- **Matrix Green** (`#22C55E` / `green-500`) — Primary accent for text, borders, glowing elements
- **Dim Green** (`#15803D` / `green-700`) — Secondary/muted text, less prominent labels
- **Dark Green Border** (`#166534` / `green-800`) — Card borders, subtle structural dividers
- **Green-600 Glow** (`#16A34A` / `green-600`) — Border glow effects with 30% opacity shadows
- **Pure Black** (`#000000`) — Card backgrounds, contrast base
- **Gray-500** (`#6B7280`) — Inactive states, disabled elements
- **Gray-800** (`#1F2937`) — Dropdown/panel backgrounds, secondary borders
- **Gray-900** (`#111827`) — Elevated surface backgrounds
- **White** (`#FFFFFF`) — High-emphasis text on dark backgrounds

## 3. Typography Rules
- **Font Family:** `Space Grotesk` via Google Fonts, with `font-mono` (monospace) throughout
- **Headers:** Bold, uppercase, with wide letter-spacing (`tracking-widest`). Often prefixed with numbered indices (e.g., "01 CONSOLE", "02 DOCS")
- **Body Text:** Regular weight, small size (`text-sm`, `text-xs`), monospaced
- **Labels:** Uppercase with underscore separators (e.g., `TOTAL_NETWORK_SPACE`, `PROTOCOL_MODULES`)
- **Numbers/Data:** Bold, larger size for emphasis in stat cards

## 4. Component Stylings
* **Buttons:** Rectangular with sharp edges or subtly rounded (`rounded-md`). Green text on transparent/dark bg. Uppercase tracking-wider text. Hover: green-900/20 bg glow.
* **Cards/Containers:** Sharp-cornered rectangles with thin green-800 borders on pure black backgrounds. No shadow — flat aesthetic. `bg-black border border-green-800`.
* **Inputs/Forms:** Dark backgrounds (`bg-black/50`), green-800 borders, green-500 text on focus. Monospaced placeholder text.
* **Navigation:** Sticky top, `bg-black/50 backdrop-blur-md`, green accent borders with 30% opacity glow shadows. Links are uppercase, tracking-widest, small text.
* **Stat Cards:** Black bg, green border, large bold number with small colored change indicator (+/-%).
* **Footer:** Minimal, dark bg, copyright text with underscore-separated labels, external links in a row.

## 5. Layout Principles
- Max-width container: `max-w-7xl` centered with `mx-auto`
- Generous responsive padding: `px-4 sm:px-6 lg:px-8`
- Vertical sections separated by subtle green borders
- Grid-based layouts: 4-column stats grid, 3-column feature cards
- Minimal whitespace — dense, information-rich layout fitting the terminal aesthetic
- Sticky navigation with backdrop blur

## 6. Design System Notes for Stitch Generation
When generating new screens for this project, use these design tokens:
- Background: #0D0D0D (near-black terminal void)
- Primary accent: #22C55E (bright matrix green)
- Font: Space Grotesk, monospaced
- Color mode: DARK
- Roundness: Minimal (ROUND_FOUR)
- Custom color: #38FF14 (neon green glow)
- Saturation: High (2)
- Use uppercase text with underscore separators for labels
- Use thin green borders on black card backgrounds
- Include backdrop blur on navigation elements
- Use green text glow effects (`shadow-[0_0_10px_rgba(34,197,94,0.3)]`)
