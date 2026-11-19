import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";

const webDirectory = resolve(fileURLToPath(new URL("..", import.meta.url)));
const repositoryDirectory = resolve(webDirectory, "../..");
const [command, ...args] = process.argv.slice(2);
const { loadEnvConfig } = nextEnv;

if (!command) {
  throw new Error("A Next.js command is required.");
}

loadEnvConfig(repositoryDirectory, command === "dev");

const child = spawn("next", [command, ...args], {
  cwd: webDirectory,
  env: process.env,
  stdio: "inherit",
});

child.on("error", (error) => {
  console.error("Failed to start Next.js:", error);
  process.exitCode = 1;
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exitCode = code ?? 1;
});
