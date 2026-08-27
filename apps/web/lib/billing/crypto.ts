import crypto from "node:crypto";

function keyFromEnv() {
  const raw = process.env.BILLING_ENCRYPTION_KEY;
  if (!raw || raw.length < 16) {
    throw new Error("Lipsește BILLING_ENCRYPTION_KEY. Rulează SETUP-WINDOWS.ps1 sau adaugă cheia în .env.local.");
  }
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptBillingSecrets(value: object) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", keyFromEnv(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function decryptBillingSecrets<T extends object>(ciphertext: string | null | undefined): T {
  if (!ciphertext) return {} as T;
  const [version, ivRaw, tagRaw, dataRaw] = ciphertext.split(".");
  if (version !== "v1" || !ivRaw || !tagRaw || !dataRaw) throw new Error("Credentialele de facturare salvate nu au un format valid.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", keyFromEnv(), Buffer.from(ivRaw, "base64url"));
  decipher.setAuthTag(Buffer.from(tagRaw, "base64url"));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataRaw, "base64url")), decipher.final()]).toString("utf8");
  return JSON.parse(decrypted) as T;
}
