# Design System — Pinoy Flix

- Status: **Confirmed**
- App Category Template: **General App** — Clean Material 3 baseline for everyday utilities.
- Theme Mode: Follow system (Material 3 DayNight)
- Dynamic Color: Fixed brand palette (Studio Blue — Light `#3B5BDB` / Dark `#7C93F0`)
- Typography: System default / TODO custom font

## Color Palette (Studio Blue)
| Role | Light | Dark | Used for |
|---|---|---|---|
| Canvas | `#F5F5F2` | `#141413` | Behind everything |
| Surface | `#FFFFFF` | `#1C1C1A` | Cards, sheets, bars |
| Border / divider | `#E4E4DF` | `#2E2E2B` | Thin 1dp hairline lines |
| Text muted | `#6B6B66` | `#A3A39D` | Captions, hints |
| Text main (ink) | `#1A1A1A` | `#F2F2EE` | Titles, body text |
| Accent (primary) | `#3B5BDB` | `#7C93F0` | Main buttons, links, active tab |
| Success | `#2F9E6B` | `#4CC38A` | Done, saved (pair with icon/label) |
| Warning | `#E8A317` | `#F2B73D` | Pending, caution (pair with icon/label) |
| Danger | `#D64545` | `#EF6B6B` | Errors, delete (pair with icon/label) |

## Category Design Pattern (General App)
- Lead each screen with one clear primary action and concise section titles.
- Maintain 60% neutral canvas, 30% structural surfaces, and 10% single accent color.
- Ensure every screen handles loading, empty, success, and error states clearly.

## HIG-Adapted Material 3 Rules
- **Spacing scale**: Strictly use 4, 8, 12, 16, 24, 32 dp increments; keep generous outer padding.
- **Color discipline**: 90% neutral surfaces + 10% single accent; flat surfaces only (no neon gradients or heavy drop shadows).
- **Typography hierarchy**: Distinct display, section header, body (15–16sp), and muted caption roles.
- **Iconography**: Material Symbols Outlined (regular 400 weight, 24dp standard, 48dp touch target); never use emojis as UI icons.
- **Motion**: Subtle, purposeful state transitions only (<= 200ms); respect reduced-motion preferences.

## Anti-AI-Slop Guardrails
- **No gradients or glow:** Flat solid colors only; never use purple/blue gradient backgrounds or neon drop shadows.
- **No emojis as icons:** Use Material Symbols Outlined (regular 400 weight) consistently; never use emojis as UI icons or decoration.
- **No cliché filler copy:** Use real, specific labels. Avoid generic text like "Welcome to your journey" or "Unlock your potential".
- **No repetitive card stacks:** Vary layout structure intentionally; do not wrap every item in identical rounded cards with heavy borders.
- **No hardcoded colors in UI:** Define all colors in `ui/theme/Color.kt` and reference `MaterialTheme.colorScheme` in composables.

## Target Form Factors
- **Phone (Compact width):** 1-column layout, bottom navigation bar, minimum 48dp touch targets.
- **Tablet (Medium & Expanded width):** Left navigation rail and 2-column list/detail split using `WindowSizeClass`.
