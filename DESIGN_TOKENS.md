# AssetFlow design tokens

Source: the canvas prototype (`design/App.canvas.html`). Copy these into `src/theme/tokens.ts` (code at the bottom). Never hard-code hex values in screens; import from the theme.

Mood: calm, trustworthy, practical. A busy restaurant manager uses this with one hand, often in a loud kitchen. Big touch targets, short text, strong contrast. Flat surfaces, hairline borders, no gradients. One shadow only: the "Needs you" cards on Home.

## Color

| Token | Hex | Use |
|---|---|---|
| `ink` | #0F172A | Primary text, text on teal buttons |
| `slate700` | #334155 | Strong secondary text |
| `slate600` | #475569 | Secondary text |
| `slate500` | #64748B | Muted text, subtitles, inactive tab labels |
| `slate400` | #94A3B8 | Placeholders, chevrons, empty radio rings |
| `slate300` | #CBD5E1 | Input borders, outlines |
| `slate200` | #E2E8F0 | Card borders, dividers |
| `slate100` | #F1F5F9 | Calendar tile fill, subtle fill |
| `slate50` | #F8FAFC | App background |
| `white` | #FFFFFF | Cards |
| `teal` | #14B8A6 | Primary action fill, selected, check marks |
| `tealDark` | #0F766E | Links, small teal text, icons on mint |
| `tealDeep` | #115E59 / #134E4A | Text on mint cards |
| `mint50` | #F0FDFA | Selected row fill, progress card |
| `mint100` | #CCFBF1 | Icon tile on mint |
| `mint200` | #99F6E4 | Mint card border |
| `navy` | #1E3A5F | Avatar background, calendar icon |
| `amber500` | #F59E0B | Alert card border |
| `amber50` | #FFFBEB | Alert card fill |
| `amber100` | #FEF3C7 | "!" tile fill |
| `amber700` | #B45309 | "!" and "In N days" text and icons |
| `amber800` | #92400E | Text on amber cards |
| `amber900` | #78350F | Strong text on amber |
| `red700` | #B91C1C | Overdue ("N days late"), errors |
| `red600` | #DC2626 | Destructive buttons |
| `red50`, `red300`, `red800`, `red900` | #FEF2F2, #FCA5A5, #991B1B, #7F1D1D | "Replace" verdict card: fill, border, small line, text |
| `teal900` | #134E4A | Text on the mint "Keep repairing" verdict card |
| `sky400` | #38BDF8 | Third segment of the repair spending bar |

Status rules: amber means "needs you soon", red means overdue or an error, teal means done or primary. Never rely on colour alone: pair with a word or an icon.

Contrast: body text on white must be at least 4.5:1. `slate500` on white passes; do not go lighter for text.

## Typography

Font: Manrope (load 500, 600, 700, 800 via `@expo-google-fonts/manrope`). Fallback system sans.

| Style | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 28 / 34 | 800 | Tab screen titles (Equipment, Repairs, Schedule) |
| `title` | 20 / 26 | 800 | Screen titles in the header with a back arrow |
| `subtitle` | 18 / 24 | 700 | Section headings, big callouts |
| `body` | 16 / 24 | 500 to 700 | Primary row text |
| `small` | 14 / 20 | 600 | Sub lines, labels, helper text |
| `button` | 16 / 24 | 800 | Button labels |

Minimum text size is 14. Headings use weight 800, labels 700, body 500 or 600. Sentence case everywhere.

## Spacing, shape, size

