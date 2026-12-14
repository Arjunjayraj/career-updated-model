# CareerPilot AI Firestore Security Specification

## 1. Data Invariants
1. A `UserProfile` document at `/users/{userId}` can only be read or written by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. `list` queries on `/users` and `/users/{userId}/workspace` are unconditionally denied to prevent user enumeration or cross-account discovery.
3. `uid` and `createdAt` on `/users/{userId}` are immutable after creation, and `createdAt` / `updatedAt` must equal `request.time`.
4. Every string and list field enforces explicit type checks and strict volumetric `.size()` limits matching `firebase-blueprint.json`.
5. No client-supplied extra ("ghost") keys are permitted on `create` (`hasAll` + `hasOnly`) or `update` (`affectedKeys().hasOnly(...)`).
6. `/users/{userId}/workspace/{docId}` is restricted to `docId == 'current'` and strictly owned by `userId`.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: Anonymous client attempts `GET /users/uid_123`.
2. **Cross-User PII Read**: Authenticated `uid_A` attempts `GET /users/uid_B`.
3. **User Collection Enumeration**: Authenticated `uid_A` attempts `LIST /users`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts `CREATE /users/uid_A`.
5. **UID Spoofing on Create**: `uid_A` attempts `CREATE /users/uid_A` with `{ uid: "uid_B", ... }`.
6. **Shadow / Ghost Field Injection**: `uid_A` attempts `CREATE /users/uid_A` with `{ ..., isAdmin: true }`.
7. **Client-Forged Timestamp**: `uid_A` attempts `CREATE /users/uid_A` with `createdAt: "2020-01-01T00:00:00Z"`.
8. **Immutable Field Mutation**: `uid_A` attempts `UPDATE /users/uid_A` changing `createdAt` or `uid`.
9. **Denial-of-Wallet String Poisoning**: `uid_A` attempts `UPDATE /users/uid_A` with a 50KB `experienceSummary` string.
10. **Invalid Path ID Injection**: `uid_A` attempts `CREATE /users/uid_A/workspace/bad..id` or arbitrary docId `other`.
11. **Unbounded Workspace Array**: `uid_A` attempts `UPDATE /users/uid_A/workspace/current` with 100 items in `skills`.
12. **Profile Deletion Attempt**: `uid_A` attempts `DELETE /users/uid_A`.
