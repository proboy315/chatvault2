#!/usr/bin/env node
/**
 * Sets the vault passphrase by writing a salted scrypt hash to data/passcode.txt.
 * The passphrase itself is never written to disk, logs, shell history (when run
 * interactively), or the built client.
 *
 * Usage:
 *   npm run passcode:set
 *   printf '%s' 'a-long-passphrase' | npm run passcode:set -- --stdin
 *   npm run passcode:set -- --file /tmp/test-vault/passcode.txt
 */
import { randomBytes, scryptSync } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const SCRYPT_N = 1 << 17;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const MIN_LENGTH = 12;
const MAX_LENGTH = 256;

function usage() {
  console.log(`Usage: npm run passcode:set [-- --file <path>] [--stdin] [--print]

Writes a salted scrypt hash to data/passcode.txt (mode 600).
Interactive mode asks for the passphrase twice without echoing it.
--stdin reads one line from standard input (for scripted deployment setup).
--file  overrides the destination passcode file.
--print prints only the hash line to stdout and writes no file. Use it to copy the value
        into VAULT_PASSCODE_HASH (recommended for Vercel: the hash then never enters Git).`);
}

function parseArgs(argv) {
  let file = null;
  let fromStdin = false;
  let print = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      usage();
      process.exit(0);
    } else if (arg === "--file") {
      file = argv[i + 1];
      i += 1;
      if (!file) throw new Error("--file needs a path");
    } else if (arg === "--stdin") {
      fromStdin = true;
    } else if (arg === "--print") {
      print = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return {
    file: file ? path.resolve(process.cwd(), file) : path.resolve(process.cwd(), "data", "passcode.txt"),
    fromStdin,
    print,
  };
}

function askHidden(prompt) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(prompt);
    readline.emitKeypressEvents(stdin);
    const wasRaw = Boolean(stdin.isRaw);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let value = "";
    const finish = () => {
      stdin.removeListener("keypress", onKeypress);
      stdin.setRawMode(wasRaw);
      stdin.pause();
      process.stdout.write("\n");
      resolve(value);
    };
    const onKeypress = (str, key) => {
      if (key && (key.name === "return" || key.name === "enter")) {
        finish();
        return;
      }
      if (key && key.ctrl && key.name === "c") {
        process.stdout.write("\n");
        process.exit(130);
      }
      if (key && key.name === "backspace") {
        if (value.length > 0) {
          value = value.slice(0, -1);
          process.stdout.write("\b \b");
        }
        return;
      }
      if (str && !key?.ctrl && !key?.meta && !str.includes("\r") && !str.includes("\n") && str >= " ") {
        value += str;
        process.stdout.write("•");
      }
    };
    stdin.on("keypress", onKeypress);
  });
}

function readPipedPassphrase() {
  const raw = fs.readFileSync(0, "utf8");
  const newline = raw.indexOf("\n");
  return (newline === -1 ? raw : raw.slice(0, newline)).replace(/\r$/, "");
}

function validate(passphrase) {
  if (passphrase.length < MIN_LENGTH) {
    throw new Error(`Passphrase must be at least ${MIN_LENGTH} characters long.`);
  }
  if (passphrase.length > MAX_LENGTH) {
    throw new Error(`Passphrase must not exceed ${MAX_LENGTH} characters.`);
  }
  if (passphrase !== passphrase.trim()) {
    throw new Error("Passphrase must not start or end with whitespace.");
  }
  if (/^\s+$/.test(passphrase) || /^(.)\1+$/.test(passphrase)) {
    throw new Error("Passphrase is too simple. Use a longer, varied passphrase.");
  }
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`Error: ${error.message}`);
    usage();
    process.exitCode = 1;
    return;
  }

  const interactive = Boolean(process.stdin.isTTY) && !options.fromStdin;
  let passphrase;
  let confirmation = "";

  try {
    if (interactive) {
      passphrase = await askHidden("New vault passphrase (min 12 characters): ");
      confirmation = await askHidden("Repeat the passphrase: ");
    } else {
      passphrase = readPipedPassphrase();
    }
    validate(passphrase);
    if (interactive && passphrase !== confirmation) {
      throw new Error("The passphrases did not match.");
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const salt = randomBytes(16);
  let derived;
  try {
    derived = scryptSync(passphrase, salt, SCRYPT_KEYLEN, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
      maxmem: 256 * SCRYPT_N * SCRYPT_R + 1024 * 1024,
    });
  } catch (error) {
    console.error(`Error: could not derive the passphrase hash (${error.message}).`);
    process.exitCode = 1;
    return;
  }

  const record = [
    "scrypt",
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString("base64"),
    derived.toString("base64"),
  ].join("$");

  if (options.print) {
    // Only the hash line goes to stdout so it can be pasted into a secret manager.
    console.log(record);
    return;
  }

  const destination = options.file;
  const directory = path.dirname(destination);
  fs.mkdirSync(directory, { recursive: true });
  const temporary = `${destination}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${record}\n`, { encoding: "utf8", mode: 0o600, flag: "wx" });
  fs.renameSync(temporary, destination);
  try {
    fs.chmodSync(destination, 0o600);
  } catch {
    // Best effort on filesystems without POSIX modes.
  }

  console.log("Vault passphrase hash written.");
  console.log(`  File: ${path.relative(process.cwd(), destination) || "passcode.txt"}`);
  console.log("  Format: scrypt (N=131072, r=8, p=1), random 16-byte salt");
  console.log("  Nothing in this file can be used to read the vault without the passphrase.");
  console.log("  Set SESSION_SECRET (32+ characters) in .env.local, then restart the server.");
}

main().catch((error) => {
  console.error(`Error: ${error instanceof Error ? error.message : "unexpected failure"}`);
  process.exitCode = 1;
});
