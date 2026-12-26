# CODE ARENA Security Specification

## Data Invariants
1. User profiles (`/users/{userId}`) contain email PII and are strictly readable only by their verified owner (`request.auth.uid == userId`). Blanket list queries are denied.
2. Public leaderboard entries (`/leaderboard/{userId}`) contain zero PII (no email/phone) and can only be created/updated by the matching verified owner.
3. Completed hackathon sessions and submissions are stored under `/users/{userId}/sessions` and `/users/{userId}/submissions`, must reference an existing parent user document, are immutable once created, and enforce `resource.data.userId == request.auth.uid` on list queries.
4. All timestamps (`createdAt`, `updatedAt`, `completedAt`) must equal `request.time`.
5. All IDs match `^[a-zA-Z0-9_\-]+$` (1..128 chars) and all numeric/string fields enforce strict range and length bounds.

## Dirty Dozen Payloads (All Rejected with PERMISSION_DENIED)
1. Shadow field on user create: `{ ...validUser, isAdmin: true }`
2. Identity spoof on leaderboard create: `{ ...validEntry, userId: "other-user-uid" }`
3. Reading another user's private profile: `GET /users/victim-uid`
4. Listing `/users` collection to scrape emails: `LIST /users`
5. Spoofed client timestamp on submission: `{ ...validSub, createdAt: "2020-01-01T00:00:00Z" }`
6. Oversized code payload (>20KB): `{ ...validSub, code: "a".repeat(25000) }`
7. Out-of-range accuracy score: `{ ...validEntry, highestAccuracy: 150 }`
8. Mutating an immutable session: `UPDATE /users/uid/sessions/sid`
9. Deleting a leaderboard entry: `DELETE /leaderboard/uid`
10. Unverified email write attempt (`email_verified: false`)
11. Poisoned document ID with invalid characters: `GET /users/abc$../def`
12. Mutating immutable `createdAt` or `userId` on user profile update
