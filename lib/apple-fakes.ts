/**
 * Test doubles for the App Store server (lib/apple-billing.ts,
 * lib/apple-siwa.ts), used by lib/apple-*.test.ts only.
 *
 * `testChain()` makes a certificate chain shaped like Apple's: a root, an
 * intermediate carrying Apple's intermediate marker (1.2.840.113635.100.6.2.1)
 * and a leaf carrying the App Store signing marker
 * (1.2.840.113635.100.6.11.1), each with a fresh P-256 key, so Apple's own
 * SignedDataVerifier accepts what `signJws` signs with it when it trusts
 * that root, and refuses it when it trusts Apple's. Nothing is kept on
 * disk and no key is committed. The certificates are made with jsrsasign,
 * which Apple's library already depends on (package-lock.json).
 *
 * `appleData` builds the payloads StoreKit and App Store Server
 * Notifications sign: a transaction, renewal info and a notification, with
 * Apple's field names.
 *
 * Nothing here touches a network.
 */

import { generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import { KJUR } from "jsrsasign";
import type { AppleApi } from "./apple-billing";
import { APPLE_APP_APPLE_ID, APPLE_BUNDLE_ID, APPLE_PREMIUM_PRODUCT } from "./apple-plan";

export interface TestChain {
  root: Buffer;
  intermediate: Buffer;
  leaf: Buffer;
  leafKey: KeyObject;
}

const INTERMEDIATE_MARKER = "1.2.840.113635.100.6.2.1";
const LEAF_MARKER = "1.2.840.113635.100.6.11.1";

function keyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  return {
    publicPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
    privatePem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    privateKey,
  };
}

function certificate(opts: {
  serial: number;
  subject: string;
  issuer: string;
  publicPem: string;
  issuerKeyPem: string;
  ca: boolean;
  marker?: string;
}): Buffer {
  const ext: Record<string, unknown>[] = [];
  if (opts.ca) ext.push({ extname: "basicConstraints", cA: true, critical: true });
  // The marker's value is ASN.1 NULL, as on Apple's certificates.
  if (opts.marker) ext.push({ extname: opts.marker, extn: "0500" });
  const params = {
    version: 3,
    serial: { int: opts.serial },
    issuer: { str: opts.issuer },
    subject: { str: opts.subject },
    notbefore: "20250101000000Z",
    notafter: "20450101000000Z",
    sbjpubkey: opts.publicPem,
    ext,
    sigalg: "SHA256withECDSA",
    cakey: opts.issuerKeyPem,
  };
  const cert = new KJUR.asn1.x509.Certificate(params as unknown as KJUR.asn1.x509.X509CertificateParams);
  return Buffer.from(cert.getEncodedHex(), "hex");
}

