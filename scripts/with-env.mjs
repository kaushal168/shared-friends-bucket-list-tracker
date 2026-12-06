import { existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";

const [, , envFilename, command, ...args] = process.argv;

if (!envFilename || !command) {
  console.error("Usage: node scripts/with-env.mjs <env-file> <command> [args...]");
  process.exit(1);
}

const envPath = path.resolve(process.cwd(), envFilename);
if (!existsSync(envPath)) {
  console.error(`Env file not found: ${envFilename}`);
  process.exit(1);
}

const env = { ...process.env };
const content = readFileSync(envPath, "utf8");
for (const line of content.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const match = trimmed.match(/^([A-Z0-9_]+)=(.*)$/);
  if (!match) continue;
  const [, key, rawVal] = match;
  env[key] = rawVal.replace(/^["']|["']$/g, "");
}

const child = spawn(command, args, {
  stdio: "inherit",
  shell: process.platform === "win32",
  env,
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
