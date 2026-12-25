import { copyFileSync, existsSync } from "node:fs";
import net from "node:net";
import { spawnSync } from "node:child_process";

const databaseHost = "127.0.0.1";
const databasePort = 5432;
const skipDocker = process.argv.includes("--skip-docker");

if (!skipDocker) {
  assertDockerAvailable();
}

if (!existsSync(".env")) {
  copyFileSync(".env.example", ".env");
  console.log("Created .env from .env.example");
}

if (!skipDocker) {
  run("docker", ["compose", "up", "-d", "postgres"]);
}

await waitForPort(databaseHost, databasePort, 30_000);

run("npm", ["run", "prisma:generate"]);
run("npm", ["run", "db:push"]);
run("npm", ["run", "db:seed"]);

console.log("Real database is ready.");

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    shell: process.platform === "win32",
    stdio: "inherit",
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function assertDockerAvailable() {
  const result = spawnSync("docker", ["--version"], {
    cwd: process.cwd(),
    shell: process.platform === "win32",
    stdio: "ignore",
  });

  if (result.status === 0) return;

  console.error("Docker is not available. Install Docker Desktop, or set DATABASE_URL in .env and run:");
  console.error("npm run db:setup:external");
  process.exit(1);
}

async function waitForPort(host, port, timeoutMs) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (await canConnect(host, port)) return;
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }

  console.error(`Timed out waiting for Postgres on ${host}:${port}.`);
  process.exit(1);
}

function canConnect(host, port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    socket.once("connect", () => {
      socket.end();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
    socket.setTimeout(1_000, () => {
      socket.destroy();
      resolve(false);
    });
  });
}
