import * as BunnySDK from "@bunny.net/edgescript-sdk";
import { loadConfig } from "./src/config.ts";
import { handleRequest } from "./src/handler.ts";

let cachedConfig: ReturnType<typeof loadConfig> | null = null;

function getConfig() {
  if (!cachedConfig) {
    cachedConfig = loadConfig();
  }
  return cachedConfig;
}

console.log("Starting events360 guest video upload edge script...");

BunnySDK.net.http.serve({ port: 8080, hostname: "127.0.0.1" }, async (req) => {
  try {
    return await handleRequest(req, getConfig());
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server misconfigured";
    console.error("[guest-video-upload]", message);
    return new Response(JSON.stringify({ detail: "Server misconfigured" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
