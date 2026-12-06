# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Every document in `users/{uid}` and `publicProfiles/{uid}` must match `request.auth.uid` on create, use verified email (`email_verified == true`), and non-admins can never self-assign `role: 'ADMIN'`.
2. PII (`email`, `className`, `birthDate`) in `users/{uid}` is strictly readable only by `isOwner(uid)` or `isAdmin()`.
3. Every `subCategories/{subId}` and `posts/{postId}` requires an existing parent `clubs/{clubId}` on create.
4. `posts/{postId}` creation enforces `authorUid == request.auth.uid`, `userId == request.auth.uid`, `likesCount == 0`, `commentCount == 0`, `createdAt == request.time`, and `updatedAt == request.time`.
5. `likesCount` and `commentCount` on `posts/{postId}` can only change in atomic batches synchronized with `/posts/{postId}/likes/{uid}` or `/posts/{postId}/comments/{commentId}` via `existsAfter` / `getAfter`.
6. All document IDs (`uid`, `clubId`, `subId`, `postId`, `commentId`) must match `^[a-zA-Z0-9_-]+$` and be <= 128 characters.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Post**: Verified user `userA` sends `posts/p1` with `authorUid: "userB"` -> Denied by `incoming().authorUid == request.auth.uid`.
2. **Privilege Escalation on User Create**: Verified non-admin user `userA` creates `users/userA` with `role: "ADMIN"` -> Denied by `isValidRoleForCaller(incoming().role)`.
3. **Privilege Escalation on User Update**: Verified user `userA` updates `users/userA` changing `role` from `"MEMBER"` to `"ADMIN"` -> Denied by `incoming().role == existing().role` and `affectedKeys().hasOnly(...)`.
4. **Shadow Field Injection**: User creates `posts/p1` with extra ghost field `isVerified: true` -> Denied by `data.keys().hasOnly(...)`.
5. **Email Spoofing**: Unverified token (`email_verified: false`) with email `quynhanh09ctt2@gmail.com` tries to create a club -> Denied by `isVerified()`.
6. **PII Leak (Non-owner Read)**: User `userA` calls `getDoc(doc(db, 'users', 'userB'))` -> Denied by `isOwner(uid) || isAdmin()`.
7. **PII Leak (List Scrape)**: Non-admin user calls `getDocs(collection(db, 'users'))` without scoping to `uid == request.auth.uid` -> Denied by `allow list`.
8. **Orphaned Post**: User creates `posts/p2` referencing non-existent `clubId: "ghost_club"` -> Denied by `exists(/databases/$(database)/documents/clubs/$(incoming().clubId))`.
9. **Non-Atomic Like Manipulation**: User updates `posts/p1` setting `likesCount: 999` without creating `/posts/p1/likes/{uid}` -> Denied by `incoming().likesCount == existing().likesCount + 1` and `existsAfter(...)`.
10. **Non-Atomic Comment Count Spoofing**: User updates `posts/p1` setting `commentCount: 50` without creating `/posts/p1/comments/{lastCommentId}` -> Denied by `existsAfter(...)` + `!exists(...)`.
11. **Resource Poisoning / ID Injection**: User creates `posts/` with 500-char ID or 100KB `title` -> Denied by `isValidId(postId)` and `data.title.size() <= 200`.
12. **Client Timestamp Tampering**: User creates `posts/p3` with backdated `createdAt: Timestamp(2020-01-01)` -> Denied by `incoming().createdAt == request.time`.
