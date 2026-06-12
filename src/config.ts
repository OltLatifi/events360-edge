import * as BunnySDK from "@bunny.net/edgescript-sdk";

export type EdgeConfig = {
  uploadTokenSecret: string;
  storageZone: string;
  storageAccessKey: string;
  storageRegion: string;
  storageBaseDir: string;
  uploadPathPrefix: string;
  corsAllowedOrigins: string[];
};

function readEnv(key: string): string {
  const fromBunny = BunnySDK.environment.get(key);
  if (fromBunny?.trim()) return fromBunny.trim();

  if (typeof Deno !== "undefined") {
    const fromDeno = Deno.env.get(key);
    if (fromDeno?.trim()) return fromDeno.trim();
  }

  return "";
}

function requireEnv(key: string): string {
  const value = readEnv(key);
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

export function loadConfig(): EdgeConfig {
  const uploadPathPrefix = readEnv("UPLOAD_PATH_PREFIX") || "/storage";
  const normalizedPrefix = uploadPathPrefix.endsWith("/")
    ? uploadPathPrefix.slice(0, -1)
    : uploadPathPrefix;

  let storageBaseDir = readEnv("STORAGE_BASE_DIR");
  if (storageBaseDir && !storageBaseDir.endsWith("/")) {
    storageBaseDir += "/";
  }

  return {
    uploadTokenSecret: requireEnv("UPLOAD_TOKEN_SECRET"),
    storageZone: requireEnv("STORAGE_ZONE"),
    storageAccessKey: requireEnv("STORAGE_ACCESS_KEY"),
    storageRegion: readEnv("STORAGE_REGION") || "de",
    storageBaseDir,
    uploadPathPrefix: normalizedPrefix,
    corsAllowedOrigins: readEnv("CORS_ALLOWED_ORIGINS")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}
