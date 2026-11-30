import { spawn } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const services = [
  {
    name: "web",
    script: "dev:web",
    env: process.env,
  },
  {
    name: "api",
    script: "dev:api",
    env: { ...process.env, PORT: process.env.API_PORT ?? "3001" },
  },
];

let stopping = false;
const children = services.map(({ name, script, env }) => {
  const child = spawn(npm, ["run", script], {
    detached: process.platform !== "win32",
    env,
    stdio: "inherit",
  });

  child.on("error", (error) => {
    console.error(`Failed to start ${name}:`, error);
    stopChildren(1);
  });

  child.on("exit", (code, signal) => {
    if (stopping) return;
    if (signal) {
      stopChildren(1);
      return;
    }
    if (code !== 0) {
      stopChildren(code ?? 1);
    }
  });

  return child;
});

function stopChildren(exitCode) {
  if (stopping) return;
  stopping = true;

  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) {
      if (process.platform === "win32") {
        child.kill("SIGTERM");
      } else {
        signalProcessGroup(child, "SIGTERM");
      }
    }
  }

  if (process.platform !== "win32") {
    setTimeout(() => {
      for (const child of children) {
        signalProcessGroup(child, "SIGKILL");
      }
    }, 2000);
  }

  process.exitCode = exitCode;
}

function signalProcessGroup(child, signal) {
  try {
    process.kill(-child.pid, signal);
  } catch (error) {
    if (error.code !== "ESRCH") {
      console.error(`Failed to send ${signal} to a development service:`, error);
      child.kill(signal);
    }
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stopChildren(0));
}
