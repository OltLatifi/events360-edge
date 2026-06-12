const TOKEN_TYPE = "guest_video_upload";

export type UploadClaims = {
  type: string;
  upload_id: string;
  slug: string;
  path: string;
  size: number;
  ct: string;
  exp: number;
};

function base64UrlDecode(input: string): Uint8Array {
  const padded = input + "=".repeat((4 - (input.length % 4)) % 4);
  const base64 = padded.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function verifyUploadToken(
  token: string,
  secret: string,
): Promise<UploadClaims> {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed token");

  const [headerPart, payloadPart, signaturePart] = parts;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );

  const signed = encoder.encode(`${headerPart}.${payloadPart}`);
  const signature = base64UrlDecode(signaturePart);
  const valid = await crypto.subtle.verify("HMAC", key, signature, signed);
  if (!valid) throw new Error("Invalid token signature");

  const payload = JSON.parse(
    new TextDecoder().decode(base64UrlDecode(payloadPart)),
  ) as UploadClaims;

  const now = Math.floor(Date.now() / 1000);
  if (!payload.exp || now >= payload.exp) throw new Error("Token expired");
  if (payload.type !== TOKEN_TYPE) throw new Error("Invalid token type");

  return payload;
}
