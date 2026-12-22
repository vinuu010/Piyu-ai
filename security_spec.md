# ZOYA AI Firestore Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`memories`, `notes`, `tasks`, `reminders`, `messages`) is strictly private to `userId == request.auth.uid`.
2. Every write requires an authenticated, email-verified user (`request.auth != null && request.auth.token.email_verified == true`).
3. `ownerId` inside every document must match both `request.auth.uid` and the path wildcard `userId`, and is immutable on update.
4. `createdAt` must equal `request.time` on create and is immutable on update. `updatedAt` must equal `request.time` on create and update.
5. No shadow fields or arbitrary types are allowed: every create uses `hasAll` + `hasOnly` and every update uses `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`.
6. Once a reminder transitions to `status == 'completed'`, it is terminally locked against further updates (it may still be deleted by the owner for data deletion compliance).
7. Every document ID path variable is validated via `isValidId()`.
8. Every string has an explicit `.size()` upper bound matching `firebase-blueprint.json`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated read** on `/users/alice/notes/note1` -> DENIED
2. **Cross-user get** as `bob` on `/users/alice/memories/mem1` -> DENIED
3. **Cross-user list** as `bob` on `/users/alice/tasks` -> DENIED
4. **Unverified email write** (`email_verified: false`) creating `/users/alice/notes/note1` -> DENIED
5. **Identity spoofing** creating `/users/alice/tasks/t1` with `ownerId: "bob"` -> DENIED
6. **Shadow field injection** creating `/users/alice/memories/m1` with extra `isAdmin: true` -> DENIED
7. **Timestamp forgery** creating `/users/alice/notes/n1` with client `createdAt` != `request.time` -> DENIED
8. **Immutable field mutation** updating `/users/alice/tasks/t1` changing `ownerId` or `createdAt` -> DENIED
9. **Oversized string poisoning** creating `/users/alice/notes/n2` with `body` length > 4000 -> DENIED
10. **Invalid enum injection** updating `/users/alice` with `voiceName: "EvilVoice"` -> DENIED
11. **Terminal state bypass** updating `/users/alice/reminders/r1` when `existing().status == "completed"` -> DENIED
12. **ID poisoning** creating `/users/alice/notes/<invalid/spaces/129+chars>` -> DENIED
