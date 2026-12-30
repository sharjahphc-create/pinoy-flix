# Pinoy Flix Firestore Security Specification

## 1. Data Invariants
1. **Public Read / Admin Write Catalog**: Anyone can read `/movies/{movieId}` and `/meta/catalog` without signing in, but only a verified admin (`email_verified == true` and bootstrapped email `143eury@gmail.com` or document in `/admins/{uid}`) may create, update, or delete catalog documents.
2. **Video-ID Deduplication & Immutability**: A `/movies/{movieId}` document ID must equal `data.youtubeId` (`^[a-zA-Z0-9_-]{6,20}$`), and `youtubeId` and `createdAt` are immutable after creation.
3. **Strict Bounds & Types**: Every string and list field enforces explicit `.size()` limits (`title <= 120`, `synopsis <= 1000`, `posterUrl/backdropUrl <= 400`, `cast.size() <= 12`), and `year`/`runtimeMinutes` are bounded integers.
4. **Server Timestamp Integrity**: `createdAt`, `updatedAt`, and `lastSyncedAt` must strictly equal `request.time`.
5. **Owner-Only User Data**: `/users/{userId}/watchlist/{movieId}` and `/users/{userId}/progress/{movieId}` are strictly restricted to the verified owner (`request.auth.uid == userId && resource.data.ownerId == request.auth.uid && request.auth.token.email_verified == true`).
6. **Admin Registry Protection**: `/admins/{adminId}` is read-only for the matching signed-in user and denies all client writes.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Movie Create**: Anonymous user attempts `setDoc('/movies/abc12345', validMovie)`.
2. **Email Spoofing**: Signed-in user with `email: '143eury@gmail.com'` and `email_verified: false` attempts to write `/movies/abc12345`.
3. **Non-Admin Movie Update**: Verified non-admin user attempts to change a movie's `title` or `posterUrl`.
4. **Shadow Field Injection**: Admin attempts to write `/movies/abc12345` with an extra field `isFeaturedHack: true`.
5. **ID Poisoning**: Admin attempts to write `/movies/bad$id!!` or a 200-character document ID.
6. **Mismatched `youtubeId`**: Admin writes `/movies/abc12345` with `youtubeId: 'xyz98765'`.
7. **Immutable Field Tampering**: Admin attempts to alter `createdAt` or `youtubeId` on an existing movie.
8. **Value Poisoning (Oversized Cast / String)**: Admin writes `cast` with 20 elements or a 2,000-character `synopsis`.
9. **Spoofed Timestamp**: Admin writes `updatedAt` using a client `new Date()` instead of `serverTimestamp()`.
10. **Cross-User Watchlist Read/List**: User A attempts to `list` or `get` `/users/userB/watchlist`.
11. **Owner Spoofing in Progress**: User A writes `/users/userA/progress/abc12345` with `ownerId: 'userB'`.
12. **Client Admin Escalation**: Non-admin user attempts `setDoc('/admins/{uid}', { role: 'admin' })`.
