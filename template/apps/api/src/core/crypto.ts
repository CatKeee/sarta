import {
  createCipheriv,
  createDecipheriv,
  createHash,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from "node:crypto"
import { env } from "./env.ts"

/** Derives a separate key for each purpose */
export const deriveKey = (purpose: string) =>
  Buffer.from(hkdfSync("sha256", env.APP_SECRET, "app", purpose, 32))
const settingsKey = deriveKey("settings")

export function encrypt(text: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", settingsKey, iv)
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()])
  return `v1.${Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url")}`
}
export function decrypt(value: string): string {
  const data = Buffer.from(value.slice(3), "base64url")
  const decipher = createDecipheriv("aes-256-gcm", settingsKey, data.subarray(0, 12))
  decipher.setAuthTag(data.subarray(12, 28))
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8")
}
export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex")
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url")
export const safeEqual = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)))
