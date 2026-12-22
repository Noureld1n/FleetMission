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
| `card` | `#1c2224` | Row hover, inputs, loading blocks; not a default container |
| `popover` | `#23292c` | Toasts, map popups and controls |
| `foreground` | `#eceeec` | Text |
| `muted-foreground` | `#9fabac` | Secondary text |
| `primary` | `#f2e6d0` | Primary button (dark text), focus ring, district outlines |
| `border` | white at 10% | Dividers |
| `lamp` | `#f0b45f` | Active nav, warnings, offline, reserve battery |
| `fault` | `#f5826f` | Critical, faulted vehicles, outages, errors |
| `live` | `#7fdba6` | Active vehicles, live connection |
| `charge` | `#82bdf0` | Charging, info |
| idle grey | `#b9c2c3` | Idle vehicles |

Map only: streets `#b98a4c` / `#7d6240` / `#4a4032` / `#2b2c2a` by road class, water `#163a4d` (see `features/map/lib/nightStyle.ts`).

### Type

- One family: Schibsted Grotesk (`@fontsource-variable/schibsted-grotesk`).
- Page headline 32px/600, line-height 1.12, tracking -0.025em, stating the situation as a sentence.
- Section heading 18px/600. Row title and body 15px (500 for titles). Small text 13px; 12px only for the phone tab bar and map labels.
- Weight stops at 600. Sentence case. No uppercase tracked labels, middle-dot separators or arrows on links. `tabular-nums` for figures.

### Spacing and shape

- Content width 1440px max; page padding 16px mobile, 32px from `sm`. The map band runs to the window edges.
- 48px between stacked sections, 64px between columns, 12px vertical padding in list rows.
- Radius 6px on controls, circles for vehicles. No shadows (map popup excepted), gradients or blur.
- Lists are rows with thin dividers. Do not wrap content in cards.
- Buttons 36px high; touch targets at least 24px.

### Components and patterns

- `StatusDot` (`shared/ui`): color is the state; offline is also hollow and fault is also ringed, so state never relies on color alone.
- `NightMap` (`features/map/components`) is the only map component; the overview, live map and dashboard widget all use it. Lazy-load it, and leave `cooperative` on when the page scrolls.
- Shared pieces, use before writing new ones: `PageHeading`, `Pager`, `ConfirmDialog`, `RowsSkeleton`, `EmptyState`, `ErrorState`, `fieldClass`/`labelClass`/`textButtonClass` in `shared/ui`; `AlertRows` for compact alerts; `plural` and the date helpers in `shared/lib/format`; `kindNames` and `shortRef` in `features/fleet/lib/labels`.
- Filters live in the URL (`?status=`, `?district=`) so views can be linked and survive a reload.
- Navigation: 56px top bar from `md`, bottom tab bar on phones. Keep 112px bottom padding on phones so content clears it.
- No decorative motion.
- Every section handles its own loading, empty and error state, and each error has a retry.

Every page follows these rules.
