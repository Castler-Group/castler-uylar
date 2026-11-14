/**
 * Photo and plan addresses for the public site.
 *
 * The originals live on Sanity's CDN at full size and without any mark. The
 * site never hands those addresses out: every picture is requested through
 * /media/<token> (app/media/[token]/route.ts), which fetches the original,
 * caps its size and burns the Castler watermark into the pixels. The token
 * is the original address, encrypted — it can't be turned back into a
 * cdn.sanity.io link, and the route can't be used to proxy anything else.
 */
import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac } from "node:crypto";

const SANITY_IMAGES = "https://cdn.sanity.io/images/";

// MEDIA_SECRET if set; otherwise the admin session secret, so there is
// nothing new to configure. Changing it changes every picture address.
const secret =
  process.env.MEDIA_SECRET ||
  process.env.ADMIN_SESSION_SECRET ||
  `castler-media-${process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ?? ""}`;
if (process.env.NODE_ENV === "production" && !process.env.MEDIA_SECRET && !process.env.ADMIN_SESSION_SECRET) {
  console.warn("MEDIA_SECRET is not set — picture addresses are only lightly protected.");
}
const key = createHash("sha256").update(`media:${secret}`).digest();

/** cdn.sanity.io address → "/media/<token>". The same picture always gets the same token, so it caches. */
export function mediaUrl(sanityUrl: string): string {
  if (!sanityUrl.startsWith(SANITY_IMAGES)) return sanityUrl;
  const plain = Buffer.from(sanityUrl.slice(SANITY_IMAGES.length), "utf8");
  const iv = createHmac("sha256", key).update(plain).digest().subarray(0, 12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return `/media/${Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url")}`;
}

/** Token → the original cdn.sanity.io address, or null for anything we didn't issue. */
export function resolveMedia(token: string): string | null {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const plain = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    return SANITY_IMAGES + plain;
  } catch {
    return null;
  }
}
