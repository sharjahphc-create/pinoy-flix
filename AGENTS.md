# AGENTS.md

## Project
- Name: Pinoy Flix
- Package: elisha.pinoyflix.app
- Purpose: compile all Full Tagalog Movies that are Hosted in youtube
- Stage: maintenance


## Read Before Making Changes
- `docs/PRD.md` — Product requirements and scope.
- `docs/ARCHITECTURE.md` — Structure, layers, and data flow.
- `docs/TECH_STACK.md` — Selected technologies and rationale.
- `docs/DESIGN.md` — Visual system and interaction rules.
- `docs/DECISIONS.md` — Recorded decisions.
- `docs/HANDOVER.md` — Current status and next steps.

## Project Rules
- Inspect existing implementation before changing code.
- Preserve established architecture (MVVM — Confirmed).
- Make small, focused changes; avoid unrelated refactoring.
- Never claim a build or test passed without executing it.

## Stage Guidance (maintenance)
- Target only the root cause of the reported bug or build failure without unrelated refactoring.
- Never modify the applicationId/package name or release signing configuration.
- Preserve existing user data schemas; provide safe Room migrations when changing entities.
- Use stable dependency releases only; avoid alpha/beta upgrades unless requested.
- Verify light/dark contrast, portrait/landscape layout, and a passing ./gradlew assembleDebug build.

## Android Rules
- Target Kotlin + Jetpack Compose + Material 3.
- Respect lifecycle, configuration changes, and process recreation.
- Keep blocking I/O and CPU work off the main thread.
- Handle loading, empty, success, and error states on every screen.
- Adapt layouts for Phone (compact) and Tablet (medium/expanded) using WindowSizeClass.
- Follow Anti-AI-Slop rules: no gradients, no glow effects, no emojis as icons, and no generic filler copy.
