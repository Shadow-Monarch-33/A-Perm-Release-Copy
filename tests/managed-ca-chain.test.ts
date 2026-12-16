import { X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inspectCaChain, inspectPeerCaChain } from "../scripts/managed-ca-chain.mjs";

// Synthetic certificate fixtures only. Test private keys were not retained.
const pem = (name: string) => readFileSync(new URL(`./fixtures/managed-ca/${name}.crt`, import.meta.url), "utf8");
const cert = (name: string) => new X509Certificate(pem(name));

describe("managed certificate chain sign-off", () => {
  it("excludes a P-256 site leaf and completes a P-384 issuer path with the local root", () => {
    const leaf = cert("leaf-good");
    const intermediate = cert("intermediate-p384");
    expect(leaf.publicKey.asymmetricKeyDetails?.namedCurve).toBe("prime256v1");
    expect(leaf.ca).toBe(false);
    expect(inspectCaChain(leaf, [pem("root-p384")], node => node === leaf ? intermediate : undefined))
      .toEqual({ status: "clear" });
  });

  it("flags a verified P-256 intermediate and a trusted P-256 root independently", () => {
    const ca = cert("intermediate-p256");
    expect(inspectCaChain(cert("leaf-p256-intermediate"), [pem("root-p384")], () => ca))
      .toEqual({ status: "p256", fingerprint: ca.fingerprint256 });
    expect(inspectCaChain(cert("leaf-p256-root"), [pem("root-p256")]))
      .toEqual({ status: "p256", fingerprint: cert("root-p256").fingerprint256 });
  });

  it("does not trust a missing issuer, a same-name but wrong root, or an unrelated presented CA", () => {
    const leaf = cert("leaf-good");
    const intermediate = cert("intermediate-p384");
    expect(cert("root-p384").subject).toBe(cert("root-same-name").subject);
    expect(inspectCaChain(leaf, [pem("root-p384")])).toEqual({ status: "inconclusive" });
    expect(inspectCaChain(leaf, [pem("root-same-name")], node => node === leaf ? intermediate : undefined))
      .toEqual({ status: "inconclusive" });
    expect(inspectCaChain(leaf, [pem("root-p384")], () => cert("intermediate-p256")))
      .toEqual({ status: "inconclusive" });
  });

  it("reads DER from a detailed Node peer chain, including a root self-link", () => {
    const root = { raw: cert("root-p384").raw } as { raw: Buffer; issuerCertificate?: unknown };
    root.issuerCertificate = root;
    const intermediate = { raw: cert("intermediate-p384").raw, issuerCertificate: root };
    const leaf = { raw: cert("leaf-good").raw, issuerCertificate: intermediate };
    expect(inspectPeerCaChain(leaf, [pem("root-p384")])).toEqual({ status: "clear" });
    expect(inspectPeerCaChain(leaf, [])).toEqual({ status: "inconclusive" });
  });
});
