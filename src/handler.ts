import type { EdgeConfig } from "./config.ts";
import { corsHeaders, jsonResponse } from "./cors.ts";
import { verifyUploadToken } from "./jwt.ts";
import { putToBunnyStorage } from "./storage.ts";

function extractStoragePath(
  pathname: string,
  prefix: string,
): string | null {
  if (!pathname.startsWith(prefix + "/") && pathname !== prefix) {
    return null;
  }
  const rest =
    pathname.length === prefix.length ? "" : pathname.slice(prefix.length + 1);
  if (!rest || rest.includes("..")) return null;
  return rest;
}

function bearerToken(req: Request): string | null {
  const header = req.headers.get("Authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() ?? null;
}

export async function handleRequest(
  req: Request,
  config: EdgeConfig,
): Promise<Response> {
  const origin = req.headers.get("Origin");

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(config, origin) });
  }

  if (req.method !== "PUT") {
    return jsonResponse(config, 405, { detail: "Method not allowed" }, origin);
  }

  const url = new URL(req.url);
  const storagePath = extractStoragePath(url.pathname, config.uploadPathPrefix);
  if (!storagePath) {
    return jsonResponse(config, 404, { detail: "Not found" }, origin);
  }

  const token = bearerToken(req);
  if (!token) {
    return jsonResponse(config, 401, { detail: "Missing upload token" }, origin);
  }

  let claims;
  try {
    claims = await verifyUploadToken(token, config.uploadTokenSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid token";
    const status = message === "Token expired" ? 401 : 403;
    return jsonResponse(config, status, { detail: message }, origin);
  }

  if (claims.path !== storagePath) {
    return jsonResponse(config, 403, { detail: "Path does not match token" }, origin);
  }

  const requestContentType = (req.headers.get("Content-Type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  const expectedContentType = (claims.ct ?? "").toLowerCase();
  if (!requestContentType || requestContentType !== expectedContentType) {
    return jsonResponse(
      config,
      403,
      { detail: "Content-Type does not match token" },
      origin,
    );
  }

  const contentLengthHeader = req.headers.get("Content-Length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (!Number.isFinite(contentLength) || contentLength < 0) {
      return jsonResponse(config, 400, { detail: "Invalid Content-Length" }, origin);
    }
    if (contentLength > claims.size) {
      return jsonResponse(config, 413, { detail: "File too large" }, origin);
    }
  }

  const body = await req.arrayBuffer();
  if (body.byteLength === 0) {
    return jsonResponse(config, 400, { detail: "Empty body" }, origin);
  }
  if (body.byteLength > claims.size) {
    return jsonResponse(config, 413, { detail: "File too large" }, origin);
  }

  const upstream = await putToBunnyStorage(
    config,
    storagePath,
    expectedContentType,
    body,
  );

  if (!upstream.ok) {
    const text = await upstream.text();
    console.error(
      "[guest-video-upload] Bunny PUT failed",
      upstream.status,
      text.slice(0, 500),
    );
    return jsonResponse(config, 502, { detail: "Storage upload failed" }, origin);
  }

  return jsonResponse(
    config,
    201,
    { upload_id: claims.upload_id, path: storagePath },
    origin,
  );
}
