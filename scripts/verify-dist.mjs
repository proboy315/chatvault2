#!/usr/bin/env node
/**
 * Fails the build if anything outside the explicit public allowlist lands in dist/.
 * This is the regression guard for the previous vulnerability where the build copied
 * message JSON and credentials into the public output directory.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(projectRoot, "dist");

const ALLOWED = [
  /^index\.html$/,
  /^robots\.txt$/,
  /^favicon\.(?:svg|ico)$/,
  /^assets\/[A-Za-z0-9._/-]+\.(?:js|css|woff2)$/,
  /^fonts\/[A-Za-z0-9._-]+\.(?:woff2|txt|md)$/,
  /^brand\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp|avif|svg)$/,
];

if (!fs.existsSync(distDir)) {
  console.error("Build check failed: dist/ does not exist.");
  process.exit(1);
}

const problems = [];
let fileCount = 0;

function walk(directory, relativePrefix = "") {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const relative = relativePrefix ? `${relativePrefix}/${entry.name}` : entry.name;
    const absolute = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      problems.push(`symlink not allowed: ${relative}`);
      continue;
    }
    if (entry.isDirectory()) {
      walk(absolute, relative);
      continue;
    }
    if (!entry.isFile()) {
      problems.push(`unsupported entry: ${relative}`);
      continue;
    }
    fileCount += 1;
    if (!ALLOWED.some((pattern) => pattern.test(relative))) {
      problems.push(`unexpected public file: ${relative}`);
    }
    if (/(?:passcode|secret|auth|message_\d+|stories|tiktok_chats)/i.test(entry.name)) {
      problems.push(`sensitive-looking filename: ${relative}`);
    }
  }
}

walk(distDir);

if (problems.length > 0) {
  console.error("Build check FAILED. The output directory contains files that must not be public:");
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

const indexHtml = fs.readFileSync(path.join(distDir, "index.html"), "utf8");
if (!/<meta\s+name=["']robots["']\s+content=["']noindex,\s*nofollow["']/i.test(indexHtml)) {
  console.error("Build check FAILED: the private-vault robots noindex meta tag is missing.");
  process.exit(1);
}
if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(indexHtml)) {
  console.error("Build check FAILED: inline scripts are not allowed in the production build.");
  process.exit(1);
}

console.log(`Build output verified: ${fileCount} public files, no vault data or sensitive artifacts.`);
