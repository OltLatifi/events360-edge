import type { EdgeConfig } from "./config.ts";

function storageApiBase(region: string): string {
  if (region === "de") return "https://storage.bunnycdn.com";
  return `https://${region}.storage.bunnycdn.com`;
}

export function bunnyStoragePutUrl(
  config: EdgeConfig,
  storagePath: string,
): string {
  const normalizedPath = storagePath.replace(/^\/+/, "");
  return `${storageApiBase(config.storageRegion)}/${config.storageZone}/${config.storageBaseDir}${normalizedPath}`;
}

export async function putToBunnyStorage(
  config: EdgeConfig,
  storagePath: string,
  contentType: string,
  body: ArrayBuffer,
): Promise<Response> {
  const url = bunnyStoragePutUrl(config, storagePath);
  return fetch(url, {
    method: "PUT",
    headers: {
      AccessKey: config.storageAccessKey,
      "Content-Type": contentType,
    },
    body,
  });
}
