#!/usr/bin/env node
/**
 * Encrypts vault files at rest with AES-256-GCM using a key that never lives in the repo.
 *
 * Why: chat exports inside `data/` are otherwise plaintext wherever the repository or a
 * build artifact is stored. With sealing enabled, a leaked copy of the repository or a
 * serverless bundle is only ciphertext. The key comes from VAULT_DATA_KEY (32+ random
 * characters), read from the environment or from .env.local / .env.
 *
 * Usage:
 *   VAULT_DATA_KEY="..." npm run vault:seal -- --dry-run
 *   VAULT_DATA_KEY="..." npm run vault:seal
 *   npm run vault:seal -- --root /var/lib/chatvault
 *
 * Notes:
 * - Files are sealed in place (atomic temp file + rename). ``passcode.txt`` is left alone:
 *   it already contains a salted scrypt hash, not a secret.
 * - Symlinks are never followed or modified. Already-sealed files are skipped, so the
 *   command can be re-run safely.
 * - Plaintext files remain readable after sealing others (mixed vaults are allowed), but
 *   sealed files require VAULT_DATA_KEY on the server. Without it the API answers 503
 *   rather than serving ciphertext as if it were data.
 * - Keep VAULT_DATA_KEY backed up in a password manager. Losing it makes sealed files
 *   unrecoverable.
 */
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { getVaultDataKey, isSealedBuffer, sealBuffer } from "../api/_vaultCore.js";

dotenv.config({ path: [".env.local", ".env"], quiet: true });

const VAULT_FOLDERS = ["data", "data1", "data2"];
const SKIP_NAMES = new Set(["passcode.txt"]);
const MAX_FILE_BYTES = 256 * 1024 * 1024;

function usage() {
  console.log(`Usage: npm run vault:seal [-- --root <dir>] [--dry-run]

Seals every file under <root>/{data,data1,data2} (except passcode.txt) with AES-256-GCM.
--root     vault root that contains data/, data1/ and data2/ (default: VAULT_ROOT or cwd)
--dry-run  list what would be sealed without writing anything

Requires VAULT_DATA_KEY (32+ random characters) in the environment or .env.local / .env.`);
}

function parseArgs(argv) {
  let root = path.resolve(process.cwd(), process.env.VAULT_ROOT?.trim() || ".");
  let dryRun = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      usage();
      process.exit(0);
    } else if (arg === "--root") {
      const value = argv[i + 1];
      i += 1;
      if (!value) throw new Error("--root needs a directory");
      root = path.resolve(process.cwd(), value);
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { root, dryRun };
}

function walk(directory, visit) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      console.warn(`skip symlink: ${absolute}`);
      continue;
    }
    if (entry.isDirectory()) {
      walk(absolute, visit);
      continue;
    }
    if (entry.isFile()) visit(absolute, entry.name);
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const key = getVaultDataKey();
  if (!key) {
    console.error(
      "Error: VAULT_DATA_KEY is missing or shorter than 32 characters. Use a random value, e.g. `openssl rand -base64 48`."
    );
    process.exitCode = 1;
    return;
  }
  if (!fs.existsSync(options.root)) {
    console.error(`Error: vault root does not exist: ${options.root}`);
    process.exitCode = 1;
    return;
  }

  let sealed = 0;
  let skipped = 0;
  let failed = 0;

  for (const folder of VAULT_FOLDERS) {
    const folderDir = path.join(options.root, folder);
    let stats;
    try {
      stats = fs.lstatSync(folderDir);
    } catch {
      continue;
    }
    if (!stats.isDirectory() || stats.isSymbolicLink()) continue;

    walk(folderDir, (file, name) => {
      const relative = path.relative(options.root, file);
      if (SKIP_NAMES.has(name.toLowerCase())) {
        skipped += 1;
        return;
      }
      const fileStats = fs.lstatSync(file);
      if (fileStats.size > MAX_FILE_BYTES) {
        skipped += 1;
        console.warn(`skip large file (${fileStats.size} bytes): ${relative}`);
        return;
      }
      const raw = fs.readFileSync(file);
      if (isSealedBuffer(raw)) {
        skipped += 1;
        return;
      }
      if (options.dryRun) {
        sealed += 1;
        console.log(`would seal: ${relative} (${raw.length} bytes)`);
        return;
      }
      try {
        const output = sealBuffer(raw, key);
        const temporary = `${file}.seal-${process.pid}.tmp`;
        fs.writeFileSync(temporary, output, { mode: fileStats.mode & 0o777 });
        fs.renameSync(temporary, file);
        sealed += 1;
        console.log(`sealed: ${relative}`);
      } catch (error) {
        failed += 1;
        console.error(`failed: ${relative} (${error instanceof Error ? error.message : "unknown error"})`);
      }
    });
  }

  console.log(
    `\nDone. ${options.dryRun ? "would seal" : "sealed"}=${sealed} skipped=${skipped} failed=${failed}`
  );
  if (failed > 0) process.exitCode = 1;
  else if (sealed > 0 && !options.dryRun) {
    console.log("Keep VAULT_DATA_KEY safe and set in the server environment; sealed files need it.");
  }
}

try {
  main();
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : "unexpected failure"}`);
  process.exitCode = 1;
}