/** A root, an intermediate and a leaf, shaped like the App Store's. */
export function testChain(): TestChain {
  const r = keyPair();
  const i = keyPair();
  const l = keyPair();
  const root = certificate({
    serial: 1,
    subject: "/CN=Ethos Test Root",
    issuer: "/CN=Ethos Test Root",
    publicPem: r.publicPem,
    issuerKeyPem: r.privatePem,
    ca: true,
  });
  const intermediate = certificate({
    serial: 2,
    subject: "/CN=Ethos Test Intermediate",
    issuer: "/CN=Ethos Test Root",
    publicPem: i.publicPem,
    issuerKeyPem: r.privatePem,
    ca: true,
    marker: INTERMEDIATE_MARKER,
  });
  const leaf = certificate({
    serial: 3,
    subject: "/CN=Ethos Test Leaf",
    issuer: "/CN=Ethos Test Intermediate",
    publicPem: l.publicPem,
    issuerKeyPem: i.privatePem,
    ca: false,
    marker: LEAF_MARKER,
  });
  return { root, intermediate, leaf, leafKey: l.privateKey };
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

/** A JWS as the App Store signs one: ES256, the chain in `x5c`. */
export function signJws(chain: TestChain, payload: object): string {
  const header = {
    alg: "ES256",
    x5c: [chain.leaf, chain.intermediate, chain.root].map((d) => d.toString("base64")),
  };
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const signature = sign("sha256", Buffer.from(input), { key: chain.leafKey, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(signature)}`;
}

const DAY = 86_400_000;

export interface TransactionShape {
  originalTransactionId?: string;
  transactionId?: string;
  appAccountToken?: string | null;
  environment?: "Production" | "Sandbox";
  /** When Apple signed it (ms). */
  signedDate: number;
  purchaseDate?: number;
  expiresDate?: number;
  revocationDate?: number;
  productId?: string;
  type?: string;
  bundleId?: string;
  /** Apple's `transactionReason`: PURCHASE (the default) or RENEWAL. */
  transactionReason?: "PURCHASE" | "RENEWAL";
  /**
   * An offer on it (paywall v2): `freeTrial` is the introductory free
   * trial as Apple signs one (offerType 1, FREE_TRIAL, price 0, a week
   * long unless `offerPeriod` says otherwise); or Apple's fields as given.
   */
  freeTrial?: boolean;
  offerType?: number;
  offerDiscountType?: string;
  offerPeriod?: string;
  /** Milliunits; 12990 (A$12.99) unless an offer sets it. */
  price?: number;
}

/** A transaction's payload (JWSTransactionDecodedPayload), a month long from `purchaseDate` (a free trial's a week). */
export function transaction(t: TransactionShape): Record<string, unknown> {
  const purchase = t.purchaseDate ?? t.signedDate;
  const out: Record<string, unknown> = {
    transactionId: t.transactionId ?? t.originalTransactionId ?? "2000000001",
    originalTransactionId: t.originalTransactionId ?? "2000000001",
    webOrderLineItemId: "1000000001",
    bundleId: t.bundleId ?? APPLE_BUNDLE_ID,
    productId: t.productId ?? APPLE_PREMIUM_PRODUCT,
    subscriptionGroupIdentifier: "21000001",
    purchaseDate: purchase,
    originalPurchaseDate: purchase,
    expiresDate: t.expiresDate ?? purchase + 30 * DAY,
    quantity: 1,
    type: t.type ?? "Auto-Renewable Subscription",
    inAppOwnershipType: "PURCHASED",
    signedDate: t.signedDate,
    environment: t.environment ?? "Sandbox",
    transactionReason: t.transactionReason ?? "PURCHASE",
    storefront: "AUS",
    storefrontId: "143460",
    price: t.price ?? (t.freeTrial ? 0 : 12990),
    currency: "AUD",
  };
  if (t.freeTrial) {
    out.offerType = 1;
    out.offerDiscountType = "FREE_TRIAL";
    out.offerPeriod = "P1W";
    if (t.expiresDate === undefined) out.expiresDate = purchase + 7 * DAY;
  }
  if (t.offerType !== undefined) out.offerType = t.offerType;
  if (t.offerDiscountType !== undefined) out.offerDiscountType = t.offerDiscountType;
  if (t.offerPeriod !== undefined) out.offerPeriod = t.offerPeriod;
  if (t.appAccountToken) out.appAccountToken = t.appAccountToken;
  if (t.revocationDate !== undefined) {
    out.revocationDate = t.revocationDate;
    out.revocationReason = 0;
  }
  return out;
}

export interface RenewalShape {
  originalTransactionId?: string;
  environment?: "Production" | "Sandbox";
  signedDate: number;
  autoRenew?: boolean;
  billingRetry?: boolean;
  gracePeriodExpiresDate?: number;
}

/** Renewal info's payload (JWSRenewalInfoDecodedPayload). */
export function renewal(r: RenewalShape): Record<string, unknown> {
  const out: Record<string, unknown> = {
    originalTransactionId: r.originalTransactionId ?? "2000000001",
    autoRenewProductId: APPLE_PREMIUM_PRODUCT,
    productId: APPLE_PREMIUM_PRODUCT,
    autoRenewStatus: r.autoRenew === false ? 0 : 1,
    signedDate: r.signedDate,
    environment: r.environment ?? "Sandbox",
    isInBillingRetryPeriod: r.billingRetry === true,
  };
  if (r.gracePeriodExpiresDate !== undefined) out.gracePeriodExpiresDate = r.gracePeriodExpiresDate;
  return out;
}

/** A V2 notification's payload (ResponseBodyV2DecodedPayload), its data signed with the same chain. */
export function notification(
  chain: TestChain,
  n: {
    type: string;
    subtype?: string;
    signedDate: number;
    environment?: "Production" | "Sandbox";
    transaction?: Record<string, unknown>;
    renewal?: Record<string, unknown>;
    status?: number;
    uuid?: string;
    appAppleId?: number | null;
  }
): Record<string, unknown> {
  const environment = n.environment ?? "Sandbox";
  const data: Record<string, unknown> = {
    bundleId: APPLE_BUNDLE_ID,
    bundleVersion: "7",
    environment,
  };
  // Production carries the app's Apple ID; the sandbox may not.
  const appAppleId = n.appAppleId === undefined ? APPLE_APP_APPLE_ID : n.appAppleId;
  if (appAppleId !== null) data.appAppleId = appAppleId;
  if (n.transaction) data.signedTransactionInfo = signJws(chain, n.transaction);
  if (n.renewal) data.signedRenewalInfo = signJws(chain, n.renewal);
  if (n.status !== undefined) data.status = n.status;
  const out: Record<string, unknown> = {
    notificationType: n.type,
    notificationUUID: n.uuid ?? "6f3b1e2a-1c2d-4e5f-8a9b-0c1d2e3f4a5b",
    data,
    version: "2.0",
    signedDate: n.signedDate,
  };
  if (n.subtype) out.subtype = n.subtype;
  return out;
}

/** The App Store Server API, in memory: what `latest` answers, and every call it heard. */
export function fakeApi(): AppleApi & {
  calls: { op: string; args: unknown[] }[];
  answer: Map<string, { transaction: string | null; renewal: string | null }>;
  failSetToken: boolean;
} {
  const calls: { op: string; args: unknown[] }[] = [];
  const answer = new Map<string, { transaction: string | null; renewal: string | null }>();
  const api = {
    calls,
    answer,
    failSetToken: false,
    async latest(originalTransactionId: string) {
      calls.push({ op: "latest", args: [originalTransactionId] });
      return answer.get(originalTransactionId) ?? { transaction: null, renewal: null };
    },
    async setAppAccountToken(originalTransactionId: string, accountId: string) {
      calls.push({ op: "setAppAccountToken", args: [originalTransactionId, accountId] });
      if (api.failSetToken) throw new Error("Apple said no");
    },
  };
  return api;
}
