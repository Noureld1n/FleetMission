# Fleet Mission Control

## Design preferences

- The owner is a developer, not a designer. Claude makes every design decision. Never ask about fonts, colors or layout; decide, then explain briefly.
- The known problem to avoid: good code with a generic-looking frontend. No safe default fonts, no purple gradients, no cards everywhere.
- Use the `frontend-design` skill for any UI work, and commit to one strong visual direction that comes from the subject (fleet dispatch).
- Check UI work in a real browser at mobile and desktop sizes. Look at the screenshots, name what is weakest, and fix it before calling the work done.
- A redesign must not break existing functionality.
- Rejected by the owner: a full-page saturated blue "street sign" look with a huge heavy headline and geometric vehicle shapes. Keep it calm: no flooded color, no oversized type.

## Design system: Cairo at night

A dark, quiet page led by a real map with lamp-lit streets, where vehicles are the brightest marks. The main page (`/dashboards`) is the reference. Tokens live in `FrontEnd/src/index.css` under `.dark` (the app always runs with that class); use tokens, not raw hex or Tailwind palette colors.

### Colors

| Token | Hex | Use |
| --- | --- | --- |
| `background` | `#15191b` | Page, header, map ground |
| `card` | `#1c2224` | Inputs, loading blocks, list panels (at 60%) |
| `popover` | `#23292c` | Toasts, map popups and controls |
| `foreground` | `#eceeec` | Text |
| `muted-foreground` | `#9fabac` | Secondary text |
| `primary` | `#f2e6d0` | Primary button (dark text), focus ring, district outlines |
| `border` | white at 10% | Dividers |
| `lamp` | `#f0b45f` | Active nav, warnings, offline, reserve battery |
| `fault` | `#f5826f` | Critical, faulted vehicles, outages, errors |
| `live` | `#7fdba6` | Active vehicles, live connection |
| `idle` | `#b9c2c3` | Idle vehicles |
| `charge` | `#82bdf0` | Charging, info |

Map only: streets `#b98a4c` / `#7d6240` / `#4a4032` / `#2b2c2a` by road class, water `#163a4d` (see `features/map/lib/nightStyle.ts`).

### Type

- One family: Schibsted Grotesk (`@fontsource-variable/schibsted-grotesk`).
- Page headline 28px/500, line-height 1.15, tracking -0.015em, stating the situation as a sentence (`PageHeading`).
- Section heading 18px/500 (`sectionHeadingClass`). Row title and body 15px (500 for titles). Small text 13px; 12px only for the phone tab bar and map labels.
- Weights are 400 and 500; size and color make the hierarchy. Sentence case. No uppercase tracked labels, middle-dot separators or arrows on links. `tabular-nums` for figures.

### Spacing and shape

- Pages stop at 1440px (`pageClass`), left-aligned beside the sidebar; page padding 16px mobile, 32px from `sm`. The overview map band and the live map run to the edges.
- 48px between stacked sections, 64px between columns, 12px vertical padding in list rows.
- Radius 10px on controls, navigation, status chips and rows, 16px on panels and framed maps, circles for vehicles. Shadows only on things that open above the page (menus, toasts, dialogs, map popups). No gradients or blur.
- Lists sit straight on the page with thin dividers between rows (`rowClass`) and quiet column labels from `md`. `panelClass` is for charts, forms and dashboard widgets only: never nested, no grids of cards.
- Lead a row with what tells it apart (`DR-011`, not `FMC-DEMO-N-DR-011`), and do not repeat buttons on every row: use a link or put actions in the detail.
- Buttons 36px high, fields 40px; touch targets at least 24px.

### Components and patterns

- `StatusDot` (`shared/ui`): color is the state; offline is also hollow and fault is also ringed, so state never relies on color alone.
- `VehicleBadge` (`features/fleet/components`): the vehicle's type as an icon, its status as the color. Use it wherever a vehicle is listed. The drawings live in `features/fleet/lib/vehicleGlyphs.ts` and the map uses the same ones; a new vehicle type needs one path there.
- `BatteryLevel` shows every battery figure; `AlertSummary` is every alert row (icon, subject, age, what happened).
- Alerts: queue grouped by severity, chosen alert (`?alert=`) beside it with a map from `xl`, unfolded in place below that.
- Battery board: one line per district, lowest charge first, eight shown until asked for all.
- Form controls come from `shared/ui/Controls`: `SelectField`, `SwitchField`, `Segmented` (a few choices), `StatusFilter`. In filter bars the selects use `hideLabel`. No native `<select>` or checkbox.
- `NightMap` (`features/map/components`) is the only map component; the overview, live map and dashboard widget all use it. Lazy-load it, leave `cooperative` on when the page scrolls, and pass `inset` when a panel covers its left side.
- Shared pieces, use before writing new ones: `PageHeading`, `BackLink`, `Pager`, `ConfirmDialog`, `RowsSkeleton`, `EmptyState`, `ErrorState`, `fieldClass`/`labelClass`/`textButtonClass` in `shared/ui`; `AlertRows` for compact alerts; `plural` and the date helpers in `shared/lib/format`; `kindNames` and `shortRef` in `features/fleet/lib/labels`.
- Filters live in the URL (`?status=`, `?district=`, `?q=`) so views can be linked and survive a reload.
- Pages outside the app (sign in, server not answering) use `NightScene`: a still of Cairo from the live map with traffic driving its real streets (`cairoRoutes`), and one panel floating on it: left from `md`, in the middle on phones, never a sheet at the bottom. Keep the map credits on it.
- Text fields are 16px on phones, or iOS zooms the page on focus; do not autofocus there.
- Navigation: 240px sidebar from `lg` with the saved dashboards; below that a 56px top bar and a bottom tab bar, with 112px bottom padding so content clears it.
- Motion answers an action, uses `cubic-bezier(0.22, 1, 0.36, 1)`, takes about 0.3 s (0.9 s for the map) and respects reduced motion: pages change with a view transition (the bars stay, the active tab slides, a vehicle's icon travels from the list to its page), menus and dialogs ease in, and the map travels to a chosen district. Nothing moves on its own, except the traffic on `NightScene`, which animates only transform and opacity and stands still with reduced motion.
- Every in-app `Link` has the `viewTransition` prop. Routes are registered with the router in `app/router.tsx`; under a nested `<Routes>` that prop is silently ignored.
- Every section handles its own loading, empty and error state, and each error has a retry.

Every page follows these rules.
