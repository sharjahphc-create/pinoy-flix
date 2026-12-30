# Handover — Pinoy Flix (maintenance)

## Current Focus / Next Steps
- Target only the root cause of the reported bug or build failure without unrelated refactoring.

## Guardrails (Do Not Break)
- Never modify the applicationId/package name or release signing configuration.
- Preserve existing user data schemas; provide safe Room migrations when changing entities.
- Use stable dependency releases only; avoid alpha/beta upgrades unless requested.

## Verification Checklist
- [ ] Verify light/dark contrast, portrait/landscape layout, and a passing ./gradlew assembleDebug build.
