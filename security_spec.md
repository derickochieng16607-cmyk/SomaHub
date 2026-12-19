# SomaHub Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Privileged profile fields (`role`, `badges`, `isVerified`) can never be set to elevated values on create or mutated by clients on update.
2. PII (`email`) is strictly isolated in `/users/{uid}/private/{docId}` and never exposed in `/users/{uid}` or `/posts/{postId}`.
3. Donations (`/donations/{donationId}`) are strictly server-write-only (`allow write: if false`). Only `status == 'verified'` records are publicly readable.
4. Every client write requires `request.auth != null` and `request.auth.token.email_verified == true`.
5. All IDs match `^[a-zA-Z0-9_\-]+$` and are bounded to `<= 128` characters.
6. Timestamps (`createdAt`, `updatedAt`) strictly match `request.time`.
7. Posts keep immutable `authorId` and `createdAt`, bounded arrays (`tags.size() <= 5`), bounded strings (`summary.size() <= 3000`), and zero raw PDF blobs.
8. Counters (`helpfulCount`, `bookmarkCount`, `rsvpCount`) only change by `+1` or `-1` inside atomic batches verified by `existsAfter`/`!existsAfter` against the matching subcollection document.
9. Moderation reports always start at `status == 'open'`, `resolutionNote == ''`, and can only be resolved or deleted by admins.
10. Goals (`/users/{uid}/goals/{goalId}`) default to private and are readable/writable strictly by `uid` or admin.
11. Notifications (`/users/{uid}/notifications/{notifId}`) are readable only by `uid` or admin; users can only toggle `read`.
12. All admin overrides verify either `/admins/{request.auth.uid}` existence OR `request.auth.token.email == 'derickochieng16607@gmail.com' && request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Role Escalation**: `POST /users/u1` with `{ role: "admin", badges: ["Supporter"], isVerified: true }`. -> `PERMISSION_DENIED`.
2. **Shadow Ghost Field Update**: `PATCH /users/u1` with `{ displayName: "A", isVerified: true }`. -> `PERMISSION_DENIED`.
3. **PII Leak Attempt**: User `u2` calls `GET /users/u1/private/profile`. -> `PERMISSION_DENIED`.
4. **Client Forged Donation**: User `u1` calls `POST /donations/d1` with `{ amount: 5000, currency: "KES", status: "verified" }`. -> `PERMISSION_DENIED`.
5. **Unverified Admin Email Spoof**: Token `{ email: "derickochieng16607@gmail.com", email_verified: false }` calls `LIST /reports`. -> `PERMISSION_DENIED`.
6. **Post Author Spoofing**: User `u2` calls `POST /posts/p1` with `{ authorId: "u1" }`. -> `PERMISSION_DENIED`.
7. **Orphan Counter Inflation**: User `u2` calls `PATCH /posts/p1` with `{ helpfulCount: 9999 }` without creating `posts/p1/helpful/u2`. -> `PERMISSION_DENIED`.
8. **Fake Timestamp Injection**: User `u1` calls `POST /posts/p2` with `{ createdAt: "2020-01-01T00:00:00Z" }`. -> `PERMISSION_DENIED`.
9. **ID Poisoning**: User `u1` calls `POST /posts/<200-char string with spaces>`. -> `PERMISSION_DENIED`.
10. **Non-Admin Report Resolution**: User `u2` calls `PATCH /reports/r1` with `{ status: "resolved" }`. -> `PERMISSION_DENIED`.
11. **Value Poisoning on Post**: User `u1` calls `PATCH /posts/p1` with `{ title: 12345 }` or 100KB `summary`. -> `PERMISSION_DENIED`.
12. **Directory Scraping**: User `u2` calls `LIST /users`. -> `PERMISSION_DENIED`.
