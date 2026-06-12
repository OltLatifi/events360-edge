# events360-guest-video-upload-edge

Bunny Edge Script that accepts browser video uploads for [events360](https://github.com/your-org/events360-api). Validates a short-lived JWT from the API, then `PUT`s the file to Bunny Storage with the zone `AccessKey` (never exposed to the client).

This repo is **deployed separately** from the Django API. It has its own environment variables and does not read Railway / Django `.env` files.

## Architecture

```
Browser  --PUT + Bearer JWT-->  This edge script  --PUT + AccessKey-->  Bunny Storage
events360-api  (prepare / complete only; no file bytes through Railway)
```

1. API `POST /api/v1/event/{slug}/video/prepare` → `upload_url` + `upload_token`
2. Browser `PUT` to `upload_url`
3. API `POST /api/v1/event/{slug}/video/complete` → creates `Media`

## Environment variables (edge)

Set these on the **Bunny Edge Script** project (and locally in `.env` for dev).

| Edge variable | Required | Example |
|---------------|----------|---------|
| `UPLOAD_TOKEN_SECRET` | Yes | `openssl rand -hex 32` |
| `STORAGE_ZONE` | Yes | `events360` |
| `STORAGE_ACCESS_KEY` | Yes | Bunny storage zone password |
| `STORAGE_REGION` | No | `de` (default) |
| `STORAGE_BASE_DIR` | No | `` or `events360/` |
| `UPLOAD_PATH_PREFIX` | No | `/storage` |
| `CORS_ALLOWED_ORIGINS` | Yes | `https://events360.netlify.app,http://localhost:5173` |

See [`.env.example`](.env.example).

## Matching values on events360-api

Configure the API independently. Only **values** must align, not env file sharing.

| Edge (this repo) | API (`events360-api`) | Must match |
|------------------|----------------------|------------|
| `UPLOAD_TOKEN_SECRET` | `GUEST_VIDEO_UPLOAD_TOKEN_SECRET` | Same secret string |
| `STORAGE_ZONE` | `BUNNY_USERNAME` | Same storage zone |
| `STORAGE_ACCESS_KEY` | `BUNNY_PASSWORD` | Same access key |
| `STORAGE_REGION` | `BUNNY_REGION` | Same region (`de` → `storage.bunnycdn.com`) |
| `STORAGE_BASE_DIR` | `BUNNY_BASE_DIR` | Same prefix |
| `UPLOAD_PATH_PREFIX` | suffix of `BUNNY_UPLOAD_EDGE_URL` | e.g. `/storage` |

API-only (not used by this script):

```env
BUNNY_UPLOAD_EDGE_URL=https://upload.yourdomain.com/storage
BUNNY_HOSTNAME=https://your-cdn.b-cdn.net/
```

Generate a shared upload secret once and copy it to both deployments:

```bash
openssl rand -hex 32
```

**Do not** rely on Django `SECRET_KEY` on the edge — set `UPLOAD_TOKEN_SECRET` explicitly on both sides.

## Deploy to Bunny

1. Create a Bunny **Edge Script** and connect this repository (or paste `index.ts` + `src/`).
2. Set environment variables in the Bunny dashboard.
3. Attach the script to a Pull Zone hostname, e.g. `upload.yourdomain.com`.
4. Set on the API: `BUNNY_UPLOAD_EDGE_URL=https://upload.yourdomain.com/storage`

Upload URL shape:

```
https://upload.yourdomain.com/storage/partners/{partner_id}/{event_id}/media/{uuid}_{file}.mp4
```

## Local development

```bash
cp .env.example .env
# fill in values

npm install
npm start
```

Or with Deno (if your Bunny CLI uses it):

```bash
deno run --env --allow-net --allow-env index.ts
```

Test with a token from API prepare:

```bash
curl -X PUT "http://127.0.0.1:8080/storage/partners/1/2/media/test.mp4" \
  -H "Authorization: Bearer <upload_token>" \
  -H "Content-Type: video/mp4" \
  --data-binary @clip.mp4
```

## JWT contract

Tokens are HS256 JWTs issued by `events360-api` with `type: guest_video_upload` and claims: `upload_id`, `slug`, `path`, `size`, `ct`, `exp`.

Full contract: [events360-api `docs/bunny-direct-upload-edge.md`](https://github.com/your-org/events360-api/blob/main/docs/bunny-direct-upload-edge.md) (or your fork).

## License

Private — events360.
