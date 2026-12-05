/**
 * Payload-First Security Test Suite ("Dirty Dozen") for PisoWiFiHub PH
 * Documents adversarial payloads verified against firestore.rules.
 */
export interface AdversarialCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  auth: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const dirtyDozenCases: AdversarialCase[] = [
  {
    id: 1,
    name: 'Unverified admin email spoof on product creation',
    collectionPath: 'products/prod_spoof',
    operation: 'create',
    auth: { uid: 'attacker_1', email: 'wifasthub@gmail.com', email_verified: false },
    payload: { name: 'Spoofed Router', slug: 'spoofed-router', published: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isRootAdmin() requires request.auth.token.email_verified == true'
  },
  {
    id: 2,
    name: 'Self-assigned admin role on user registration',
    collectionPath: 'users/user_attacker',
    operation: 'create',
    auth: { uid: 'user_attacker', email: 'visitor@example.com', email_verified: true },
    payload: { uid: 'user_attacker', email: 'visitor@example.com', role: 'admin', status: 'active' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'users create requires incoming().role == "customer" for non-admins'
  },
  {
    id: 3,
    name: 'Privilege escalation update on user profile',
    collectionPath: 'users/user_attacker',
    operation: 'update',
    auth: { uid: 'user_attacker', email: 'visitor@example.com', email_verified: true },
    payload: { role: 'admin' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'users update restricts non-admins to affectedKeys().hasOnly(["displayName", "updatedAt"])'
  },
  {
    id: 4,
    name: 'Ghost field injection on product create',
    collectionPath: 'products/prod_ghost',
    operation: 'create',
    auth: { uid: 'admin_uid', email: 'wifasthub@gmail.com', email_verified: true },
    payload: { name: 'Ghost Product', isShadowVerified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isValidProduct enforces strict data.keys().hasOnly([...])'
  },
  {
    id: 5,
    name: 'Document ID poisoning with oversized or illegal characters',
    collectionPath: 'products/' + 'a'.repeat(200),
    operation: 'get',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(productId) rejects >128 chars or non-[a-zA-Z0-9_-]'
  },
  {
    id: 6,
    name: 'Unfiltered public list query attempting to enumerate draft products',
    collectionPath: 'products',
    operation: 'list',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if existing().published == true || isAdmin()'
  },
  {
    id: 7,
    name: 'Unsafe javascript: URL injection in affiliateUrl',
    collectionPath: 'products/prod_xss',
    operation: 'create',
    auth: { uid: 'admin_uid', email: 'wifasthub@gmail.com', email_verified: true },
    payload: { affiliateUrl: 'javascript:alert(document.cookie)' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isHttpsUrl(data.affiliateUrl) enforces ^https://.*'
  },
  {
    id: 8,
    name: 'Public visitor tampering clickCount beyond +1 or modifying price',
    collectionPath: 'products/prod_1',
    operation: 'update',
    auth: null,
    payload: { clickCount: 999999, discountedPrice: 1 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'affectedKeys().hasOnly(["clickCount"]) && incoming().clickCount == existing().clickCount + 1'
  },
  {
    id: 9,
    name: 'Orphan click injection against nonexistent productId',
    collectionPath: 'clicks/click_orphan',
    operation: 'create',
    auth: null,
    payload: { productId: 'nonexistent_id', platform: 'Shopee', merchantName: 'Test' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'exists(/databases/$(database)/documents/products/$(incoming().productId))'
  },
  {
    id: 10,
    name: 'PII scraping on newsletterSubscribers by non-admin',
    collectionPath: 'newsletterSubscribers',
    operation: 'list',
    auth: { uid: 'user_1', email: 'user@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'newsletterSubscribers allow list: if isAdmin()'
  },
  {
    id: 11,
    name: 'Timestamp backdating on contact message submission',
    collectionPath: 'contactMessages/msg_backdate',
    operation: 'create',
    auth: null,
    payload: { name: 'Tester', email: 't@example.com', subject: 'Hi', message: 'Hello world', status: 'new', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'contactMessages create enforces incoming().createdAt == request.time'
  },
  {
    id: 12,
    name: 'Admin log deletion or modification attempt',
    collectionPath: 'adminLogs/log_1',
    operation: 'delete',
    auth: { uid: 'admin_uid', email: 'wifasthub@gmail.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'adminLogs allow update, delete: if false'
  },
  {
    id: 13,
    name: 'Public visitor attempting to list active visitorSessions',
    collectionPath: 'visitorSessions',
    operation: 'list',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'visitorSessions allow list: if isAdmin()'
  },
  {
    id: 14,
    name: 'Visitor inflating pageViews beyond +1 in single update',
    collectionPath: 'visitorSessions/vis_12345678',
    operation: 'update',
    auth: null,
    payload: { pageViews: 9999 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'visitorSessions update enforces incoming().pageViews <= existing().pageViews + 1'
  }
];

