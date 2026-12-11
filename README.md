# ShelfCheck / The Josh Set

ShelfCheck is a physical PlayStation 4 collection companion: check whether you need a game before buying it, track your collection, and browse a curated census of playable games, physical packages, covers, dossiers and price guidance.

## Start here

- [Owner and maintainer handbook](docs/OWNER_AND_MAINTAINER_HANDBOOK.md) — backups, recovery, running locally, architecture, common fixes and safe changes.
- [Cover art standard](docs/COVER_ART_STANDARD.md) — how to judge real physical packaging.
- [Multi-system pipeline](docs/MULTI_SYSTEM_PIPELINE.md) — how the research and quality-check tools can be reused.
- [Existing working notes](CLAUDE.md) — project conventions and historical context. Actual runtime files and current curator decisions take precedence over old counts or status notes.

## Run a local copy

Clone the repository, open its directory in a terminal and start a static HTTP server:

```sh
git clone https://github.com/Blade1090/the-josh-set.git
cd the-josh-set
python -m http.server 8000
```

On Windows, use `py -m http.server 8000` if necessary. Open http://localhost:8000/ in a modern browser. The application uses browser JavaScript and static files, not a required AI API or a separate application server. Some external images may require internet access. The local browser origin will not automatically contain the collection from the installed phone app; use an exported backup.

## Protect your collection

The repository preserves code and shared catalog data; your current personal collection is a separate concern. Use the app's hamburger menu → **BACKUP** to download `shelfcheck-backup.json`. Keep it privately, off the device, alongside a recent GAMEYE export. Do not commit your personal backup, credentials or licensed private data into this public repository. See the handbook before restoring, clearing site data or changing hosting.

## Maintenance rule

A change is not finished just because the application appears to work. Preserve stable identities, record evidence and decisions, test the affected functionality, update the handbook when behavior or recovery changes, and review before merging. Keep AI optional for ongoing operation and recovery.
