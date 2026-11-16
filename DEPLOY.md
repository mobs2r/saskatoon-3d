# Deploying Saskatoon '07

This repo is a snapshot of the playable static site plus a tiny Node static server
(`server.js`) that binds to `$PORT` and serves `web/` with the right MIME types
for `.glb`, `.gltf`, `.bin`, and `.wasm`.

The live site is a Railway project named `saskatoon-3d`, deployed from this
private GitHub repository.

## Redeploy after local map updates

From the box, run:

```bash
/workspace/saskatoon-3d-deploy/redeploy.sh
```

That re-syncs `/workspace/saskatoon-3d/web/` into this repo and pushes to
`origin`, which triggers a Railway redeploy. It does not modify the source
project, only copies from it.