- Screen horizontal padding: 16 (cards) or 20 (headers). Gap between stacked cards: 12.
- Radius: card 20, row/input 16, chip 12, small control 8, avatar and radio circle full.
- Card: white fill, 1px `slate200` border, radius 20, overflow hidden, no shadow. Rows inside a card are separated by a 1px `slate200` top border.
- Touch target: at least 44 x 44. List rows at least 56 high (64 for rows with a sub line).
- Primary button: height 52, radius 26 (pill), fill `teal`, label `ink` 800. Secondary: white fill, 1px `slate300` border, label `ink`. One primary button per screen.
- Bottom tab bar: 4 items (Home, Equipment, Repairs, Schedule), label 12 to 14, active item `tealDark` with a teal indicator, inactive `slate500`. Height about 64 plus safe area.
- Status tiles on rows: 40 x 40, radius 12. Amber "!" tile: fill `amber100`, glyph `amber700`. Check circle: 24 diameter, 2px `slate400` ring when empty, filled `teal` with a white check when done. Calendar tile: fill `slate100`, icon `navy`.
- Alert (amber) card: fill `amber50`, 1px border `amber500`, text `amber800`.
- Progress / mint card: fill `mint50`, 1px border `mint200`.
- Bottom sheets (location switcher, capture options): white, top radius 24, grab handle, dimmed backdrop.
- Toast: dark `ink` fill, white text, radius 16, with optional "Undo".

- Home: a dark `ink` top (greeting in `slate50`, status line in `mint200`) and a white sheet over it with a 28 top radius. "Needs you" cards: white, radius 20, 1px `slate100` border and the `lift` shadow. Icon tile 44 x 44: `mint100`/`tealDark` for repairs and briefs, `amber100`/`amber700` for ratings, invoices and technician jobs, `slate100`/`red700` for overdue. "Recently fixed" and "Coming up" sit straight on the sheet with no card.

## Icons
Line icons, 2px stroke, 20 to 24 size, from `lucide-react-native` (or Tabler). Used: home, wrench, calendar, bell, camera, check, chevron, alert triangle, clock, receipt, mail, user, plus, more-vertical (⋮), arrow-left. Decorative icons are hidden from screen readers; icon-only buttons need an accessibility label ("Back", "More options", "Mark done").

## Motion
Only functional: a determinate progress bar that fills while reading photos (width animates with a 0.9s ease), toast fade, sheet slide. No decorative animation. Respect reduced motion.

## `tokens.ts`

```ts
export const colors = {
  ink: '#0F172A', slate700: '#334155', slate600: '#475569', slate500: '#64748B',
  slate400: '#94A3B8', slate300: '#CBD5E1', slate200: '#E2E8F0', slate100: '#F1F5F9',
  slate50: '#F8FAFC', white: '#FFFFFF',
  teal: '#14B8A6', tealDark: '#0F766E', tealDeep: '#115E59',
  mint50: '#F0FDFA', mint100: '#CCFBF1', mint200: '#99F6E4',
  navy: '#1E3A5F',
  amber500: '#F59E0B', amber50: '#FFFBEB', amber100: '#FEF3C7',
  amber700: '#B45309', amber800: '#92400E', amber900: '#78350F',
  red700: '#B91C1C', red600: '#DC2626',
  red50: '#FEF2F2', red300: '#FCA5A5', red800: '#991B1B', red900: '#7F1D1D',
  teal900: '#134E4A', sky400: '#38BDF8',
} as const;

export const lift = {
  shadowColor: colors.ink, shadowOpacity: 0.1, shadowRadius: 14,
  shadowOffset: { width: 0, height: 4 }, elevation: 3,
} as const;
export const radius = { sheet: 28, card: 20, row: 16, chip: 12, control: 8, pill: 26 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20 } as const;
export const type = {
  display: { fontSize: 28, lineHeight: 34, fontFamily: 'Manrope_800ExtraBold' },
  title: { fontSize: 20, lineHeight: 26, fontFamily: 'Manrope_800ExtraBold' },
  subtitle: { fontSize: 18, lineHeight: 24, fontFamily: 'Manrope_700Bold' },
  body: { fontSize: 16, lineHeight: 24, fontFamily: 'Manrope_600SemiBold' },
  small: { fontSize: 14, lineHeight: 20, fontFamily: 'Manrope_600SemiBold' },
  button: { fontSize: 16, lineHeight: 24, fontFamily: 'Manrope_800ExtraBold' },
} as const;
export const target = { min: 44, row: 56, rowWithSub: 64, button: 52 } as const;
```
