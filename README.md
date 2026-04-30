# Sync-Serve

On-demand Git mirror synchronization: pull from a read-only **source** URL into a **local bare mirror**, then `git push --mirror` to a **target** URL. No schedulers or cron—sync runs only when you call the API or use the dashboard.

## Requirements

- **Node.js** 20+ (LTS)
- **MongoDB** (local or Atlas)
- **Git** installed and on `PATH` (Windows: Git for Windows)
- Network access to source and target remotes

## Setup

1. **Clone and install**

   ```bash
   cd Sync-Serve
   npm install
   ```

2. **Configure environment**

   ```bash
   copy .env.example .env
   ```

   Edit `.env` and set `MONGODB_URI` (and `PORT` if you like).

3. **Start MongoDB** (if local). Example with Docker:

   ```bash
   docker run -d -p 27017:27017 --name mongo mongo:7
   ```

4. **Run the server**

   ```bash
   npm start
   ```

5. **Open the dashboard** at [http://localhost:3000](http://localhost:3000) (or your chosen `PORT`).

## API

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/repos` | List all repositories (URLs are **redacted**—no tokens in JSON). |
| `POST` | `/repos` | Add a repo (`name`, `localPath`, `sourceUrl`, `targetUrl`). |
| `DELETE` | `/repos/:id` | Remove the repo record (does not delete files on disk). |
| `POST` | `/repos/:id/sync` | Run a sync for that repository. |
| `GET` | `/repos/:id/logs` | Recent sync logs (`?limit=50` optional, max 200). |

### Example: add a repo

```bash
curl -s -X POST http://localhost:3000/repos ^
  -H "Content-Type: application/json" ^
  -d "{\"name\":\"demo\",\"localPath\":\"C:/repos/demo.git\",\"sourceUrl\":\"https://read-token@github.com/org/repo.git\",\"targetUrl\":\"https://write-token@github.com/org/repo.git\"}"
```

### Example: trigger sync

```bash
curl -s -X POST http://localhost:3000/repos/<REPO_ID>/sync
```

## How sync works

1. If `localPath` does not exist: `git clone --mirror <sourceUrl> <localPath>`
2. `git fetch -p origin` in the bare repo
3. If remote `target` is missing: `git remote add target <targetUrl>`
4. `git push --mirror target`

Concurrent syncs for the **same** repo are rejected with `409` (in-memory lock per repo id).

## Data model (MongoDB)

- **`repos`**: name, paths, URLs, `lastRunAt`, `lastStatus`, `lastLog` (short summary).
- **`synclogs`**: per-run `stdout`, `stderr`, `status`, `ranAt`.

Tokens in stored URLs are **not** exposed in API responses; URLs are returned with credentials stripped.

## Example document (MongoDB)

After adding a repo, a document in `repos` looks like:

```json
{
  "name": "demo",
  "localPath": "C:/repos/demo.git",
  "sourceUrl": "https://ghp_xxx@github.com/org/repo.git",
  "targetUrl": "https://ghp_yyy@github.com/org/repo.git",
  "lastRunAt": null,
  "lastStatus": null,
  "lastLog": ""
}
```

(Exact shape includes `_id`, `createdAt`, `updatedAt` from Mongoose.)

## Project layout

```
index.js
package.json
src/
  db/
    connect.js
    models/Repo.js
    models/SyncLog.js
  services/gitService.js
  routes/repoRoutes.js
  controllers/repoController.js
  utils/redactUrl.js
  ui/index.html
```

## License

See repository `LICENSE` if present.
