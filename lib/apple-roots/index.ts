/**
 * Apple's root certificate for the App Store's signed data (plan S,
 * design.md A5).
 *
 * Every transaction, renewal and notification the App Store signs carries
 * its chain in the JWS header: Apple's leaf, the Worldwide Developer
 * Relations intermediate, and Apple Root CA - G3. The verifier
 * (lib/apple-billing.ts) trusts only the root here, so a chain that ends
 * anywhere else is refused.
 *
 * `AppleRootCA-G3.cer` beside this file is the certificate exactly as
 * https://www.apple.com/certificateauthority/AppleRootCA-G3.cer serves it
 * (downloaded 14 Dec 2026). Its bytes are written out below as well, so a
 * serverless bundle never has to find a file on disk at run time;
 * lib/apple-billing.test.ts holds the two equal, and holds the SHA-256
 * fingerprint Apple publishes for it. It is valid to 30 Apr 2039. The
 * other Apple roots (G2, Apple Inc.) sign nothing the App Store sends, so
 * they are not trusted here.
 */

/** Apple Root CA - G3, DER, base64. */
export const APPLE_ROOT_CA_G3 =
  "MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9v" +
  "dCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UE" +
  "CgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2" +
  "WjBnMRswGQYDVQQDDBJBcHBsZSBSb290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmlj" +
  "YXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqG" +
  "SM49AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtfTjjTuxxE" +
  "tX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517IDvYuVTZXpmkOlEKMaNC" +
  "MEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySrMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0P" +
  "AQH/BAQDAgEGMAoGCCqGSM49BAMDA2gAMGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3m" +
  "eoyhpmvOwgPUnPWTxnS4at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkL" +
  "F1vLUagM6BgD56KyKA==";
/**
 * SHA-256 of the root's DER, as Apple lists it on
 * apple.com/certificateauthority ("Apple Root CA - G3").
 */
export const APPLE_ROOT_CA_G3_SHA256 =
  "63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179";

/** The roots the verifier trusts, as DER. */
export function appleRootCertificates(): Buffer[] {
  return [Buffer.from(APPLE_ROOT_CA_G3, "base64")];
}
