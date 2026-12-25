import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const started = Date.now();
const fail = (message) => {
  throw new Error(message);
};
const insideRoot = (path) => {
  const absolute = resolve(path);
  if (!(absolute === root || absolute.startsWith(`${root}${process.platform === "win32" ? "\\" : "/"}`))) {
    fail(`tool path escapes repository: ${path}`);
  }
  return absolute;
};
const tool = (name) => {
  const value = process.env[name];
  if (!value) fail(`${name} is required; global PATH fallback is forbidden`);
  const absolute = insideRoot(value);
  if (!existsSync(absolute)) fail(`${name} does not exist: ${absolute}`);
  return absolute;
};
const run = (program, args, options = {}) => {
  const isWindowsScript =
    process.platform === "win32" && /\.(?:cmd|bat)$/iu.test(program);
  const executable = isWindowsScript ? process.env.ComSpec ?? "cmd.exe" : program;
  const effectiveArgs = isWindowsScript
    ? [
        "/d",
        "/s",
        "/c",
        `""${program}" ${args.map((argument) => `"${String(argument).replaceAll('"', '""')}"`).join(" ")}"`,
      ]
    : args;
  return execFileSync(executable, effectiveArgs, {
    cwd: options.cwd ?? root,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: process.env.NYAYA_LOCAL_PATH,
      GRADLE_USER_HOME: resolve(root, ".cache/gradle-user-home"),
      TF_PLUGIN_CACHE_DIR: resolve(root, ".cache/terraform-plugin-cache"),
      PNPM_HOME: resolve(root, ".tools/pnpm"),
      npm_config_ignore_scripts: "true",
    },
    stdio: options.capture ? ["ignore", "pipe", "pipe"] : "inherit",
  });
};

const node = tool("NYAYA_NODE");
const corepack = tool("NYAYA_COREPACK");
const pnpm = tool("NYAYA_PNPM");
const java = tool("NYAYA_JAVA");
const terraform = tool("NYAYA_TERRAFORM");

if (resolve(process.execPath).toLowerCase() !== resolve(node).toLowerCase()) {
  fail("bootstrap.mjs must run under the repository-local Node executable");
}
if (process.version !== "v22.23.2") fail(`wrong Node version: ${process.version}`);

const versions = {
  node: process.version.slice(1),
  corepack: run(node, [corepack, "--version"], { capture: true }).trim(),
  pnpm: run(node, [pnpm, "--version"], { capture: true }).trim(),
  java: run(java, ["--version"], { capture: true }).match(/(?:openjdk|java) ([^\s]+)/u)?.[1] ?? "",
  terraform: run(terraform, ["version", "-json"], { capture: true }),
};
if (versions.corepack !== "0.35.0") fail(`wrong Corepack version: ${versions.corepack}`);
if (versions.pnpm !== "11.4.0") fail(`wrong pnpm version: ${versions.pnpm}`);
if (!versions.java.startsWith("21.0.11")) fail(`wrong Java version: ${versions.java}`);
const terraformJson = JSON.parse(versions.terraform);
if (terraformJson.terraform_version !== "1.15.8") fail(`wrong Terraform version: ${terraformJson.terraform_version}`);

run(node, [pnpm, "install", "--frozen-lockfile", "--offline", "--ignore-scripts"]);
run(node, ["tools/bootstrap/generate-fnd002.mjs", "--check"]);
run(terraform, ["fmt", "-check", "config/dependencies/terraform/versions.tf"]);

const wrapperJar = readFileSync(resolve(root, "gradle/wrapper/gradle-wrapper.jar"));
const wrapperHash = createHash("sha256").update(wrapperJar).digest("hex");
if (wrapperHash !== "497c8c2a7e5031f6aa847f88104aa80a93532ec32ee17bdb8d1d2f67a194a9c7") {
  fail("Gradle wrapper JAR integrity mismatch");
}
const wrapperProperties = readFileSync(resolve(root, "gradle/wrapper/gradle-wrapper.properties"), "utf8");
if (!wrapperProperties.includes("gradle-9.5.0-bin.zip") || !wrapperProperties.includes("553c78f50dafcd54d65b9a444649057857469edf836431389695608536d6b746")) {
  fail("Gradle wrapper version/distribution checksum mismatch");
}
run(java, [
  "-Dorg.gradle.appname=gradlew",
  "-classpath",
  resolve(root, "gradle/wrapper/gradle-wrapper.jar"),
  "org.gradle.wrapper.GradleWrapperMain",
  "--version",
  "--offline",
  "--no-daemon",
]);
const terraformSeed = readFileSync(resolve(root, "config/dependencies/terraform/versions.tf"), "utf8");
if (/\b(resource|backend|provider)\s+"/.test(terraformSeed)) fail("Terraform seed contains plan/apply-capable configuration");
if (!terraformSeed.includes('version = "= 6.56.0"')) fail("Terraform AWS provider pin missing");
const terraformLock = readFileSync(resolve(root, "config/dependencies/terraform/.terraform.lock.hcl"), "utf8");
if (!terraformLock.includes('version     = "6.56.0"') || !terraformLock.includes('constraints = "6.56.0"')) {
  fail("Terraform provider lock is not exact");
}

const result = {
  task_id: "FND-002",
  result: "PASS",
  offline: process.env.NYAYA_BOOTSTRAP_OFFLINE === "1",
  tool_versions: {
    node: versions.node,
    corepack: versions.corepack,
    pnpm: versions.pnpm,
    java: "21.0.11+10",
    gradle: "9.5.0",
    terraform: terraformJson.terraform_version,
  },
  global_path_fallback: false,
  skipped: 0,
  quarantined: 0,
  duration_ms: Date.now() - started,
};
console.log(`NYAYA_BOOTSTRAP_RESULT=${JSON.stringify(result)}`);
