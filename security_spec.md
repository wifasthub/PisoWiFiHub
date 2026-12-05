# Security Specification & Payload-First TDD — PisoWiFiHub PH

## 1. Data Invariants

1. **Product Visibility & Integrity**: Public visitors may only `get` or `list` products where `published == true`. Only verified active administrators (`isAdmin()`) may create, update (except atomic `+1` click increment), or delete products. All affiliate URLs must start with `https://` and match approved merchant domains at redirect time.
2. **Authoritative Admin RBAC**: Admin access is never derived from client-supplied profile `role` strings or unverified emails. `isAdmin()` requires `request.auth != null`, `request.auth.token.email_verified == true`, and either the bootstrapped owner email (`wifasthub@gmail.com`) or an active document in `/admins/{uid}` (`active == true`).
3. **PII Isolation**: `/users/{uid}`, `/newsletterSubscribers/{id}`, `/contactMessages/{id}`, `/clicks/{id}`, and `/adminLogs/{id}` are never readable by general public visitors. Users can only read their own `/users/{uid}` document and cannot escalate `role` or `status`.
4. **Click Tracking Abuse Prevention**: Public visitors can only `create` a click event referencing an existing published product (`exists(/databases/$(database)/documents/products/$(productId))` and `published == true`) with server timestamp `createdAt == request.time`, strict field allowlist, and bounded string lengths. Atomic `clickCount` increments on `/products/{productId}` are strictly restricted to `+1` (`incoming().clickCount == existing().clickCount + 1`) on `clickCount` only.
5. **Immutable Audit Trail**: `/adminLogs/{logId}` may only be created by verified admins with `actorUid == request.auth.uid` and `createdAt == request.time`, and cannot be updated or deleted.
6. **Anonymous Visitor Presence Isolation**: `/visitorSessions/{sessionId}` stores only non-PII session telemetry (`sessionId`, route path, page title, device category, referrer host, status, bounded `pageViews`, and server timestamps). Only verified admins (`isAdmin()`) can `get`, `list`, or `delete` sessions; public visitors can only create their own session (`pageViews == 1`, `enteredAt == request.time`) and update heartbeat/navigation fields without modifying `enteredAt` or `sessionId`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unverified Admin Email Spoof**: User with `email: 'wifasthub@gmail.com'`, `email_verified: false` attempts `create` on `/products/p1` -> `PERMISSION_DENIED`.
2. **Self-Assigned Admin Escalation on User Signup**: Authenticated user creates `/users/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
3. **Profile Role Escalation Update**: Existing user updates `/users/{uid}` changing `role` from `'customer'` to `'admin'` -> `PERMISSION_DENIED`.
4. **Ghost Field Injection on Product Create**: Attacker or rogue client includes `{ ..., isSystemVerified: true }` in `/products/p1` -> `PERMISSION_DENIED` (`hasOnly` check).
5. **Invalid Document ID Poisoning**: Request attempts `/products/../../etc/passwd` or 500-char ID -> `PERMISSION_DENIED` (`isValidId`).
6. **Draft Product Enumeration**: Unauthenticated user queries `/products` without `where('published', '==', true)` -> `PERMISSION_DENIED` (query-enforced `allow list`).
7. **Arbitrary Affiliate Link Scheme (`javascript:`)**: Product create/update with `affiliateUrl: "javascript:alert(1)"` -> `PERMISSION_DENIED` (`matches('^https://.*')`).
8. **Click Count Tampering**: Visitor updates `/products/p1` setting `clickCount: 999999` or modifying `affiliateUrl` in the same write -> `PERMISSION_DENIED`.
9. **Orphan Click Injection**: Visitor creates `/clicks/c1` referencing non-existent `productId: "fake_id"` -> `PERMISSION_DENIED` (`exists()` check).
10. **PII Scraping on Subscribers / Messages / Visitor Sessions**: Non-admin user attempts `list` on `/newsletterSubscribers`, `/contactMessages`, or `/visitorSessions` -> `PERMISSION_DENIED`.
11. **Timestamp Backdating**: Client submits `/newsletterSubscribers/s1` or `/visitorSessions/vis_12345678` with backdated `createdAt`/`enteredAt` -> `PERMISSION_DENIED` (`== request.time`).
12. **Admin Log Tampering**: Even an admin attempts `delete` or `update` on `/adminLogs/log1` -> `PERMISSION_DENIED`.

