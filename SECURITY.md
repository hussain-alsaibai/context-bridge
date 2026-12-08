# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.2.x   | Yes       |
| < 0.2   | No        |

## Reporting a vulnerability

Report security issues privately through GitHub's
[private vulnerability reporting](https://github.com/hussain-alsaibai/context-bridge/security/advisories/new)
on this repository. Please do not open a public issue for a security report.

You can expect an acknowledgement within 72 hours and a status update within
7 days. If a report is accepted, a fix and a release will be coordinated with
you before public disclosure.

## Scope

Context Bridge reads source files from a codebase you point it at and stores
what it extracts in a local SQLite index. It does not send your code anywhere:
there is no network client in the server, and the only HTTP surface is an
opt-in health endpoint.

In scope:

- the code in `src/`
- the published npm package `@hussain-alsaibai/context-bridge`
- the container image built from the `Dockerfile` in this repository

Out of scope:

- vulnerabilities in `better-sqlite3` or other dependencies (report those
  upstream)
- issues in an MCP client that gives the server access to files it should not
  have - the server trusts the paths it is given by design

## Security model

**What the server does with your files.** It reads text files matching the
`include` patterns in `.context-bridge.json`, extracts symbols and import
relations, and writes both the extracted symbols AND the full text of each
indexed file into a local SQLite database (`files.content` holds the complete
file source). The index is therefore a copy of your source code on disk, not
just a list of identifiers. Treat it with the same care as the codebase it
was built from.

**Trust boundary.** The server runs with the permissions of the user that
starts it. It reads whatever it is told to read and writes only to the
configured `dbPath`. If you point it at a directory containing secrets, the
contents of those files will land in the index. Treat the index as sensitive
and do not commit it or share it.

**Network surface.** By default there is no listening socket: the health
endpoint is only started when `healthPort` is set to a non-zero value in
`.context-bridge.json`. When enabled it binds to all interfaces and serves a
single static route (`/health`) returning `{status, version}`. It has no
authentication, so do not enable it on an untrusted network.

**The index is not encrypted.** The SQLite file is plain text on disk and is
not protected by the operating system's file permissions beyond those of the
owning user. If your codebase contains sensitive material, restrict access to
the `dbPath` directory accordingly, and do not index directories holding
secrets. The default `include` patterns cover common source extensions, so a
`.env` file is not indexed by default, but a `.env.example` or a config file
with a `.ts` extension would be.

**No remote code execution surface.** The server does not evaluate, import, or
execute indexed code. It parses source text with regular expressions.

## Container hardening

The provided `Dockerfile` runs as the unprivileged `node` user, and the only
writable path is `/data` (the index). When running the container, mount the
project to index and the index directory as volumes, and do not mount the
Docker socket or any host credentials into the container.
