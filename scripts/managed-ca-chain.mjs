import { X509Certificate } from "node:crypto";

const p256 = new Set(["prime256v1", "secp256r1", "p-256"]);
const inconclusive = { status: "inconclusive" };

function issuedBy(certificate, issuer) {
  return issuer.ca && certificate.checkIssued(issuer) && certificate.verify(issuer.publicKey);
}

/**
 * Inspect the issuer path observed by Node after it has authenticated HTTPS.
 * This is a CA-key inventory, not a browser certificate verifier. Never
 * follow AIA URLs or guess between several local issuer certificates.
 */
export function inspectCaChain(leaf, trustedCertificates, linkedIssuer = (certificate) => certificate.issuerCertificate) {
  try {
    if (!leaf) return inconclusive;
    const anchors = new Map(trustedCertificates.map(pem => {
      const cert = new X509Certificate(pem);
      return [cert.fingerprint256, cert];
    }));
    const seen = new Set();
    let certificate = leaf;
    for (let depth = 0; depth < 16; depth++) {
      const fingerprint = certificate.fingerprint256;
      if (seen.has(fingerprint)) return inconclusive;
      seen.add(fingerprint);

      // The site's leaf key is not subject to this CA restriction.
      if (depth > 0) {
        if (!certificate.ca) return inconclusive;
        const key = certificate.publicKey;
        if (!key.asymmetricKeyType) return inconclusive;
        if (key.asymmetricKeyType === "ec") {
          const curve = key.asymmetricKeyDetails?.namedCurve?.toLowerCase();
          if (!curve) return inconclusive;
          if (p256.has(curve)) return { status: "p256", fingerprint };
        }
        if (anchors.has(fingerprint)) return { status: "clear" };
      }

      const observed = linkedIssuer(certificate);
      if (observed) {
        if (!issuedBy(certificate, observed)) return inconclusive;
        certificate = observed;
      } else {
        // Servers normally omit the root; match one local trust-store issuer
        // by metadata AND signature, not just its subject name.
        const matches = [...anchors.values()].filter(candidate => !seen.has(candidate.fingerprint256) && issuedBy(certificate, candidate));
        if (matches.length !== 1) return inconclusive;
        certificate = matches[0];
      }
    }
    return inconclusive;
  } catch {
    return inconclusive;
  }
}

/** Node's getPeerCertificate(true) exposes linked certificates as DER. */
export function inspectPeerCaChain(peer, trustedCertificates) {
  try {
    const chain = new Map();
    const links = new Map();
    let previous;
    let next = peer;
    while (next?.raw && chain.size < 16) {
      const certificate = new X509Certificate(next.raw);
      const fingerprint = certificate.fingerprint256;
      if (chain.has(fingerprint)) break; // OpenSSL can link a root to itself.
      chain.set(fingerprint, certificate);
      if (previous) links.set(previous.fingerprint256, certificate);
      previous = certificate;
      next = next.issuerCertificate;
    }
    return inspectCaChain(chain.values().next().value, trustedCertificates, cert => links.get(cert.fingerprint256));
  } catch {
    return inconclusive;
  }
}
