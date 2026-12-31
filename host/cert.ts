import forge from "node-forge";
import fs from "node:fs";
import os from "node:os";
import { randomBytes } from "node:crypto";
export const ip =
  process.env.DESK_IP ||
  Object.entries(os.networkInterfaces())
    .find(([k]) => /wi-fi/i.test(k))?.[1]
    ?.find((a) => a.family === "IPv4")?.address ||
  "127.0.0.1";
fs.mkdirSync("data", { recursive: true });
const { pki } = forge;
function issue(host: string, ca?: any) {
  const keys = pki.rsa.generateKeyPair(2048),
    cert = pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = "01" + randomBytes(12).toString("hex");
  cert.validity.notBefore = new Date(Date.now() - 86400000);
  cert.validity.notAfter = new Date(Date.now() + 86400000 * (ca ? 365 : 3650));
  cert.setSubject([{ name: "commonName", value: host }]);
  cert.setIssuer(ca ? ca.cert.subject.attributes : cert.subject.attributes);
  cert.setExtensions(
    ca
      ? [
          { name: "basicConstraints", cA: false },
          { name: "extKeyUsage", serverAuth: true },
          { name: "subjectAltName", altNames: [{ type: 7, ip: host }] },
        ]
      : [
          { name: "basicConstraints", cA: true },
          { name: "keyUsage", keyCertSign: true, cRLSign: true },
        ],
  );
  cert.sign(ca?.key || keys.privateKey, forge.md.sha256.create());
  return { cert, key: keys.privateKey };
}
if (!fs.existsSync("data/root.pem")) {
  const ca = issue("Pixel Desk Local");
  fs.writeFileSync("data/private.pem", pki.privateKeyToPem(ca.key));
  fs.writeFileSync("data/root.pem", pki.certificateToPem(ca.cert));
}
export const root = fs.readFileSync("data/root.pem", "utf8");
const leaf = issue(ip, {
  cert: pki.certificateFromPem(root),
  key: pki.privateKeyFromPem(fs.readFileSync("data/private.pem", "utf8")),
});
export const tls = {
  cert: pki.certificateToPem(leaf.cert),
  key: pki.privateKeyToPem(leaf.key),
};
