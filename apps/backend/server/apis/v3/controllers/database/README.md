# Database Module

Covers moving Hajk's configuration between environments, e.g. from acceptance test to production:

- **Export (requirement D2)**: admins export the Hajk schema as a readable SQL file using `pg_dump`, then download it from Admin.
- **Import (requirement D3)**: not done through the API. Admin shows a guide with the `pg_dump`, `createdb` and `psql` commands to run in a terminal, built from the options the admin picks.

Configuration that still lives in the JSON files in `App_Data` must first be moved to the database with `prisma/seed.js`. After that, this module moves it between databases.

## API Endpoints

All endpoints require admin rights.

- `GET /api/v3/database/status` - Tool availability, available exports and the connection details (without password) used by the guide
- `POST /api/v3/database/export` - Export the Hajk schema as SQL
- `GET /api/v3/database/exports/:fileName` - Download an export
- `DELETE /api/v3/database/exports/:fileName` - Delete an export
- `GET /api/v3/database/health` - Health check, `503` if `pg_dump` is missing

## Requirements

The backend only runs `pg_dump`. `psql` is detected and reported for information, since the import guide is often run on the same server.

PostgreSQL 12 or newer. The client tools should have the same or a newer major version than the server.

### Tool Detection

If `PG_TOOLS_PATH` is set in `.env`, only that directory is used:

```bash
# .env
PG_TOOLS_PATH="C:/Program Files/PostgreSQL/17/bin"
PG_TOOLS_PATH="/usr/lib/postgresql/17/bin"
```

The value must be an absolute path to an existing directory, otherwise the tools are reported as missing and a warning is logged.

If `PG_TOOLS_PATH` is not set, the controller searches:

- Windows: `C:\Program Files\PostgreSQL\<version>\bin` and `C:\Program Files (x86)\PostgreSQL\<version>\bin`
- macOS: Homebrew locations (`/opt/homebrew/opt/postgresql`, `/usr/local/opt/postgresql`, Cellar directories), `/opt/homebrew/bin`, `/usr/local/bin`
- Linux: `/usr/lib/postgresql/<version>/bin`, `/opt/postgresql/<version>/bin`, `/usr/bin`, `/usr/local/bin`
- Finally the system `PATH`

### Installing the Client Tools

```bash
# Windows: included in the installer from https://www.postgresql.org/download/windows/
# macOS
brew install libpq
# Ubuntu/Debian
sudo apt-get install postgresql-client
# Alpine (Docker)
apk add --no-cache postgresql-client
```

## Export Options

The export is always plain SQL (`.sql`).

| Option        | pg_dump flag    | Description                                  |
| ------------- | --------------- | -------------------------------------------- |
| `includeData` | (none)          | Schema and data (default)                    |
| `schemaOnly`  | `--schema-only` | Only the structure                           |
| `dataOnly`    | `--data-only`   | Only table contents                          |
| `compress`    | `--compress=9`  | Gzip the whole file, which becomes `.sql.gz` |

These flags are always used:

- `--schema=<schema>`: only the schema from `?schema=` in `PG_CONNECTION_STRING` (default `public`), so other schemas in the same database are left out.
- `--column-inserts`: one `INSERT INTO "Map" ("id", "name", ...) VALUES (...)` per row, which is easier to read and review than `COPY` blocks.
- `--no-owner` and `--no-privileges`: the file can be loaded by another database user.

The schema name is part of the file, so the target environment must use the same schema name. Both environments must also run the same Hajk version, since the file contains the tables from that version's migrations.

```bash
curl -X POST http://localhost:3002/api/v3/database/export \
  -H "Content-Type: application/json" \
  -d '{ "includeData": true, "compress": false }'
```

## Importing

Run in a terminal, with your own connection details:

```bash
# Back up the target first, if it already exists
pg_dump -h localhost -p 5432 -U postgres -d hajk --schema=production --format=plain --no-owner --no-privileges --clean --if-exists --file hajk-before-import.sql

createdb -h localhost -p 5432 -U postgres hajk   # only if the database is missing
psql -h localhost -p 5432 -U postgres -d hajk -v ON_ERROR_STOP=1 --single-transaction --file hajk-backup.sql

# Compressed export
gunzip -c hajk-backup.sql.gz | psql -h localhost -p 5432 -U postgres -d hajk -v ON_ERROR_STOP=1 --single-transaction
```

To replace existing tables, export with `--clean --if-exists` (the "Replace existing objects" option in the guide). This also replaces the `Feedback` table, so feedback already in the target is lost. Take the backup first.

## Security

- `PG_TOOLS_PATH` is only read from the server environment and can't be changed through the API. Anyone who can edit `.env` can already change `PG_CONNECTION_STRING`, so it doesn't add any new risk.
- The commands run without a shell, and the database password is passed in `PGPASSWORD` instead of on the command line, so it isn't visible in the process list or the logs.
