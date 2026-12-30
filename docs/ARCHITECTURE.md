# Architecture — Pinoy Flix

- Architecture: **MVVM** (Confirmed)
- Dependency Injection: **Hilt** (Confirmed)
- Local Data: **None (network only)** (Planned)
- Networking: **Retrofit + OkHttp** (Planned)

## Layering Rules
- Keep UI stateless where practical; hoist state into ViewModels exposing immutable `StateFlow`.
- Isolate data sources behind repositories so local/network changes stay localized.
- Do not introduce new architectural patterns without recording an entry in `docs/DECISIONS.md`.
