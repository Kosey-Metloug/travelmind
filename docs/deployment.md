# Deployment

TravelMind is a single container: Express serves the built React client and the
`/api/*` routes from the JSON artefacts in `data/processed/`. There is no
database, no background worker and no secret to configure.

Current free deployment: <https://travelmind-5vv1.onrender.com> (Render, Frankfurt).
The instance sleeps after inactivity; the first request wakes it.

## Local container check

```bash
docker build -t travelmind .
docker run --rm -p 4000:4000 -e PORT=4000 travelmind
```

Then open <http://localhost:4000> and check the health endpoint:

```bash
curl -s http://localhost:4000/api/health
```

The response must be JSON with `"status":"ok"` and the artefact counters. The
same check runs inside the image every 30 seconds (`HEALTHCHECK` in the
`Dockerfile`). `docker compose up --build` does the same with the settings in
`docker-compose.yml`.

## Render, free plan

[`render.yaml`](../render.yaml) declares one Docker web service:

| Setting | Value |
| --- | --- |
| Plan | `free` |
| Region | `frankfurt` |
| Runtime | Docker, root `Dockerfile` |
| Health check | `/api/health` |
| Port | `10000` (`PORT` environment variable) |
| Persistent disk | none (artefacts are baked into the image) |

### Blueprint flow

1. Commit and push `render.yaml` and `Dockerfile`.
2. In the Render dashboard: **New → Blueprint**.
3. Select the GitHub repository and the branch; Render reads `render.yaml`.
4. Apply. The first build installs the workspaces with `npm ci`, builds the client
   and the server, then copies only production dependencies and `data/processed/`
   into the runtime layer.
5. When the health check turns green, open `https://<service>.onrender.com`.

### Manual web service

If the Blueprint is not used, create **New → Web Service → Docker** with:

- repository: this project;
- root directory: empty (repository root);
- Dockerfile path: `Dockerfile`;
- health check path: `/api/health`;
- environment variables: `NODE_ENV=production`, `PORT=10000`,
  `ARTIFACTS_DIR=/app/data/processed`, `CLIENT_DIST=/app/client/dist`.

`PORT` must match the port Render routes to. The container reads `process.env.PORT`
in `server/src/config/env.ts`; `EXPOSE 4000` in the Dockerfile is only the local
default.

### Temporary public preview without an account

When no hosting account is available, a Cloudflare quick tunnel exposes the local
container on a public HTTPS URL:

```bash
docker build -t travelmind .
docker run -d --name travelmind-preview --restart unless-stopped \
  -p 4010:4010 -e PORT=4010 travelmind
cloudflared tunnel --url http://localhost:4010
```

`cloudflared` prints a `https://<random-words>.trycloudflare.com` URL. It is real,
free and needs no account, but it lives only while the container and the
`cloudflared` process run; the URL changes on restart. Use the Render Blueprint for
a durable link. Install `cloudflared` from
<https://github.com/cloudflare/cloudflared/releases> if it is not already present.

### Free-plan behaviour

- The service sleeps after a period without traffic; the first request after a
  pause can take several seconds.
- The free instance has limited CPU and RAM. The image is small (production-only
  dependencies, no Python) and the API loads its JSON once at startup.
- There is no persistent disk. Artefacts live in the image, so a redeploy picks up
  the committed `data/processed/*.json` files. Regenerate and commit them locally
  before pushing if the models change.

## Alternative free hosts

The same image works on any Docker host. Fly.io and Railway accept the root
`Dockerfile` directly; set `PORT` to the port they expose and keep the health
check on `/api/health`. No file in the repository is host-specific.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Health check red | App not listening on `PORT` | Set `PORT=10000` in Render (or the host's port) and redeploy |
| `Cannot find module` at startup | `npm ci` used the wrong workspace filter | Rebuild from the repository root with the shipped `Dockerfile` |
| Empty city list | `data/processed/` missing from the image | Check `.dockerignore` allows `data/processed/**/*.json` |
| CORS error from another origin | Only same-origin is allowed by default | Add the origin to `CLIENT_ORIGIN` (comma-separated) |
