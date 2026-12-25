import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BOUNDED_ADB_HELPER = path.join(ROOT, "tools", "prototype", "run-bounded-adb.ps1");
const PACKAGE = "org.nyayasaathi.prototype.solod0";
const MAIN_ACTIVITY = `${PACKAGE}/.MainActivity`;
const SAVED_VIDEO_RUNTIME_MS = 12_000;
const SCROLL_NAVIGATION_TIMEOUT_MS = 30_000;
const MIN_UI_INSPECTION_ATTEMPTS = 2;
const USAGE = "node tools/prototype/run-whole-apk-emulator-regression.mjs --adb <path> --apk <path> --expected-sha256 <hex> --serial emulator-5554 --evidence-dir .local/<run> [--synthetic-camera-fixture <image>] [--start-at <declared-journey>] [--stop-after <declared-journey>]";
const REQUIRED_JOURNEYS = Object.freeze([
  "launch_english",
  "finder_useful_card",
  "finder_safe_fallback",
  "guidance_library_browse",
  "prepare_and_rapid_routes",
  "notebook_persistence",
  "incident_evidence_pack",
  "foreground_incident_capture",
  "visible_audio_continuity",
  "saved_incident_media_review",
  "visible_video_capture_review",
  "trusted_alert_manual",
  "legal_aid",
  "audio_permission_denial",
  "voice_typed_fallback",
  "emergency_dialer",
  "hindi_surfaces",
  "large_text_and_rotation",
  "delete_everything",
  "incident_timeline_case_summary",
  "uninstall_removes_data",
]);
if (REQUIRED_JOURNEYS.length !== 21 || new Set(REQUIRED_JOURNEYS).size !== 21) {
  throw new Error("whole-APK required journey declaration must contain exactly 21 unique names");
}

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith("--") || index + 1 >= argv.length) {
      throw new Error(`invalid argument: ${key}`);
    }
    result[key.slice(2)] = argv[index + 1];
    index += 1;
  }
  for (const key of ["adb", "apk", "expected-sha256", "serial", "evidence-dir"]) {
    if (!result[key]) throw new Error(`missing --${key}\n${USAGE}`);
  }
  return result;
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function xmlDecode(value) {
  return value
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function safeName(value) {
  return value.replace(/[^a-z0-9_-]+/giu, "_").replace(/^_+|_+$/gu, "");
}

const options = parseArgs(process.argv.slice(2));
const adbPath = path.resolve(ROOT, options.adb);
const apkPath = path.resolve(ROOT, options.apk);
const evidenceDirectory = path.resolve(ROOT, options["evidence-dir"]);
const allowedEvidenceRoot = path.join(ROOT, ".local") + path.sep;
const serial = options.serial;
const journeyStart = options["start-at"] ?? REQUIRED_JOURNEYS[0];
const journeyStartIndex = REQUIRED_JOURNEYS.indexOf(journeyStart);
if (journeyStartIndex < 0) throw new Error(`--start-at is not a declared journey: ${journeyStart}`);
const journeyEnd = options["stop-after"] ?? REQUIRED_JOURNEYS.at(-1);
const journeyEndIndex = REQUIRED_JOURNEYS.indexOf(journeyEnd);
if (journeyEndIndex < 0) throw new Error(`--stop-after is not a declared journey: ${journeyEnd}`);
if (journeyEndIndex < journeyStartIndex) {
  throw new Error("--stop-after must not precede --start-at");
}
const selectedJourneys = REQUIRED_JOURNEYS.slice(journeyStartIndex, journeyEndIndex + 1);
const fullRun = journeyStartIndex === 0 && journeyEndIndex === REQUIRED_JOURNEYS.length - 1;
const videoJourneySelected = selectedJourneys.includes("visible_video_capture_review");
const syntheticCameraFixture = options["synthetic-camera-fixture"]
  ? path.resolve(ROOT, options["synthetic-camera-fixture"])
  : null;

if (!/^emulator-\d+$/u.test(serial)) throw new Error("--serial must name an Android emulator");
if (!existsSync(adbPath) || !statSync(adbPath).isFile()) throw new Error("adb does not exist");
if (!existsSync(apkPath) || !statSync(apkPath).isFile()) throw new Error("APK does not exist");
if (
  videoJourneySelected &&
  (!syntheticCameraFixture || !existsSync(syntheticCameraFixture) || !statSync(syntheticCameraFixture).isFile())
) {
  throw new Error("the visible-video journey requires --synthetic-camera-fixture naming a real file");
}
if (!evidenceDirectory.startsWith(allowedEvidenceRoot)) {
  throw new Error("--evidence-dir must be under the repository .local directory");
}
if (existsSync(evidenceDirectory) && readdirSync(evidenceDirectory).length > 0) {
  throw new Error("evidence directory must be new or empty");
}
mkdirSync(evidenceDirectory, { recursive: true });

const expectedSha256 = options["expected-sha256"].toLowerCase();
if (!/^[0-9a-f]{64}$/u.test(expectedSha256)) throw new Error("expected APK SHA-256 is invalid");
const actualSha256 = sha256(readFileSync(apkPath));
if (actualSha256 !== expectedSha256) throw new Error("APK SHA-256 does not match --expected-sha256");

const commandRecords = [];
const journeys = [];
const skipped = [
  "in-place upgrade persistence: upgrade_compatibility_not_tested because earlier disposable debug certificates differ",
  "physical-device English/Hindi speech recognition and microphone quality",
  "physical-device audibility, volume and speaker, earpiece, headset or Bluetooth routing",
  "physical-device and OEM system-camera behavior, returned-preview quality and camera UI",
  "physical-device camera framing, microphone/video quality and OEM camera/codec behavior",
  "visible-video sound-track runtime was not exercised in this run; optional sound remains statically verified and requires an owner-device check",
  "visible-video automatic 60-second stop and injected camera, codec or storage faults remain static checks; OEM behavior requires an owner-device check",
  "Hindi keyboard entry",
  "OEM dialler, SMS and share-sheet rendering",
  "TalkBack focus order, one-handed stress timing and lock-screen access",
];
if (journeyStartIndex > 0) {
  skipped.push(`targeted continuation omitted earlier journeys: ${REQUIRED_JOURNEYS.slice(0, journeyStartIndex).join(", ")}`);
}
if (journeyEndIndex < REQUIRED_JOURNEYS.length - 1) {
  skipped.push(`bounded segment omitted later journeys: ${REQUIRED_JOURNEYS.slice(journeyEndIndex + 1).join(", ")}`);
}
let lastXml = "";
let screen = { width: 1080, height: 1920 };
let systemNavigationTop = null;
let networkProbe = null;
let environment = {};
let originalSettings = {};
let overallError = null;
let installed = false;
let exitInfoBeforeUninstall = "";

function run(
  file,
  args,
  { allowFailure = false, timeout = 30_000, encoding = "utf8", maxBuffer = 16 * 1024 * 1024 } = {},
) {
  const startedAt = new Date().toISOString();
  const result = spawnSync(file, args, {
    cwd: ROOT,
    encoding,
    timeout,
    windowsHide: true,
    maxBuffer,
  });
  const record = {
    started_at: startedAt,
    command: [file, ...args].join(" "),
    exit_code: result.status,
    signal: result.signal,
    stdout: encoding === "utf8" ? (result.stdout ?? "").trimEnd() : `<${result.stdout?.length ?? 0} bytes>`,
    stderr: encoding === "utf8" ? (result.stderr ?? "").trimEnd() : `<${result.stderr?.length ?? 0} bytes>`,
  };
  commandRecords.push(record);
  if ((result.error || result.status !== 0) && !allowFailure) {
    throw new Error(`command failed (${record.exit_code ?? result.error?.code}): ${record.command}\n${record.stderr}`);
  }
  return result;
}

function adb(args, settings = {}) {
  return run(adbPath, ["-s", serial, ...args], settings);
}

function shell(args, settings = {}) {
  return adb(["shell", ...args], settings);
}

function boundedAdb(args, settings = {}) {
  if (process.platform !== "win32") return adb(args, settings);
  const timeout = settings.timeout ?? 20_000;
  return run(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      BOUNDED_ADB_HELPER,
      "-AdbPath",
      adbPath,
      "-ArgumentsBase64",
      Buffer.from(JSON.stringify(["-s", serial, ...args]), "utf8").toString("base64"),
      "-TimeoutSeconds",
      String(Math.max(1, Math.ceil(timeout / 1_000))),
    ],
    { ...settings, timeout: timeout + 10_000 },
  );
}

function sleep(milliseconds) {
  const wait = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(wait, 0, 0, milliseconds);
}

function verifySyntheticCameraLaunch() {
  assertUi(process.platform === "win32", "synthetic-camera process proof currently requires Windows");
  const result = run(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "Get-CimInstance Win32_Process -Filter \"Name='emulator.exe'\" | Select-Object ProcessId,ExecutablePath,CommandLine | ConvertTo-Json -Compress",
    ],
  );
  const parsed = JSON.parse(result.stdout.trim());
  const processes = Array.isArray(parsed) ? parsed : [parsed];
  const port = serial.slice("emulator-".length);
  const fixture = path.resolve(syntheticCameraFixture);
  const expectedCameraArgument = `-camera-back imagefile:${fixture}`.toLowerCase();
  const match = processes.find((entry) => {
    const command = String(entry?.CommandLine ?? "").replaceAll('"', "").toLowerCase();
    return command.includes(`-port ${port}`) && command.includes(expectedCameraArgument);
  });
  assertUi(Boolean(match), "running emulator is not bound to the declared synthetic imagefile camera source");
  const command = String(match.CommandLine ?? "").replaceAll('"', "");
  assertUi(!/\bwebcam\b/iu.test(command), "running emulator exposes a host webcam");
  assertUi(command.toLowerCase().includes("-camera-front none"), "front camera is not disabled for the synthetic run");
  return {
    verified: true,
    source_type: "imagefile",
    fixture_path: fixture,
    fixture_sha256: sha256(readFileSync(fixture)),
    emulator_process_id: Number(match.ProcessId),
    emulator_command_sha256: sha256(command),
  };
}

function parseNodes(xml) {
  const nodes = [];
  for (const match of xml.matchAll(/<node\b([^>]*)>/gu)) {
    const attrs = {};
    for (const attr of match[1].matchAll(/([\w-]+)="([^"]*)"/gu)) {
      attrs[attr[1]] = xmlDecode(attr[2]);
    }
    const bounds = attrs.bounds?.match(/^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/u);
    if (bounds) attrs.coordinates = bounds.slice(1).map(Number);
    nodes.push(attrs);
  }
  return nodes;
}

function dumpUi(label = "current", persist = false) {
  const remote = "/sdcard/nyaya_saathi_ui.xml";
  let result;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    result = boundedAdb(
      ["shell", "timeout", "-k", "2", "15", "uiautomator", "dump", remote],
      { allowFailure: true, timeout: 20_000 },
    );
    if (result.status === 0) break;
    boundedAdb(
      ["shell", "pkill", "-9", "uiautomator"],
      { allowFailure: true, timeout: 5_000 },
    );
    sleep(1_000);
  }
  if (result?.status !== 0) throw new Error("uiautomator dump failed after retries");
  lastXml = shell(["cat", remote]).stdout;
  if (!lastXml.includes("<hierarchy")) throw new Error("uiautomator returned invalid XML");
  if (persist) writeFileSync(path.join(evidenceDirectory, `${safeName(label)}.xml`), lastXml, "utf8");
  const nodes = parseNodes(lastXml);
  const right = Math.max(...nodes.map((node) => node.coordinates?.[2] ?? 0));
  const bottom = Math.max(...nodes.map((node) => node.coordinates?.[3] ?? 0));
  if (right > 0 && bottom > 0) screen = { width: right, height: bottom };
  const navigation = nodes.find((node) =>
    node["resource-id"] === "android:id/navigationBarBackground" && node.coordinates,
  );
  systemNavigationTop = navigation && navigation.coordinates[0] === 0 &&
      navigation.coordinates[1] > screen.height * 0.5
    ? navigation.coordinates[1]
    : null;
  return { xml: lastXml, nodes };
}

function screenshot(label) {
  const result = adb(["exec-out", "screencap", "-p"], { encoding: null, timeout: 20_000 });
  writeFileSync(path.join(evidenceDirectory, `${safeName(label)}.png`), result.stdout);
}

function nodeForId(nodes, id, occurrence = 0) {
  const matches = nodes.filter((node) =>
    (node["resource-id"] === id || node["resource-id"]?.endsWith(`:id/${id}`)) &&
    hasSafeTapArea(node),
  );
  return matches[occurrence];
}

function safeTapBottom() {
  return systemNavigationTop === null
    ? screen.height - Math.max(160, Math.floor(screen.height * 0.10))
    : systemNavigationTop - 16;
}

function hasSafeTapArea(node) {
  if (!node?.coordinates) return false;
  const [left, top, right, bottom] = node.coordinates;
  return right > left && bottom > top && top < safeTapBottom();
}

function nodeForText(nodes, fragment) {
  const wanted = fragment.toLowerCase();
  const matches = nodes.filter((node) =>
    hasSafeTapArea(node) && node.clickable === "true" &&
    `${node.text ?? ""} ${node["content-desc"] ?? ""}`.toLowerCase().includes(wanted),
  );
  return matches.find((node) => node.class === "android.widget.Button") ?? matches[0];
}

function tapNode(node, { settle = 500 } = {}) {
  if (!node?.coordinates) throw new Error("attempted to tap a missing UI node");
  const [left, top, right, bottom] = node.coordinates;
  const x = Math.floor((left + right) / 2);
  const y = Math.min(Math.floor((top + bottom) / 2), safeTapBottom() - 1, bottom - 1);
  if (y <= top) throw new Error("UI node has no safely tappable area above system navigation");
  shell(["input", "tap", String(x), String(y)]);
  if (settle > 0) sleep(settle);
}

function scrollForward() {
  shell(["input", "keyevent", "KEYCODE_PAGE_DOWN"]);
  sleep(350);
}

function scrollBackward() {
  const x = Math.floor(screen.width / 2);
  const startY = Math.max(120, Math.floor(screen.height * 0.2));
  const endY = Math.min(safeTapBottom() - 80, Math.floor(screen.height * 0.85));
  assertUi(endY > startY, "screen is too small for a safe backward scroll");
  shell([
    "input", "swipe",
    String(x), String(startY), String(x), String(endY), "250",
  ]);
  sleep(350);
}

function scrollToTop() {
  for (let index = 0; index < 12; index += 1) scrollBackward();
}

function waitForId(id, { timeout = 10_000, occurrence = 0, scroll = false } = {}) {
  const deadline = Date.now() + timeout;
  let scrollCount = 0;
  let inspectionCount = 0;
  while (Date.now() < deadline || inspectionCount < MIN_UI_INSPECTION_ATTEMPTS) {
    inspectionCount += 1;
    const { nodes } = dumpUi();
    const node = nodeForId(nodes, id, occurrence);
    if (node) return node;
    if (scroll && scrollCount < 10) {
      scrollForward();
      scrollCount += 1;
    } else {
      sleep(300);
    }
  }
  throw new Error(`UI id not found: ${id}`);
}

function waitForPermissionDenyControl(timeout = 10_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const nodes = dumpUi().nodes;
    const deny =
      nodeForId(nodes, "permission_deny_button") ??
      nodeForText(nodes, "Don’t allow") ??
      nodeForText(nodes, "Don't allow");
    if (deny) return deny;
    sleep(300);
  }
  throw new Error("permission denial control was not shown within bounded wait");
}

function maybeAllowPermissionPrompt(timeout = 6_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const nodes = dumpUi().nodes;
    const allow =
      nodeForId(nodes, "permission_allow_foreground_only_button") ??
      nodeForId(nodes, "permission_allow_one_time_button") ??
      nodeForId(nodes, "permission_allow_button") ??
      nodeForText(nodes, "While using the app") ??
      nodeForText(nodes, "Only this time") ??
      nodeForText(nodes, "Allow");
    if (allow) {
      tapNode(allow, { settle: 800 });
      return true;
    }
    if (
      nodes.some((node) => node.package === "com.android.camera2") ||
      nodeForId(nodes, "visible_video_capture_root")
    ) return false;
    sleep(250);
  }
  return false;
}

function tapId(id, settings = {}) {
  tapNode(
    waitForId(id, { scroll: true, timeout: SCROLL_NAVIGATION_TIMEOUT_MS, ...settings }),
    { settle: settings.settle ?? 500 },
  );
}

function tapStableId(id, settings = {}) {
  const resolvedSettings = { scroll: true, timeout: SCROLL_NAVIGATION_TIMEOUT_MS, ...settings };
  waitForId(id, resolvedSettings);
  sleep(350);
  tapNode(waitForId(id, { ...resolvedSettings, timeout: 15_000 }));
}

function waitForText(fragment, timeout = 10_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const state = dumpUi();
    const node = nodeForText(state.nodes, fragment);
    if (node) return node;
    if (state.xml.toLowerCase().includes(fragment.toLowerCase())) return { textOnly: true };
    sleep(300);
  }
  throw new Error(`UI text not found: ${fragment}`);
}

function tapText(fragment, { timeout = 10_000, scroll = false } = {}) {
  const deadline = Date.now() + (scroll ? Math.max(timeout, SCROLL_NAVIGATION_TIMEOUT_MS) : timeout);
  let scrollCount = 0;
  while (Date.now() < deadline) {
    const node = nodeForText(dumpUi().nodes, fragment);
    if (node) return tapNode(node);
    if (scroll && scrollCount < 10) {
      scrollForward();
      scrollCount += 1;
    } else {
      sleep(300);
    }
  }
  throw new Error(`clickable UI text not found: ${fragment}`);
}

function tapIdWhileTextVisible(id, fragment, timeout = 15_000) {
  const deadline = Date.now() + timeout;
  const wanted = fragment.toLowerCase();
  while (Date.now() < deadline) {
    const state = dumpUi();
    const node = nodeForId(state.nodes, id);
    if (node && state.xml.toLowerCase().includes(wanted)) return tapNode(node);
    sleep(300);
  }
  throw new Error(`UI id was not visible while expected text remained: ${id}`);
}

function tapVisibleText(fragment, timeout = 10_000) {
  const deadline = Date.now() + timeout;
  const wanted = fragment.toLowerCase();
  let inspectionCount = 0;
  while (Date.now() < deadline || inspectionCount < MIN_UI_INSPECTION_ATTEMPTS) {
    inspectionCount += 1;
    const matches = dumpUi().nodes.filter((node) =>
      node.coordinates &&
      `${node.text ?? ""} ${node["content-desc"] ?? ""}`.toLowerCase().includes(wanted),
    );
    const node = matches.find((value) => value.clickable === "true") ?? matches[0];
    if (node) return tapNode(node);
    sleep(300);
  }
  throw new Error(`visible UI text not found: ${fragment}`);
}

function maybeTapVisibleText(fragment, timeout = 2_000) {
  try {
    tapVisibleText(fragment, timeout);
    return true;
  } catch {
    return false;
  }
}

function tapDocumentPickerTitle(expectedFile, timeout = 10_000) {
  const deadline = Date.now() + timeout;
  let inspectionCount = 0;
  while (Date.now() < deadline || inspectionCount < MIN_UI_INSPECTION_ATTEMPTS) {
    inspectionCount += 1;
    const { nodes } = dumpUi();
    const title = nodes.find((value) =>
      value["resource-id"] === "android:id/title" &&
      value.text === expectedFile && value.coordinates,
    );
    const item = title && nodes.find((value) => {
      if (
        value["resource-id"] !== "com.android.documentsui:id/item_root" ||
        !value.coordinates
      ) return false;
      const [left, top, right, bottom] = value.coordinates;
      const [titleLeft, titleTop, titleRight, titleBottom] = title.coordinates;
      return titleLeft >= left && titleTop >= top &&
        titleRight <= right && titleBottom <= bottom;
    });
    if (item) {
      tapNode(item);
      return;
    }
    sleep(300);
  }
  throw new Error(`DocumentsUI title not found: ${expectedFile}`);
}

function openDownloadsRoot(expectedFile = null) {
  const initial = dumpUi();
  if (expectedFile && initial.xml.toLowerCase().includes(expectedFile.toLowerCase())) return;
  const rootControl = initial.nodes.find((node) =>
    node.coordinates && /show roots|navigation drawer|locations/iu.test(
      `${node.text ?? ""} ${node["content-desc"] ?? ""}`,
    ),
  );
  if (rootControl) tapNode(rootControl);
  if (!maybeTapVisibleText("Downloads", 5_000)) {
    const refreshed = expectedFile ? dumpUi() : null;
    const exactRecentFile = refreshed?.nodes.some((node) =>
      node["resource-id"] === "android:id/title" &&
      node.text === expectedFile && node.coordinates,
    );
    if (exactRecentFile) return;
    throw new Error("DocumentsUI Downloads location was not available");
  }
  if (expectedFile) waitForText(expectedFile, 8_000);
}

function readZipEntries(value) {
  let eocd = -1;
  for (let offset = value.length - 22; offset >= Math.max(0, value.length - 65_557); offset -= 1) {
    if (value.readUInt32LE(offset) === 0x06054b50) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) throw new Error("exported incident pack has no ZIP directory");
  const entryCount = value.readUInt16LE(eocd + 10);
  let offset = value.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let index = 0; index < entryCount; index += 1) {
    if (value.readUInt32LE(offset) !== 0x02014b50) throw new Error("invalid ZIP central directory");
    const method = value.readUInt16LE(offset + 10);
    const compressedSize = value.readUInt32LE(offset + 20);
    const uncompressedSize = value.readUInt32LE(offset + 24);
    const nameLength = value.readUInt16LE(offset + 28);
    const extraLength = value.readUInt16LE(offset + 30);
    const commentLength = value.readUInt16LE(offset + 32);
    const localOffset = value.readUInt32LE(offset + 42);
    const name = value.subarray(offset + 46, offset + 46 + nameLength).toString("utf8");
    if (value.readUInt32LE(localOffset) !== 0x04034b50) throw new Error(`invalid ZIP local entry: ${name}`);
    const localNameLength = value.readUInt16LE(localOffset + 26);
    const localExtraLength = value.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = value.subarray(dataStart, dataStart + compressedSize);
    const data = method === 0 ? Buffer.from(compressed) : method === 8 ? inflateRawSync(compressed) : null;
    if (!data || data.length !== uncompressedSize) throw new Error(`unsupported or invalid ZIP entry: ${name}`);
    entries.set(name, data);
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function tapFirstUnidentifiedButton() {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const node = dumpUi().nodes.find((value) =>
      value.class === "android.widget.Button" && value.clickable === "true" &&
      !value["resource-id"] && value.coordinates &&
      value.coordinates[3] - value.coordinates[1] >= 32,
    );
    if (node) {
      tapNode(node);
      return;
    }
    scrollForward();
  }
  throw new Error("dynamic route button not found after scrolling");
}

function setText(id, value, append = false) {
  if (!/^[A-Za-z0-9 ._-]+$/u.test(value)) throw new Error(`unsafe adb text fixture: ${value}`);
  tapNode(waitForId(id, { scroll: true }));
  shell(["input", "keyevent", "KEYCODE_MOVE_END"]);
  if (!append) {
    const deletes = Array.from({ length: 80 }, () => "KEYCODE_DEL");
    shell(["input", "keyevent", ...deletes]);
  }
  shell(["input", "text", value.replaceAll(" ", "%s")]);
  shell(["input", "keyevent", "KEYCODE_BACK"]);
  sleep(250);
}

function pressBack() {
  shell(["input", "keyevent", "KEYCODE_BACK"]);
  sleep(500);
}

function cancelExternalPicker() {
  pressBack();
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const { nodes } = dumpUi();
    if (nodes.some((node) => node.package === PACKAGE)) return;
    const waitForSystemApp = nodeForId(nodes, "aerr_wait");
    if (waitForSystemApp) {
      tapNode(waitForSystemApp);
      sleep(1_000);
      continue;
    }
    if (nodes.some((node) => node.package === "com.google.android.documentsui")) {
      pressBack();
      continue;
    }
    sleep(300);
  }
  throw new Error("external picker did not return to Nyaya Saathi after cancellation");
}

function startMain() {
  shell(["am", "force-stop", PACKAGE]);
  shell(["am", "start", "-W", "-f", "0x10008000", "-n", MAIN_ACTIVITY], { timeout: 30_000 });
  waitForId("help_now_button", { timeout: 15_000, scroll: true });
}

function resumeMain() {
  shell(["am", "start", "-W", "-f", "0x10008000", "-n", MAIN_ACTIVITY], { timeout: 30_000 });
  const nodes = dumpUi().nodes;
  if (!nodeForId(nodes, "help_now_button")) {
    const startOver = nodeForId(nodes, "start_over_action");
    assertUi(Boolean(startOver), "main task could not return to its entry panel");
    tapNode(startOver);
  }
  waitForId("help_now_button", { timeout: 15_000, scroll: true });
}

function ensureEnglishMain() {
  startMain();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (dumpUi().xml.includes("Help me now")) return;
    tapStableId("language_button");
    sleep(1_000);
  }
  throw new Error("main screen did not return to English after bounded language toggles");
}

function assertUi(condition, message) {
  if (!condition) throw new Error(message);
}

function hasAppCrashOrAnr(source) {
  if (new RegExp(`ANR in ${PACKAGE.replaceAll(".", "\\.")}`, "iu").test(source)) return true;
  if (new RegExp(`Cmdline:\\s+${PACKAGE.replaceAll(".", "\\.")}`, "iu").test(source)) return true;
  for (const match of source.matchAll(/FATAL EXCEPTION/gu)) {
    const block = source.slice(match.index, match.index + 8_000);
    if (block.includes(`Process: ${PACKAGE}`)) return true;
  }
  return false;
}

function hasAppExitCrashOrAnr(source) {
  return /\breason=(?:4|5|6)\b/iu.test(source);
}

function readExitInfo() {
  return shell(["dumpsys", "activity", "exit-info", PACKAGE]).stdout;
}

function uiText(id, occurrence = 0) {
  const node = waitForId(id, { occurrence });
  return node.text ?? node["content-desc"] ?? "";
}

function capture(label) {
  dumpUi(label, true);
  screenshot(label);
}

async function journey(name, action) {
  if (!REQUIRED_JOURNEYS.includes(name)) throw new Error(`undeclared journey: ${name}`);
  if (!selectedJourneys.includes(name)) return;
  const started = Date.now();
  try {
    await action();
    journeys.push({ name, status: "PASS", duration_ms: Date.now() - started });
  } catch (error) {
    try { capture(`failure_${name}`); } catch {}
    journeys.push({ name, status: "FAIL", duration_ms: Date.now() - started, error: error.message });
    throw error;
  }
}

function dialogButton(which) {
  tapNode(waitForId(which === "positive" ? "button1" : "button2", { timeout: 8_000 }));
}

function choosePreviousMonthFirstDay() {
  tapId("incident_event_editor_date");
  const previousDeadline = Date.now() + 8_000;
  let previous = null;
  while (Date.now() < previousDeadline && !previous) {
    const nodes = dumpUi().nodes;
    previous = nodeForId(nodes, "prev") ?? nodeForText(nodes, "Previous month");
    if (!previous) sleep(250);
  }
  if (!previous) throw new Error("date picker previous-month control was not available");
  tapNode(previous);
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    const day = dumpUi().nodes.find((node) =>
      node.text === "1" && node.clickable === "true" && node.enabled === "true" && node.coordinates,
    );
    if (day) {
      tapNode(day);
      dialogButton("positive");
      return;
    }
    sleep(250);
  }
  throw new Error("previous-month day 1 was not available in the date picker");
}

function checkPermissionState(permission, expectedGranted) {
  const output = shell(["dumpsys", "package", PACKAGE]).stdout;
  const escaped = permission.replaceAll(".", "\\.");
  const match = output.match(new RegExp(`${escaped}:\\s+granted=(true|false)\\b`, "u"));
  if (!match) {
    assertUi(!expectedGranted, `${permission} granted state was not reported by Package Manager`);
    const requestedStart = output.indexOf("requested permissions:");
    const installStart = output.indexOf("install permissions:", requestedStart);
    assertUi(requestedStart >= 0 && installStart > requestedStart, "Package Manager permission sections were missing");
    const requestedBlock = output.slice(requestedStart, installStart);
    assertUi(requestedBlock.includes(permission), `${permission} was not requested by the installed package`);
    return;
  }
  assertUi(match[1] === String(expectedGranted), `${permission} grant state was not ${expectedGranted}`);
}

function checkPermissionDenied() {
  checkPermissionState("android.permission.RECORD_AUDIO", false);
}

function checkCameraPermissionDenied() {
  checkPermissionState("android.permission.CAMERA", false);
}

function visibleAudioServiceDump() {
  return shell(["dumpsys", "activity", "services", PACKAGE]).stdout;
}

function assertVisibleAudioServiceRunning() {
  const output = visibleAudioServiceDump();
  assertUi(
    output.includes(`${PACKAGE}/.ForegroundAudioCaptureService`) &&
      /isForeground=true|foregroundServiceType=0x80/iu.test(output),
    "visible microphone foreground service is not running",
  );
}

function assertVisibleAudioServiceStopped() {
  assertUi(
    !visibleAudioServiceDump().includes(`${PACKAGE}/.ForegroundAudioCaptureService`),
    "visible microphone foreground service is still running",
  );
}

function visibleAudioNotificationRecord() {
  const output = shell(["dumpsys", "notification", "--noredact"]).stdout;
  const packageMarker = `pkg=${PACKAGE} `;
  const packageIndex = output.indexOf(packageMarker);
  if (packageIndex < 0) return "";
  const recordStart = output.lastIndexOf("NotificationRecord(", packageIndex);
  if (recordStart < 0) return "";
  const nextRecord = output.indexOf("NotificationRecord(", packageIndex + packageMarker.length);
  return output.slice(
    recordStart,
    nextRecord >= 0 ? nextRecord : Math.min(output.length, recordStart + 6_000),
  );
}

function waitForVisibleAudioServiceStopped(timeout = 15_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (!visibleAudioServiceDump().includes(`${PACKAGE}/.ForegroundAudioCaptureService`)) return;
    sleep(200);
  }
  throw new Error("visible microphone foreground service did not stop");
}

function waitForVisibleAudioService(timeout = 10_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const output = visibleAudioServiceDump();
    if (
      output.includes(`${PACKAGE}/.ForegroundAudioCaptureService`) &&
      /isForeground=true|foregroundServiceType=0x80/iu.test(output)
    ) {
      return;
    }
    sleep(200);
  }
  throw new Error("visible microphone foreground service did not start");
}

function visibleAudioJournal() {
  const result = shell(
    ["run-as", PACKAGE, "cat", "no_backup/visible-audio-session-v1/session.json"],
    { allowFailure: true },
  );
  assertUi(result.status === 0 && result.stdout.trim(), "visible audio session journal is missing");
  return JSON.parse(result.stdout);
}

function activeCaptureTemp() {
  const listing = shell(
    ["run-as", PACKAGE, "ls", "-1", "no_backup/incident-capture-temp-v1"],
    { allowFailure: true },
  );
  if (listing.status !== 0) {
    const absent = shell(
      ["run-as", PACKAGE, "test", "!", "-e", "no_backup/incident-capture-temp-v1"],
      { allowFailure: true },
    );
    assertUi(absent.status === 0, "visible-audio temp inspection failed");
    return null;
  }
  if (!listing.stdout.trim()) return null;
  const names = listing.stdout.trim().split(/\r?\n/u).filter((name) =>
    /^audio-[0-9a-f-]{36}\.m4a\.pending$/u.test(name)
  );
  assertUi(names.length === 1, "visible audio has more than one plaintext temp file");
  const relative = `no_backup/incident-capture-temp-v1/${names[0]}`;
  const size = shell(
    ["run-as", PACKAGE, "stat", "-c", "%s", relative],
    { allowFailure: true },
  );
  const bytes = Number(size.stdout.trim());
  assertUi(size.status === 0 && Number.isSafeInteger(bytes) && bytes >= 0, "visible audio temp size could not be parsed");
  return { line: `${bytes} ${relative}`, bytes };
}

function visibleVideoCaptureTemp() {
  const relative = "no_backup/visible-video-capture-temp.mp4";
  const siblings = shell(
    ["run-as", PACKAGE, "find", "no_backup", "-maxdepth", "1", "-type", "f", "-name", "visible-video-capture-*"],
    { allowFailure: true },
  );
  assertUi(siblings.status === 0, "visible-video temp inspection failed");
  const names = siblings.stdout.split(/\r?\n/gu).map((name) => name.trim()).filter(Boolean);
  if (names.length === 0) return null;
  assertUi(
    JSON.stringify(names) === JSON.stringify([relative]),
    `visible video created a nonexact temp path: ${names.join(",")}`,
  );
  const status = shell(
    ["run-as", PACKAGE, "stat", "-c", "%s", relative],
    { allowFailure: true },
  );
  if (status.status !== 0) {
    const afterStat = shell(
      ["run-as", PACKAGE, "find", "no_backup", "-maxdepth", "1", "-type", "f", "-name", "visible-video-capture-*"],
      { allowFailure: true },
    );
    assertUi(afterStat.status === 0, "visible-video temp reinspection failed");
    const afterNames = afterStat.stdout.split(/\r?\n/gu).map((name) => name.trim()).filter(Boolean);
    if (afterNames.length === 0) return null;
    assertUi(false, "visible video temp listing and stat disagree");
  }
  const bytes = Number(status.stdout.trim());
  assertUi(
    Number.isSafeInteger(bytes) && bytes >= 0 && bytes <= 15 * 1024 * 1024,
    "visible video temp size is invalid",
  );
  return { relative, bytes };
}

function waitForVisibleVideoTemp(expectedPresent, timeout = 12_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = visibleVideoCaptureTemp();
    if (Boolean(value) === expectedPresent) return value;
    sleep(200);
  }
  throw new Error(
    `visible video temp did not become ${expectedPresent ? "present" : "absent"}`,
  );
}

function waitForDisplayRotation(expected, timeout = 8_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const output = shell(["dumpsys", "window", "displays"]).stdout;
    const match = output.match(/\bmRotation=ROTATION_(0|90|180|270)\b/u);
    if (match && match[1] === expected) return;
    sleep(200);
  }
  throw new Error(`display did not reach ROTATION_${expected}`);
}

function incidentPackBlobCount() {
  const listing = shell(
    ["run-as", PACKAGE, "ls", "-1", "no_backup/incident-pack-v1"],
    { allowFailure: true },
  );
  if (listing.status !== 0) {
    const absent = shell(
      ["run-as", PACKAGE, "test", "!", "-e", "no_backup/incident-pack-v1"],
      { allowFailure: true },
    );
    assertUi(absent.status === 0, "incident-pack blob inspection failed");
    return 0;
  }
  return listing.stdout
    .split(/\r?\n/gu)
    .filter((name) => /^incident-pack-[0-9a-f-]{36}\.enc$/u.test(name.trim()))
    .length;
}

function incidentPackBlobNames() {
  const listing = shell(
    ["run-as", PACKAGE, "ls", "-1", "no_backup/incident-pack-v1"],
    { allowFailure: true },
  );
  if (listing.status !== 0) {
    const absent = shell(
      ["run-as", PACKAGE, "test", "!", "-e", "no_backup/incident-pack-v1"],
      { allowFailure: true },
    );
    assertUi(absent.status === 0, "incident-pack blob-name inspection failed");
    return [];
  }
  return listing.stdout
    .split(/\r?\n/gu)
    .map((name) => name.trim())
    .filter((name) => /^incident-pack-[0-9a-f-]{36}\.enc$/u.test(name))
    .sort();
}

function mediaReviewPlaintextNames() {
  const listing = shell(
    ["run-as", PACKAGE, "ls", "-1", "cache"],
    { allowFailure: true },
  );
  assertUi(listing.status === 0, "media-review cache inspection failed");
  if (!listing.stdout.trim()) return [];
  const candidates = listing.stdout
    .split(/\r?\n/gu)
    .map((name) => name.trim())
    .filter((name) => name.startsWith("incident-pack-review-"));
  for (const name of candidates) {
    assertUi(
      /^incident-pack-review-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:m4a|mp4)(?:\.pending)?$/u.test(name),
      `unexpected media-review cache file: ${name}`,
    );
  }
  return candidates.sort();
}

function appPrivateFileNames() {
  const listing = shell(
    ["run-as", PACKAGE, "find", ".", "-type", "f"],
    { allowFailure: true },
  );
  assertUi(listing.status === 0, "app-private file inspection failed");
  if (!listing.stdout.trim()) return [];
  return listing.stdout
    .split(/\r?\n/gu)
    .map((name) => name.trim())
    .filter(Boolean)
    .sort();
}

function assertReviewPrivateFileDelta(
  baseline,
  expectedNames,
  label,
  additionalExpectedPaths = [],
) {
  const added = appPrivateFileNames().filter((name) => !baseline.has(name));
  const expected = [
    ...expectedNames.map((name) => `./cache/${name}`),
    ...additionalExpectedPaths,
  ].sort();
  assertUi(
    JSON.stringify(added) === JSON.stringify(expected),
    `${label}: unexpected app-private file delta: ${added.join(",") || "none"}`,
  );
}

function waitForMediaReviewPlaintextCount(expected, timeout = 10_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const names = mediaReviewPlaintextNames();
    if (names.length === expected) return names;
    sleep(200);
  }
  throw new Error(`media-review plaintext count did not become ${expected}`);
}

function waitForTextWithScroll(fragment, timeout = 10_000) {
  let scrollCount = 0;
  let inspectionCount = 0;
  scrollToTop();
  const deadline = Date.now() + Math.max(timeout, SCROLL_NAVIGATION_TIMEOUT_MS);
  while (Date.now() < deadline || inspectionCount < MIN_UI_INSPECTION_ATTEMPTS) {
    inspectionCount += 1;
    if (dumpUi().xml.toLowerCase().includes(fragment.toLowerCase())) return;
    if (scrollCount < 12) {
      scrollForward();
      scrollCount += 1;
    } else {
      sleep(300);
    }
  }
  throw new Error(`UI text not found after scrolling: ${fragment}`);
}

function assertScrollTextOrder(firstFragment, secondFragment) {
  const firstWanted = firstFragment.toLowerCase();
  const secondWanted = secondFragment.toLowerCase();
  let firstSeen = false;
  let scrollCount = 0;
  let inspectionCount = 0;
  scrollToTop();
  const deadline = Date.now() + SCROLL_NAVIGATION_TIMEOUT_MS;
  while (Date.now() < deadline || inspectionCount < MIN_UI_INSPECTION_ATTEMPTS) {
    inspectionCount += 1;
    const xml = dumpUi().xml.toLowerCase();
    const firstIndex = xml.indexOf(firstWanted);
    const secondIndex = xml.indexOf(secondWanted);
    if (firstIndex >= 0 && secondIndex >= 0) {
      assertUi(firstIndex < secondIndex, `${firstFragment} did not appear before ${secondFragment}`);
      return;
    }
    if (secondIndex >= 0 && !firstSeen) {
      assertUi(false, `${secondFragment} appeared before ${firstFragment}`);
    }
    if (firstIndex >= 0) firstSeen = true;
    if (secondIndex >= 0) {
      assertUi(firstSeen, `${firstFragment} was not seen before ${secondFragment}`);
      return;
    }
    if (scrollCount < 12) {
      scrollForward();
      scrollCount += 1;
    } else {
      sleep(300);
    }
  }
  throw new Error(`scroll order could not be established: ${firstFragment} before ${secondFragment}`);
}

function assertTextAbsentAcrossScroll(fragment) {
  const wanted = fragment.toLowerCase();
  scrollToTop();
  for (let scrollCount = 0; scrollCount <= 12; scrollCount += 1) {
    assertUi(
      !dumpUi().xml.toLowerCase().includes(wanted),
      `${fragment} remained visible after deletion`,
    );
    if (scrollCount < 12) scrollForward();
  }
}

try {
  adb(["start-server"]);
  adb(["wait-for-device"], { timeout: 30_000 });
  const deviceState = adb(["get-state"]).stdout.trim();
  assertUi(deviceState === "device", `emulator is not ready: ${deviceState}`);
  const qemu = shell(["getprop", "ro.kernel.qemu"]).stdout.trim();
  assertUi(qemu === "1", "target is not a QEMU Android emulator");
  environment = {
    serial,
    qemu,
    sdk: shell(["getprop", "ro.build.version.sdk"]).stdout.trim(),
    abi: shell(["getprop", "ro.product.cpu.abi"]).stdout.trim(),
    kernel: shell(["uname", "-a"]).stdout.trim(),
    test_mode: "fresh_install_only",
    upgrade_compatibility: "upgrade_compatibility_not_tested",
  };
  assertUi(environment.sdk === "36", `expected API 36, got ${environment.sdk}`);
  assertUi(environment.abi === "x86_64", `expected x86_64, got ${environment.abi}`);
  if (videoJourneySelected) {
    environment.synthetic_camera = verifySyntheticCameraLaunch();
  }
  const size = shell(["wm", "size"]).stdout.match(/(\d+)x(\d+)/u);
  if (size) screen = { width: Number(size[1]), height: Number(size[2]) };

  originalSettings = {
    font_scale: shell(["settings", "get", "system", "font_scale"]).stdout.trim(),
    accelerometer_rotation: shell(["settings", "get", "system", "accelerometer_rotation"]).stdout.trim(),
    user_rotation: shell(["settings", "get", "system", "user_rotation"]).stdout.trim(),
    airplane_mode_on: shell(["settings", "get", "global", "airplane_mode_on"]).stdout.trim(),
  };

  adb(["root"], { allowFailure: true, timeout: 30_000 });
  adb(["wait-for-device"], { timeout: 30_000 });
  shell(["cmd", "connectivity", "airplane-mode", "enable"], { allowFailure: true });
  shell(["svc", "wifi", "disable"]);
  const mobileDataDisable = shell(["svc", "data", "disable"], { allowFailure: true });
  const interfaces = shell(["ls", "/sys/class/net"]).stdout.split(/\s+/u);
  assertUi(interfaces.includes("eth0"), "emulator has no eth0 interface for deterministic offline proof");
  shell(["ip", "link", "set", "eth0", "down"]);
  const probe = shell(["ping", "-c", "1", "-W", "2", "1.1.1.1"], { allowFailure: true, timeout: 10_000 });
  networkProbe = {
    command: "ping -c 1 -W 2 1.1.1.1",
    exit_code: probe.status,
    stderr: probe.stderr.trim(),
    mobile_data_disable: {
      exit_code: mobileDataDisable.status,
      stderr: mobileDataDisable.stderr.trim(),
    },
  };
  assertUi(probe.status !== 0, "external-network probe unexpectedly succeeded");

  adb(["uninstall", PACKAGE], { allowFailure: true, timeout: 30_000 });
  const absent = shell(["pm", "path", PACKAGE], { allowFailure: true });
  assertUi(absent.status !== 0 || !absent.stdout.includes("package:"), "fresh-install precondition failed");
  adb(["install", "-t", apkPath], { timeout: 120_000 });
  installed = true;
  const packageDump = shell(["dumpsys", "package", PACKAGE]).stdout;
  assertUi(packageDump.includes("versionCode=25"), "installed versionCode is not 25");
  assertUi(packageDump.includes("versionName=0.23.0-useful-guidance-sandbox"), "installed versionName is not exact");
  const requested = [...packageDump.matchAll(/android\.permission\.[A-Z_]+/gu)].map((match) => match[0]);
  assertUi(requested.includes("android.permission.CAMERA"), "CAMERA permission is missing");
  const dangerousForbidden = ["INTERNET", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "FOREGROUND_SERVICE_CAMERA", "READ_CONTACTS", "SEND_SMS", "CALL_PHONE"];
  for (const permission of dangerousForbidden) assertUi(!requested.includes(`android.permission.${permission}`), `forbidden permission requested: ${permission}`);
  checkPermissionDenied();
  checkCameraPermissionDenied();
  checkPermissionState("android.permission.POST_NOTIFICATIONS", false);
  adb(["logcat", "-c"]);

  await journey("launch_english", async () => {
    startMain();
    const xml = dumpUi().xml;
    assertUi(xml.includes("Help me now") && xml.includes("Prepare beforehand"), "English entrances are missing");
    capture("launch_english");
  });

  await journey("finder_useful_card", async () => {
    startMain();
    tapId("help_now_button");
    setText("quick_finder_input", "money lost online fraud");
    tapId("quick_finder_find_button");
    tapText("Money lost to online fraud");
    waitForId("destination_title", { timeout: 12_000 });
    assertUi(uiText("destination_title").includes("Money lost to online fraud"), "useful finder card did not open");
    waitForTextWithScroll("I want to report a financial cyber fraud immediately.");
    waitForTextWithScroll("Call 1930");
    waitForTextWithScroll("Do not pay recovery agents");
    waitForTextWithScroll("Reporting quickly does not guarantee recovery.");
    waitForTextWithScroll("Indian Cyber Crime Coordination Centre");
    capture("finder_useful_card");
    pressBack();
    startMain();
    tapId("help_now_button");
    const input = waitForId("quick_finder_input");
    const inputValue = input.text ?? "";
    assertUi(inputValue === "" || inputValue === input.hint, "finder query survived process relaunch");
  });

  await journey("finder_safe_fallback", async () => {
    startMain();
    tapId("help_now_button");
    setText("quick_finder_input", "zyxwv unmatched situation");
    tapId("quick_finder_find_button");
    waitForId("quick_finder_unknown", { timeout: 10_000, scroll: true });
    assertUi(
      dumpUi().xml.includes("No close guide found. Browse common situations or open general help."),
      "safe no-match message is missing",
    );
    capture("finder_safe_fallback");
  });

  await journey("guidance_library_browse", async () => {
    startMain();
    tapId("prepare_before_button");
    tapId("choose_delhi");
    tapId("explore_more_situations", { scroll: true });
    setText("coverage_search_input", "missing child");
    tapId("coverage_search_button");
    tapText("A child is missing");
    waitForId("destination_title", { timeout: 12_000 });
    assertUi(uiText("destination_title").includes("A child is missing"), "guidance-library card did not open");
    waitForTextWithScroll("This is a missing-child report.");
    waitForTextWithScroll("Give a recent photo");
    waitForTextWithScroll("Do not wait 24 hours");
    waitForTextWithScroll("The mandatory-FIR advisory concerns missing children");
    waitForTextWithScroll("Ministry of Home Affairs child-safety advisory");
    capture("guidance_library_browse");
  });

  await journey("prepare_and_rapid_routes", async () => {
    startMain();
    tapId("prepare_before_button");
    tapId("choose_delhi");
    setText("situation_description", "Money lost to online fraud");
    tapId("match_description_button");
    waitForId("destination_title", { timeout: 10_000 });
    assertUi(
      uiText("destination_title").includes("Money lost to online fraud"),
      "Prepare typed description did not open the exact useful card",
    );
    pressBack();
    tapId("fir_option");
    tapId("action_option_two");
    waitForId("destination_title", { timeout: 10_000 });
    assertUi(
      uiText("destination_title").includes("Police refuse to record my complaint"),
      "guided FIR-refusal choice did not open its specific useful card",
    );
    pressBack();
    pressBack();
    startMain();
    tapId("prepare_before_button");
    tapId("choose_delhi");
    tapId("questioning_option");
    tapId("action_option_one");
    waitForId("destination_title", { timeout: 10_000 });
    pressBack();
    pressBack();
    startMain();
    tapId("help_now_button");
    for (const group of ["rapid_stopped_group", "rapid_search_station_group", "rapid_report_crowd_group"]) {
      tapId(group, { scroll: true });
      waitForId("rapid_detail_question", { timeout: 8_000 });
      tapFirstUnidentifiedButton();
      waitForId("destination_title", { timeout: 10_000 });
      pressBack();
      tapId("rapid_back_to_groups", { scroll: true });
    }
    capture("prepare_and_rapid_routes");
  });

  await journey("notebook_persistence", async () => {
    startMain();
    tapId("prepare_before_button");
    tapId("choose_delhi");
    tapId("questioning_option");
    tapId("action_option_one");
    tapId("start_private_note_button", { scroll: true, timeout: 30_000 });
    setText("note_station_area", "Regression Station");
    setText("note_officer_details", "Officer Test 000");
    setText("note_vehicle_details", "TEST 0000");
    setText("note_events", "Synthetic regression event");
    setText("note_outcome", "Synthetic outcome");
    tapStableId("save_private_note_button");
    waitForId("open_incident_pack_button", { timeout: 10_000, scroll: true });
    startMain();
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    assertUi(uiText("note_station_area") === "Regression Station", "saved note did not reopen");
    setText("note_events", " Updated", true);
    tapStableId("save_private_note_button");
    startMain();
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    const reopenedEvents =
      waitForId("note_events", { timeout: 10_000, scroll: true }).text ?? "";
    assertUi(
      reopenedEvents.endsWith(" Updated"),
      "edited note did not persist after reopening",
    );
    tapId("export_private_note_button", { scroll: true });
    dialogButton("positive");
    sleep(1_000);
    cancelExternalPicker();
    waitForId("save_private_note_button", { timeout: 10_000, scroll: true });
    scrollToTop();
    tapId("delete_private_note_button", { scroll: true });
    dialogButton("positive");
    startMain();
    tapId("open_notebook_button");
    waitForId("notebook_empty", { timeout: 10_000 });
    capture("notebook_persistence");
  });

  await journey("incident_evidence_pack", async () => {
    const fixtureName = "nyaya-saathi-synthetic-incident.txt";
    const remoteFixture = `/sdcard/Download/${fixtureName}`;
    const remoteExport = "/sdcard/Download/nyaya-saathi-incident-pack.zip";
    const remoteTamper = "/data/local/tmp/nyaya-saathi-incident-tampered.enc";
    const fixtureBytes = Buffer.from(
      "SYNTHETIC INCIDENT PACK REGRESSION\nNO REAL PERSON OR EVENT\n",
      "utf8",
    );
    const localFixture = path.join(evidenceDirectory, "synthetic-incident-fixture.txt");
    const localExport = path.join(evidenceDirectory, "incident-pack-export.zip");
    const localOriginalBlob = path.join(evidenceDirectory, "incident-pack-original.enc");
    const localTamperedBlob = path.join(evidenceDirectory, "incident-pack-tampered.enc");
    writeFileSync(localFixture, fixtureBytes);
    shell(["rm", "-f", remoteFixture, remoteExport]);
    shell(["rm", "-f", remoteTamper]);
    adb(["push", localFixture, remoteFixture], { timeout: 30_000 });

    shell(["pm", "grant", PACKAGE, "android.permission.RECORD_AUDIO"]);
    startMain();
    tapId("open_audio_lab_button", { scroll: true });
    tapId("audio_lab_start_button", { scroll: true });
    dialogButton("positive");
    waitForText("RECORDING", 10_000);
    sleep(2_000);
    tapId("audio_lab_stop_button", { scroll: true });
    waitForText("encrypted and saved", 12_000);
    assertUi(
      dumpUi().nodes.filter((node) => node["resource-id"]?.endsWith(":id/audio_item_title")).length === 1,
      "synthetic Audio Lab recording was not saved",
    );

    startMain();
    tapId("prepare_before_button");
    tapId("choose_delhi");
    tapId("questioning_option");
    tapId("action_option_one");
    tapId("start_private_note_button", { scroll: true, timeout: 30_000 });
    setText("note_station_area", "Synthetic Pack Station");
    setText("note_events", "Synthetic attachment regression");
    tapStableId("save_private_note_button");
    waitForId("open_incident_pack_button", { timeout: 10_000, scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    assertUi(incidentPackBlobCount() === 0, "new incident pack was not empty");

    // INCIDENT_EVIDENCE_PACK_CASE:IMPORT_CANCEL_BEGIN
    tapId("incident_pack_add_document_button", { scroll: true });
    dialogButton("positive");
    sleep(800);
    cancelExternalPicker();
    waitForTextWithScroll("Nothing was added", 12_000);
    assertUi(incidentPackBlobCount() === 0, "cancelled import created an attachment");
    // INCIDENT_EVIDENCE_PACK_CASE:IMPORT_CANCEL_END

    tapId("incident_pack_add_document_button", { scroll: true });
    dialogButton("positive");
    sleep(1_000);
    openDownloadsRoot(fixtureName);
    tapDocumentPickerTitle(fixtureName, 8_000);
    waitForTextWithScroll("Encrypted file copy added", 15_000);
    assertUi(incidentPackBlobCount() === 1, "selected file copy did not enter encrypted storage");
    waitForTextWithScroll(fixtureName, 15_000);

    // INCIDENT_EVIDENCE_PACK_CASE:CIPHERTEXT_TAMPER_BEGIN
    const initialPackListing = shell(
      ["run-as", PACKAGE, "ls", "-1", "no_backup/incident-pack-v1"],
      { allowFailure: true },
    );
    assertUi(initialPackListing.status === 0, "run-as could not inspect the populated incident-pack directory");
    assertUi(
      initialPackListing.stdout.split(/\r?\n/u).includes("incident-pack-index.v1.enc"),
      "populated incident pack has no encrypted index",
    );
    const encryptedBlobs = initialPackListing.stdout
      .split(/\r?\n/u)
      .filter((name) => /^incident-pack-[0-9a-f-]{36}\.enc$/u.test(name));
    assertUi(encryptedBlobs.length === 1, "expected exactly one encrypted attachment before tamper test");
    const appBlob = `no_backup/incident-pack-v1/${encryptedBlobs[0]}`;
    const originalBlob = adb(
      ["exec-out", "run-as", PACKAGE, "cat", appBlob],
      { encoding: null, timeout: 30_000 },
    ).stdout;
    assertUi(Buffer.isBuffer(originalBlob) && originalBlob.length > 32, "encrypted attachment could not be read for mutation testing");
    writeFileSync(localOriginalBlob, originalBlob);
    const tamperedBlob = Buffer.from(originalBlob);
    tamperedBlob[Math.floor(tamperedBlob.length / 2)] ^= 0x01;
    writeFileSync(localTamperedBlob, tamperedBlob);
    adb(["push", localTamperedBlob, remoteTamper], { timeout: 30_000 });
    shell(["chmod", "0644", remoteTamper]);
    shell(["run-as", PACKAGE, "cp", remoteTamper, appBlob]);

    tapId("incident_pack_export_button", { scroll: true });
    dialogButton("positive");
    sleep(800);
    openDownloadsRoot();
    tapVisibleText("Save", 8_000);
    if (maybeTapVisibleText("Replace", 1_500)) sleep(500);
    waitForTextWithScroll("was not exported", 20_000);
    const failedExportSize = shell(["stat", "-c", "%s", remoteExport], { allowFailure: true });
    assertUi(
      failedExportSize.status !== 0 || Number(failedExportSize.stdout.trim()) === 0,
      "authentication failure exposed usable plaintext in the destination",
    );

    adb(["push", localOriginalBlob, remoteTamper], { timeout: 30_000 });
    shell(["chmod", "0644", remoteTamper]);
    shell(["run-as", PACKAGE, "cp", remoteTamper, appBlob]);
    shell(["rm", "-f", remoteTamper, remoteExport]);
    // INCIDENT_EVIDENCE_PACK_CASE:CIPHERTEXT_TAMPER_END

    // INCIDENT_EVIDENCE_PACK_CASE:AUDIO_COPY_INDEPENDENCE_BEGIN
    tapId("incident_pack_add_audio_button", { scroll: true });
    dialogButton("positive");
    tapVisibleText("Lab recording 1", 8_000);
    waitForTextWithScroll("Encrypted Audio Lab copy added", 15_000);
    assertUi(incidentPackBlobCount() === 2, "Audio Lab copy did not enter encrypted storage");
    waitForTextWithScroll("Audio Lab copy 1", 15_000);

    startMain();
    tapId("open_audio_lab_button", { scroll: true });
    tapId("audio_item_delete", { occurrence: 0, scroll: true });
    dialogButton("positive");
    waitForText("Lab recording deleted", 10_000);
    assertUi(
      dumpUi().nodes.filter((node) => node["resource-id"]?.endsWith(":id/audio_item_title")).length === 0,
      "Audio Lab source was not deleted",
    );
    shell(["pm", "revoke", PACKAGE, "android.permission.RECORD_AUDIO"]);

    startMain();
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    assertUi(incidentPackBlobCount() === 2, "incident-pack copies did not survive relaunch");
    waitForTextWithScroll(fixtureName, 15_000);
    waitForTextWithScroll("Audio Lab copy 1", 15_000);
    // INCIDENT_EVIDENCE_PACK_CASE:AUDIO_COPY_INDEPENDENCE_END
    scrollToTop();
    tapId("incident_pack_language_button");
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    assertUi(/[\u0900-\u097f]/u.test(dumpUi().xml), "incident pack did not switch to Hindi");
    tapId("incident_pack_language_button");
    waitForText("Incident pack", 10_000);

    tapId("incident_pack_export_button", { scroll: true });
    dialogButton("positive");
    sleep(800);
    cancelExternalPicker();
    waitForTextWithScroll("No incident pack was exported", 12_000);
    assertUi(
      shell(["test", "-f", remoteExport], { allowFailure: true }).status !== 0,
      "cancelled export created a destination file",
    );

    tapId("incident_pack_export_button", { scroll: true });
    dialogButton("positive");
    sleep(800);
    openDownloadsRoot();
    tapVisibleText("Save", 8_000);
    if (maybeTapVisibleText("Replace", 1_500)) sleep(500);
    waitForTextWithScroll("exported to the destination", 20_000);
    adb(["pull", remoteExport, localExport], { timeout: 30_000 });
    const entries = readZipEntries(readFileSync(localExport));
    for (const name of ["README.txt", "incident-note.txt", "manifest.json"]) {
      assertUi(entries.has(name), `incident-pack ZIP entry missing: ${name}`);
    }
    const manifest = JSON.parse(entries.get("manifest.json").toString("utf8"));
    assertUi(manifest.authenticity_or_admissibility_claim === false, "incident-pack manifest makes an evidentiary claim");
    assertUi(manifest.attachments.length === 2, "incident-pack manifest attachment count changed");
    const pickedAttachment = manifest.attachments.find((value) => value.kind === "picked_file");
    const audioAttachment = manifest.attachments.find((value) => value.kind === "audio_lab_copy");
    assertUi(pickedAttachment && audioAttachment, "incident-pack manifest kinds are incomplete");
    assertUi(
      pickedAttachment.sha256 === sha256(fixtureBytes),
      "incident-pack copied-byte checksum is wrong",
    );
    assertUi(
      pickedAttachment.mime_type_source === "PROVIDER_DECLARED_UNVERIFIED" &&
        audioAttachment.mime_type_source === "APP_FIXED_AUDIO_LAB_COPY",
      "incident-pack MIME provenance labels are wrong",
    );
    assertUi(entries.has(pickedAttachment.zip_entry), "picked-file ZIP entry is missing");
    assertUi(entries.get(pickedAttachment.zip_entry).equals(fixtureBytes), "incident-pack attachment bytes changed");
    assertUi(entries.has(audioAttachment.zip_entry), "Audio Lab ZIP entry is missing");
    assertUi(entries.get(audioAttachment.zip_entry).length > 0, "Audio Lab ZIP entry is empty");
    assertUi(
      audioAttachment.sha256 === sha256(entries.get(audioAttachment.zip_entry)),
      "Audio Lab copied-byte checksum is wrong",
    );

    tapId("incident_pack_item_remove", { occurrence: 0, scroll: true });
    dialogButton("positive");
    waitForTextWithScroll("copy removed", 15_000);
    assertUi(incidentPackBlobCount() === 1, "removing the picked file changed the wrong blob count");
    waitForTextWithScroll("Audio Lab copy 1", 15_000);
    tapId("incident_pack_item_remove", { occurrence: 0, scroll: true });
    dialogButton("positive");
    waitForTextWithScroll("copy removed", 15_000);
    assertUi(incidentPackBlobCount() === 0, "removed incident-pack copies remained encrypted");
    waitForTextWithScroll("No files are attached", 15_000);

    tapId("incident_pack_add_document_button", { scroll: true });
    dialogButton("positive");
    sleep(800);
    openDownloadsRoot(fixtureName);
    tapDocumentPickerTitle(fixtureName, 8_000);
    waitForTextWithScroll("Encrypted file copy added", 15_000);
    assertUi(incidentPackBlobCount() === 1, "re-added file copy did not enter encrypted storage");
    // INCIDENT_EVIDENCE_PACK_CASE:NOTE_DELETE_CASCADE_BEGIN
    tapId("incident_pack_back_button", { scroll: true });
    scrollToTop();
    tapId("delete_private_note_button", { scroll: true });
    dialogButton("positive");
    startMain();
    tapId("open_notebook_button");
    waitForId("notebook_empty", { timeout: 10_000 });
    const afterNoteDelete = shell(
      ["run-as", PACKAGE, "ls", "-1", "no_backup/incident-pack-v1"],
      { allowFailure: true },
    );
    assertUi(afterNoteDelete.status === 0, "note deletion made the incident store unverifiable");
    assertUi(
      !afterNoteDelete.stdout.split(/\r?\n/u).some((name) => /^incident-pack-[0-9a-f-]{36}\.enc$/u.test(name)),
      "note deletion left an encrypted attachment blob",
    );
    // INCIDENT_EVIDENCE_PACK_CASE:NOTE_DELETE_CASCADE_END
    capture("incident_evidence_pack");
  });

  await journey("foreground_incident_capture", async () => {
    const remoteExport = "/sdcard/Download/nyaya-saathi-incident-pack.zip";
    const localExport = path.join(evidenceDirectory, "foreground-capture-export.zip");
    shell(["rm", "-f", remoteExport]);

    startMain();
    tapId("prepare_before_button");
    tapId("choose_delhi");
    tapId("questioning_option");
    tapId("action_option_one");
    tapId("start_private_note_button", { scroll: true, timeout: 30_000 });
    setText("note_station_area", "Synthetic Capture Station");
    setText("note_events", "Synthetic foreground capture regression");
    tapStableId("save_private_note_button");
    tapId("open_incident_pack_button", { scroll: true });
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    assertUi(incidentPackBlobCount() === 0, "new foreground-capture pack was not empty");

    // FOREGROUND_CAPTURE_CASE:AUDIO_CANCEL_BEGIN
    tapId("incident_capture_record_audio_button", { scroll: true });
    dialogButton("negative");
    waitForText("Nothing was recorded", 8_000);
    assertUi(incidentPackBlobCount() === 0, "cancelled audio disclosure created an attachment");
    // FOREGROUND_CAPTURE_CASE:AUDIO_CANCEL_END

    // FOREGROUND_CAPTURE_CASE:PERMISSION_DENIAL_BEGIN
    shell(["pm", "grant", PACKAGE, "android.permission.POST_NOTIFICATIONS"]);
    shell(["pm", "revoke", PACKAGE, "android.permission.RECORD_AUDIO"], { allowFailure: true });
    shell(["pm", "clear-permission-flags", PACKAGE, "android.permission.RECORD_AUDIO", "user-set"], { allowFailure: true });
    shell(["pm", "clear-permission-flags", PACKAGE, "android.permission.RECORD_AUDIO", "user-fixed"], { allowFailure: true });
    tapId("incident_capture_record_audio_button", { scroll: true });
    dialogButton("positive");
    const deny = waitForPermissionDenyControl();
    tapNode(deny);
    waitForTextWithScroll("Microphone access is off", 8_000);
    checkPermissionDenied();
    assertUi(incidentPackBlobCount() === 0, "microphone denial created an attachment");
    // FOREGROUND_CAPTURE_CASE:PERMISSION_DENIAL_END

    // FOREGROUND_CAPTURE_CASE:BACKGROUND_CONTINUITY_BEGIN
    shell(["pm", "grant", PACKAGE, "android.permission.RECORD_AUDIO"]);
    tapId("incident_capture_record_audio_button", { scroll: true });
    dialogButton("positive");
    waitForText("RECORDING", 10_000);
    sleep(2_000);
    assertVisibleAudioServiceRunning();
    const tempBeforeBackground = activeCaptureTemp();
    assertUi(tempBeforeBackground && tempBeforeBackground.bytes > 0, "active audio temp file is empty");
    shell(["input", "keyevent", "KEYCODE_HOME"]);
    sleep(2_000);
    assertVisibleAudioServiceRunning();
    const tempWhileBackgrounded = activeCaptureTemp();
    assertUi(
      tempWhileBackgrounded && tempWhileBackgrounded.bytes > tempBeforeBackground.bytes,
      "backgrounded visible audio did not continue writing the same bounded temp file",
    );
    assertUi(incidentPackBlobCount() === 0, "backgrounded recording was saved before Stop and save");
    resumeMain();
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    waitForText("RECORDING", 10_000);
    assertVisibleAudioServiceRunning();
    // FOREGROUND_CAPTURE_CASE:BACKGROUND_CONTINUITY_END

    // FOREGROUND_CAPTURE_CASE:EXPLICIT_AUDIO_SAVE_BEGIN
    tapId("incident_capture_stop_audio_button", { settle: 0 });
    // FOREGROUND_CAPTURE_CASE:ROTATION_DURING_AUDIO_SAVE_BEGIN
    shell(["settings", "put", "system", "accelerometer_rotation", "0"]);
    shell(["settings", "put", "system", "user_rotation", "1"]);
    waitForDisplayRotation("90");
    dumpUi();
    assertUi(screen.width > screen.height, "landscape recreation was not observed during audio save");
    shell(["settings", "put", "system", "user_rotation", "0"]);
    waitForDisplayRotation("0");
    dumpUi();
    assertUi(screen.height > screen.width, "portrait recreation was not observed after audio save");
    waitForTextWithScroll("Audio encrypted and saved", 15_000);
    assertUi(incidentPackBlobCount() === 1, "explicitly stopped audio was not saved");
    assertVisibleAudioServiceStopped();
    const tempAfterSave = shell(
      ["run-as", PACKAGE, "ls", "-A", "no_backup/incident-capture-temp-v1"],
      { allowFailure: true },
    );
    assertUi(
      tempAfterSave.status !== 0 || tempAfterSave.stdout.trim() === "",
      "saved audio left a plaintext temporary file",
    );
    // FOREGROUND_CAPTURE_CASE:ROTATION_DURING_AUDIO_SAVE_END
    // FOREGROUND_CAPTURE_CASE:EXPLICIT_AUDIO_SAVE_END

    // FOREGROUND_CAPTURE_CASE:PHOTO_CANCEL_BEGIN
    tapId("incident_capture_take_photo_button", { scroll: true });
    dialogButton("negative");
    waitForTextWithScroll("No photo was saved", 12_000);
    assertUi(incidentPackBlobCount() === 1, "cancelled photo disclosure created an attachment");
    // FOREGROUND_CAPTURE_CASE:PHOTO_CANCEL_END

    // FOREGROUND_CAPTURE_CASE:PHOTO_REVIEW_SAVE_BEGIN
    tapId("incident_capture_take_photo_button", { scroll: true });
    dialogButton("positive");
    const photoPermissionHandled = maybeAllowPermissionPrompt();
    assertUi(photoPermissionHandled, "photo-before-video did not request CAMERA permission");
    sleep(2_000);
    shell(["input", "keyevent", "KEYCODE_CAMERA"]);
    sleep(2_000);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const cameraNodes = dumpUi().nodes;
      if (nodeForId(cameraNodes, "incident_capture_photo_review")) break;
      const acceptPhoto =
        nodeForId(cameraNodes, "done_button") ??
        nodeForId(cameraNodes, "review_done") ??
        nodeForText(cameraNodes, "Done") ??
        nodeForText(cameraNodes, "OK") ??
        nodeForText(cameraNodes, "Use photo");
      if (acceptPhoto) {
        tapNode(acceptPhoto, { settle: 1_000 });
      } else if (cameraNodes.some((node) => node.package === "com.android.camera2") && attempt === 0) {
        shell(["input", "keyevent", "KEYCODE_ENTER"]);
        sleep(1_000);
      } else {
        sleep(1_000);
      }
    }
    waitForId("incident_capture_photo_review", { timeout: 20_000, scroll: true });
    assertUi(incidentPackBlobCount() === 1, "camera preview was saved before owner review");
    tapId("incident_capture_use_photo_button", { scroll: true });
    waitForTextWithScroll("Photo encrypted and saved", 15_000);
    assertUi(incidentPackBlobCount() === 2, "accepted camera preview was not saved");
    // FOREGROUND_CAPTURE_CASE:PHOTO_REVIEW_SAVE_END

    startMain();
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    waitForTextWithScroll("Foreground audio recording", 15_000);
    waitForTextWithScroll("Camera preview photo", 15_000);
    scrollToTop();
    tapId("incident_pack_language_button");
    waitForId("incident_capture_record_audio_button", { timeout: 10_000, scroll: true });
    assertUi(/[ऀ-ॿ]/u.test(dumpUi().xml), "foreground capture controls did not switch to Hindi");
    scrollToTop();
    tapId("incident_pack_language_button");
    waitForText("Capture now", 10_000);

    tapId("incident_pack_export_button", { scroll: true });
    dialogButton("positive");
    sleep(800);
    openDownloadsRoot();
    tapVisibleText("Save", 8_000);
    if (maybeTapVisibleText("Replace", 1_500)) sleep(500);
    waitForTextWithScroll("exported to the destination", 20_000);
    adb(["pull", remoteExport, localExport], { timeout: 30_000 });
    const entries = readZipEntries(readFileSync(localExport));
    const manifest = JSON.parse(entries.get("manifest.json").toString("utf8"));
    const capturedAudio = manifest.attachments.find((value) => value.kind === "foreground_audio_capture");
    const capturedPhoto = manifest.attachments.find((value) => value.kind === "foreground_photo_capture");
    assertUi(manifest.authenticity_or_admissibility_claim === false, "capture export makes an evidentiary claim");
    assertUi(capturedAudio && capturedPhoto, "capture export kinds are incomplete");
    assertUi(
      capturedAudio.capture_provenance === "APP_FOREGROUND_AUDIO_OWNER_STARTED" &&
        capturedPhoto.capture_provenance === "SYSTEM_CAMERA_RETURNED_PREVIEW_OWNER_ACCEPTED",
      "capture provenance labels are wrong",
    );
    assertUi(entries.get(capturedAudio.zip_entry).length > 0, "captured audio ZIP entry is empty");
    const photoBytes = entries.get(capturedPhoto.zip_entry);
    assertUi(
      photoBytes.length > 2 && photoBytes[0] === 0xff && photoBytes[1] === 0xd8,
      "captured photo ZIP entry is not JPEG",
    );
    assertUi(capturedAudio.sha256 === sha256(entries.get(capturedAudio.zip_entry)), "captured audio checksum is wrong");
    assertUi(capturedPhoto.sha256 === sha256(photoBytes), "captured photo checksum is wrong");

    tapId("incident_pack_back_button", { scroll: true });
    scrollToTop();
    tapId("delete_private_note_button", { scroll: true });
    dialogButton("positive");
    startMain();
    tapId("open_notebook_button");
    waitForId("notebook_empty", { timeout: 10_000 });
    const captureDeletionListing = shell(
      ["run-as", PACKAGE, "ls", "-1", "no_backup/incident-pack-v1"],
      { allowFailure: true },
    );
    assertUi(captureDeletionListing.status === 0, "capture deletion could not inspect app-private incident-pack storage");
    assertUi(
      !captureDeletionListing.stdout.split(/\r?\n/gu).some((name) => /^incident-pack-[0-9a-f-]{36}\.enc$/u.test(name.trim())),
      "deleting the capture note left an encrypted audio or photo blob",
    );
    capture("foreground_incident_capture");
  });

  await journey("visible_audio_continuity", async () => {
    // Reset notification consent before launch because Android may kill the app
    // when a runtime permission is revoked.
    shell(["pm", "grant", PACKAGE, "android.permission.RECORD_AUDIO"]);
    shell(["pm", "revoke", PACKAGE, "android.permission.POST_NOTIFICATIONS"], { allowFailure: true });
    shell(["pm", "clear-permission-flags", PACKAGE, "android.permission.POST_NOTIFICATIONS", "user-set"], { allowFailure: true });
    shell(["pm", "clear-permission-flags", PACKAGE, "android.permission.POST_NOTIFICATIONS", "user-fixed"], { allowFailure: true });
    startMain();
    tapId("prepare_before_button");
    tapId("choose_delhi");
    tapId("questioning_option");
    tapId("action_option_one");
    tapId("start_private_note_button", { scroll: true, timeout: 30_000 });
    setText("note_station_area", "Synthetic Continuity Station");
    setText("note_events", "Synthetic visible audio continuity regression");
    tapStableId("save_private_note_button");
    tapId("open_incident_pack_button", { scroll: true });
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    assertUi(incidentPackBlobCount() === 0, "new continuity pack was not empty");

    // VISIBLE_AUDIO_CASE:NOTIFICATION_DENIAL_BEGIN
    tapId("incident_capture_record_audio_button", { scroll: true });
    dialogButton("positive");
    const denyNotification = waitForPermissionDenyControl();
    tapNode(denyNotification);
    waitForTextWithScroll("Notifications are off", 8_000);
    checkPermissionState("android.permission.POST_NOTIFICATIONS", false);
    assertVisibleAudioServiceStopped();
    assertUi(activeCaptureTemp() === null, "notification denial left a plaintext temp file");
    assertUi(incidentPackBlobCount() === 0, "notification denial created an attachment");
    // VISIBLE_AUDIO_CASE:NOTIFICATION_DENIAL_END

    // VISIBLE_AUDIO_CASE:LOCK_BACKGROUND_REATTACH_EXACTLY_ONCE_BEGIN
    shell(["pm", "grant", PACKAGE, "android.permission.POST_NOTIFICATIONS"]);
    tapId("incident_capture_record_audio_button", { scroll: true });
    dialogButton("positive");
    waitForVisibleAudioService();
    waitForText("RECORDING", 10_000);
    sleep(2_000);
    const beforeLock = activeCaptureTemp();
    assertUi(beforeLock && beforeLock.bytes > 0, "visible audio did not create bounded plaintext");
    assertUi(incidentPackBlobCount() === 0, "visible audio published before Stop and save");
    shell(["input", "keyevent", "KEYCODE_SLEEP"]);
    sleep(3_000);
    assertVisibleAudioServiceRunning();
    const whileLocked = activeCaptureTemp();
    assertUi(whileLocked && whileLocked.bytes > beforeLock.bytes, "locked-screen audio did not continue");
    shell(["input", "keyevent", "KEYCODE_WAKEUP"]);
    shell(["wm", "dismiss-keyguard"], { allowFailure: true });
    resumeMain();
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    waitForText("RECORDING", 10_000);
    const liveSession = visibleAudioJournal();
    assertUi(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(
        liveSession.session_id,
      ),
      "visible audio session id is not a canonical UUID",
    );
    tapId("incident_capture_stop_audio_button", { settle: 0 });
    shell([
      "run-as", PACKAGE, "am", "startservice",
      "--user", "0",
      "-n", `${PACKAGE}/.ForegroundAudioCaptureService`,
      "-a", `${PACKAGE}.VISIBLE_AUDIO_STOP_AND_SAVE`,
      "--es", "visible_audio_expected_session_id", liveSession.session_id,
    ]);
    waitForTextWithScroll("Audio encrypted and saved", 20_000);
    waitForVisibleAudioServiceStopped();
    assertUi(incidentPackBlobCount() === 1, "duplicate Stop created zero or multiple encrypted items");
    assertUi(activeCaptureTemp() === null, "explicit Stop left plaintext behind");
    // VISIBLE_AUDIO_CASE:LOCK_BACKGROUND_REATTACH_EXACTLY_ONCE_END

    // VISIBLE_AUDIO_CASE:HINDI_NOTIFICATION_BEGIN
    scrollToTop();
    tapId("incident_pack_language_button");
    waitForId("incident_capture_record_audio_button", { timeout: 10_000, scroll: true });
    tapId("incident_capture_record_audio_button", { scroll: true });
    dialogButton("positive");
    waitForVisibleAudioService();
    const notificationRecord = visibleAudioNotificationRecord();
    assertUi(
      notificationRecord.includes(`pkg=${PACKAGE} `) &&
        notificationRecord.includes("id=21001") &&
        notificationRecord.includes("channel=visible_audio_capture_v1") &&
        notificationRecord.includes("actions=1") &&
        notificationRecord.includes("startService") &&
        /[\u0900-\u097f]/u.test(notificationRecord),
      "Hindi visible-audio notification or Stop action is missing",
    );
    tapId("incident_capture_stop_audio_button", { scroll: true, settle: 0 });
    waitForVisibleAudioServiceStopped();
    assertUi(incidentPackBlobCount() === 2, "Hindi notification Stop did not save exactly one item");
    // VISIBLE_AUDIO_CASE:HINDI_NOTIFICATION_END

    // VISIBLE_AUDIO_CASE:PROCESS_DEATH_DISCARD_BEGIN
    scrollToTop();
    tapId("incident_pack_language_button");
    waitForText("Capture now", 10_000);
    tapId("incident_capture_record_audio_button", { scroll: true });
    dialogButton("positive");
    waitForVisibleAudioService();
    sleep(2_000);
    assertUi(activeCaptureTemp() !== null, "process-death case did not start audio");
    shell(["am", "force-stop", PACKAGE]);
    assertVisibleAudioServiceStopped();
    startMain();
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    waitForTextWithScroll("Recording was interrupted", 10_000);
    assertUi(activeCaptureTemp() === null, "process-death recovery left plaintext behind");
    assertUi(incidentPackBlobCount() === 2, "process death created a phantom saved item");
    // VISIBLE_AUDIO_CASE:PROCESS_DEATH_DISCARD_END

    // VISIBLE_AUDIO_CASE:DELETE_EVERYTHING_ACTIVE_BEGIN
    tapId("incident_capture_record_audio_button", { scroll: true });
    dialogButton("positive");
    waitForVisibleAudioService();
    shell(["input", "keyevent", "KEYCODE_HOME"]);
    resumeMain();
    tapId("open_notebook_button");
    tapId("delete_everything_button", { scroll: true });
    dialogButton("positive");
    waitForId("notebook_empty", { timeout: 15_000 });
    waitForVisibleAudioServiceStopped();
    assertUi(activeCaptureTemp() === null, "Delete everything left active plaintext audio");
    assertUi(incidentPackBlobCount() === 0, "Delete everything left encrypted incident items");
    // VISIBLE_AUDIO_CASE:DELETE_EVERYTHING_ACTIVE_END
    capture("visible_audio_continuity");
  });

  await journey("saved_incident_media_review", async () => {
    // SAVED_MEDIA_REVIEW_CASE:EXPLICIT_AUDIO_PHOTO_REVIEW_BEGIN
    const fixtureName = "nyaya-saathi-review-metadata.txt";
    const remoteFixture = `/sdcard/Download/${fixtureName}`;
    const remoteMutated = "/data/local/tmp/nyaya-saathi-review-mutated.enc";
    const localFixture = path.join(evidenceDirectory, fixtureName);
    const localOriginal = path.join(evidenceDirectory, "review-audio-original.enc");
    const localMutated = path.join(evidenceDirectory, "review-audio-mutated.enc");
    writeFileSync(
      localFixture,
      Buffer.from("SYNTHETIC REVIEW METADATA FIXTURE\nNO REAL PERSON OR EVENT\n", "utf8"),
    );
    shell(["rm", "-f", remoteFixture, remoteMutated]);
    adb(["push", localFixture, remoteFixture], { timeout: 30_000 });
    shell(["pm", "grant", PACKAGE, "android.permission.RECORD_AUDIO"]);
    shell(["pm", "grant", PACKAGE, "android.permission.POST_NOTIFICATIONS"]);

    startMain();
    tapId("prepare_before_button");
    tapId("choose_delhi");
    tapId("questioning_option");
    tapId("action_option_one");
    tapId("start_private_note_button", { scroll: true, timeout: 30_000 });
    setText("note_station_area", "Synthetic Review Station");
    setText("note_events", "Synthetic saved media review regression");
    tapStableId("save_private_note_button");
    tapId("open_incident_pack_button", { scroll: true });
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    assertUi(incidentPackBlobCount() === 0, "new media-review pack was not empty");
    assertUi(mediaReviewPlaintextNames().length === 0, "review plaintext existed before an explicit action");

    const beforeAudio = new Set(incidentPackBlobNames());
    tapId("incident_capture_record_audio_button", { scroll: true });
    dialogButton("positive");
    waitForVisibleAudioService();
    sleep(20_000);
    tapId("incident_capture_stop_audio_button", { settle: 0 });
    waitForTextWithScroll("Audio encrypted and saved", 20_000);
    waitForVisibleAudioServiceStopped();
    const afterAudio = incidentPackBlobNames();
    const audioBlobNames = afterAudio.filter((name) => !beforeAudio.has(name));
    assertUi(audioBlobNames.length === 1, "saved review audio did not create exactly one encrypted blob");

    const beforePhoto = new Set(afterAudio);
    tapId("incident_capture_take_photo_button", { scroll: true });
    dialogButton("positive");
    maybeAllowPermissionPrompt();
    sleep(2_000);
    shell(["input", "keyevent", "KEYCODE_CAMERA"]);
    sleep(2_000);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const cameraNodes = dumpUi().nodes;
      if (nodeForId(cameraNodes, "incident_capture_photo_review")) break;
      const acceptPhoto =
        nodeForId(cameraNodes, "done_button") ??
        nodeForId(cameraNodes, "review_done") ??
        nodeForText(cameraNodes, "Done") ??
        nodeForText(cameraNodes, "OK") ??
        nodeForText(cameraNodes, "Use photo");
      if (acceptPhoto) {
        tapNode(acceptPhoto, { settle: 1_000 });
      } else if (
        cameraNodes.some((node) => node.package === "com.android.camera2") &&
        attempt === 0
      ) {
        shell(["input", "keyevent", "KEYCODE_ENTER"]);
        sleep(1_000);
      } else {
        sleep(1_000);
      }
    }
    waitForId("incident_capture_photo_review", { timeout: 20_000, scroll: true });
    tapId("incident_capture_use_photo_button", { scroll: true });
    waitForTextWithScroll("Photo encrypted and saved", 15_000);
    const afterPhoto = incidentPackBlobNames();
    const photoBlobNames = afterPhoto.filter((name) => !beforePhoto.has(name));
    assertUi(photoBlobNames.length === 1, "saved review photo did not create exactly one encrypted blob");

    tapId("incident_pack_add_document_button", { scroll: true });
    dialogButton("positive");
    sleep(800);
    openDownloadsRoot(fixtureName);
    tapDocumentPickerTitle(fixtureName, 8_000);
    waitForTextWithScroll("Encrypted file copy added", 15_000);
    assertUi(incidentPackBlobCount() === 3, "review fixture pack does not contain three encrypted items");

    startMain();
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    waitForTextWithScroll("Foreground audio recording", 15_000);
    waitForTextWithScroll("Camera preview photo", 15_000);
    waitForTextWithScroll(fixtureName, 15_000);
    const initialReviewNodes = dumpUi().nodes.filter((node) =>
      node["resource-id"]?.endsWith(":id/incident_pack_item_review"),
    );
    assertUi(initialReviewNodes.length === 2, "imported metadata item received a media-review action");
    assertUi(mediaReviewPlaintextNames().length === 0, "saved media autoplayed after reopening");
    assertUi(!dumpUi().xml.includes("Playing only on this screen"), "saved audio autoplay state was visible");
    const reviewPrivateBaseline = new Set(appPrivateFileNames());

    // SAVED_MEDIA_REVIEW_CASE:AUDIO_STOP_HOME_ROTATION_PROCESS_DEATH_BEGIN
    scrollToTop();
    tapText("Play saved audio", { scroll: true });
    waitForTextWithScroll("Playing only on this screen", 15_000);
    const playingFiles = waitForMediaReviewPlaintextCount(1);
    assertReviewPrivateFileDelta(reviewPrivateBaseline, playingFiles, "saved-audio playback");
    assertUi(!playingFiles[0].endsWith(".pending"), "audio playback exposed a pending cache file");
    assertUi(incidentPackBlobCount() === 3, "opening saved audio changed encrypted storage");
    const playingUi = dumpUi().nodes;
    assertUi(
      nodeForId(playingUi, "incident_capture_record_audio_button")?.enabled === "false" &&
        nodeForId(playingUi, "incident_capture_take_photo_button")?.enabled === "false",
      "capture stayed enabled during saved-audio review",
    );
    tapId("incident_media_review_close_button");
    waitForTextWithScroll("Temporary copy removed", 10_000);
    waitForMediaReviewPlaintextCount(0);
    assertReviewPrivateFileDelta(reviewPrivateBaseline, [], "saved-audio stop cleanup");

    scrollToTop();
    tapText("Play saved audio", { scroll: true });
    waitForTextWithScroll("Playing only on this screen", 15_000);
    waitForMediaReviewPlaintextCount(1);
    shell(["input", "keyevent", "KEYCODE_HOME"]);
    waitForMediaReviewPlaintextCount(0);
    assertReviewPrivateFileDelta(reviewPrivateBaseline, [], "saved-audio Home cleanup");

    resumeMain();
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    scrollToTop();
    tapText("Play saved audio", { scroll: true });
    waitForTextWithScroll("Playing only on this screen", 15_000);
    waitForMediaReviewPlaintextCount(1);
    shell(["settings", "put", "system", "accelerometer_rotation", "0"]);
    shell(["settings", "put", "system", "user_rotation", "1"]);
    waitForDisplayRotation("90");
    waitForMediaReviewPlaintextCount(0);
    assertReviewPrivateFileDelta(reviewPrivateBaseline, [], "saved-audio rotation cleanup");
    shell(["settings", "put", "system", "user_rotation", "0"]);
    waitForDisplayRotation("0");

    waitForTextWithScroll("Play saved audio", 15_000);
    scrollToTop();
    tapText("Play saved audio", { scroll: true });
    waitForTextWithScroll("Playing only on this screen", 15_000);
    waitForMediaReviewPlaintextCount(1);
    shell(["am", "force-stop", PACKAGE]);
    assertUi(mediaReviewPlaintextNames().length === 1, "process-death case did not leave the bounded review file to recover");
    assertReviewPrivateFileDelta(
      reviewPrivateBaseline,
      mediaReviewPlaintextNames(),
      "saved-audio process-death residue",
    );
    shell(["am", "start", "-W", "-f", "0x10008000", "-n", MAIN_ACTIVITY], { timeout: 30_000 });
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    waitForMediaReviewPlaintextCount(0);
    assertReviewPrivateFileDelta(reviewPrivateBaseline, [], "saved-audio next-entry purge");
    assertUi(!dumpUi().xml.includes("Playing only on this screen"), "process-death recovery restored playback");
    // SAVED_MEDIA_REVIEW_CASE:AUDIO_STOP_HOME_ROTATION_PROCESS_DEATH_END

    // SAVED_MEDIA_REVIEW_CASE:PHOTO_MEMORY_ONLY_BEGIN
    scrollToTop();
    tapText("View saved photo", { scroll: true });
    waitForTextWithScroll("This saved photo is open only on this screen", 15_000);
    assertUi(Boolean(waitForId("incident_media_review_image", { timeout: 10_000 })), "saved photo did not become visible");
    assertUi(mediaReviewPlaintextNames().length === 0, "photo review created a plaintext cache file");
    assertReviewPrivateFileDelta(reviewPrivateBaseline, [], "saved-photo memory-only review");
    tapId("incident_media_review_close_button");
    waitForTextWithScroll("Photo closed", 10_000);
    // SAVED_MEDIA_REVIEW_CASE:PHOTO_MEMORY_ONLY_END

    // SAVED_MEDIA_REVIEW_CASE:HINDI_CONTROLS_BEGIN
    scrollToTop();
    tapId("incident_pack_language_button");
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    assertUi(/[\u0900-\u097f]/u.test(dumpUi().xml), "saved-media controls did not switch to Hindi");
    tapId("incident_pack_item_review", { occurrence: 0, scroll: true });
    waitForMediaReviewPlaintextCount(1);
    assertUi(/[\u0900-\u097f]/u.test(dumpUi().xml), "Hindi playback state is missing");
    tapId("incident_media_review_close_button");
    waitForMediaReviewPlaintextCount(0);
    scrollToTop();
    tapId("incident_pack_language_button");
    waitForText("Incident pack", 10_000);
    // SAVED_MEDIA_REVIEW_CASE:HINDI_CONTROLS_END

    // SAVED_MEDIA_REVIEW_CASE:TAMPER_MISSING_FAIL_CLOSED_BEGIN
    const audioRelative = `no_backup/incident-pack-v1/${audioBlobNames[0]}`;
    const originalAudio = adb(
      ["exec-out", "run-as", PACKAGE, "cat", audioRelative],
      { encoding: null, timeout: 30_000 },
    ).stdout;
    assertUi(Buffer.isBuffer(originalAudio) && originalAudio.length > 32, "review audio ciphertext could not be read");
    writeFileSync(localOriginal, originalAudio);
    const mutatedAudio = Buffer.from(originalAudio);
    mutatedAudio[mutatedAudio.length - 1] ^= 0x01;
    writeFileSync(localMutated, mutatedAudio);
    try {
      adb(["push", localMutated, remoteMutated], { timeout: 30_000 });
      shell(["chmod", "0644", remoteMutated]);
      shell(["run-as", PACKAGE, "cp", remoteMutated, audioRelative]);
      scrollToTop();
      tapText("Play saved audio", { scroll: true });
      waitForTextWithScroll("could not be opened", 15_000);
      assertUi(mediaReviewPlaintextNames().length === 0, "tampered audio left plaintext review data");
      assertReviewPrivateFileDelta(reviewPrivateBaseline, [], "tampered-audio cleanup");
    } finally {
      adb(["push", localOriginal, remoteMutated], { timeout: 30_000 });
      shell(["chmod", "0644", remoteMutated]);
      shell(["run-as", PACKAGE, "cp", remoteMutated, audioRelative]);
    }

    let audioMovedAside = false;
    try {
      shell(["run-as", PACKAGE, "mv", audioRelative, `${audioRelative}.missing`]);
      audioMovedAside = true;
      scrollToTop();
      tapText("Play saved audio", { scroll: true });
      waitForTextWithScroll("could not be opened", 15_000);
      assertUi(mediaReviewPlaintextNames().length === 0, "missing audio left plaintext review data");
      assertReviewPrivateFileDelta(
        reviewPrivateBaseline,
        [],
        "missing-audio cleanup",
        [`./${audioRelative}.missing`],
      );
    } finally {
      if (audioMovedAside) {
        shell(["run-as", PACKAGE, "mv", `${audioRelative}.missing`, audioRelative]);
      }
    }
    scrollToTop();
    tapText("Play saved audio", { scroll: true });
    waitForTextWithScroll("Playing only on this screen", 15_000);
    tapId("incident_media_review_close_button");
    waitForMediaReviewPlaintextCount(0);
    // SAVED_MEDIA_REVIEW_CASE:TAMPER_MISSING_FAIL_CLOSED_END

    capture("saved_incident_media_review");
    tapId("incident_pack_back_button", { scroll: true });
    scrollToTop();
    tapId("delete_private_note_button", { scroll: true });
    dialogButton("positive");
    startMain();
    tapId("open_notebook_button");
    waitForId("notebook_empty", { timeout: 10_000 });
    assertUi(incidentPackBlobCount() === 0, "deleting the review note left an encrypted item");
    assertUi(mediaReviewPlaintextNames().length === 0, "deleting the review note left plaintext media");
    shell(["rm", "-f", remoteFixture, remoteMutated]);
    // SAVED_MEDIA_REVIEW_CASE:EXPLICIT_AUDIO_PHOTO_REVIEW_END
  });

  await journey("visible_video_capture_review", async () => {
    const remoteExport = "/sdcard/Download/nyaya-saathi-incident-pack.zip";
    const remoteMutated = "/data/local/tmp/nyaya-saathi-video-mutated.enc";
    const localExport = path.join(evidenceDirectory, "visible-video-incident-pack.zip");
    const localOriginal = path.join(evidenceDirectory, "visible-video-original.enc");
    const localMutated = path.join(evidenceDirectory, "visible-video-mutated.enc");
    shell(["rm", "-f", remoteExport, remoteMutated]);
    shell(["pm", "revoke", PACKAGE, "android.permission.CAMERA"], { allowFailure: true });
    shell(["pm", "revoke", PACKAGE, "android.permission.RECORD_AUDIO"], { allowFailure: true });
    for (const permission of ["android.permission.CAMERA", "android.permission.RECORD_AUDIO"]) {
      shell(["pm", "clear-permission-flags", PACKAGE, permission, "user-set"], { allowFailure: true });
      shell(["pm", "clear-permission-flags", PACKAGE, permission, "user-fixed"], { allowFailure: true });
    }

    startMain();
    tapId("prepare_before_button");
    tapId("choose_delhi");
    tapId("questioning_option");
    tapId("action_option_one");
    tapId("start_private_note_button", { scroll: true, timeout: 30_000 });
    setText("note_station_area", "Synthetic Video Station");
    setText("note_events", "Synthetic visible video regression");
    tapStableId("save_private_note_button");
    tapId("open_incident_pack_button", { scroll: true });
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    assertUi(incidentPackBlobCount() === 0, "new visible-video pack was not empty");
    assertUi(visibleVideoCaptureTemp() === null, "video temp existed before a capture action");
    const reopenVideoPack = () => {
      startMain();
      tapId("open_notebook_button");
      tapId("notebook_note_button", { scroll: true });
      tapId("open_incident_pack_button", { scroll: true });
      waitForId("incident_pack_screen_root", { timeout: 10_000 });
    };

    // VISIBLE_VIDEO_CASE:DISCLOSURE_CANCEL_BEGIN
    tapId("incident_capture_record_video_button", { scroll: true });
    dialogButton("negative");
    waitForTextWithScroll("No video was saved", 8_000);
    assertUi(incidentPackBlobCount() === 0, "cancelled video disclosure created an item");
    assertUi(visibleVideoCaptureTemp() === null, "cancelled disclosure created plaintext");
    // VISIBLE_VIDEO_CASE:DISCLOSURE_CANCEL_END

    // VISIBLE_VIDEO_CASE:CAMERA_DENIAL_BEGIN
    tapId("incident_capture_record_video_button", { scroll: true });
    dialogButton("positive");
    for (let prompt = 0; prompt < 2; prompt += 1) {
      const deadline = Date.now() + 10_000;
      let handled = false;
      while (Date.now() < deadline) {
        const nodes = dumpUi().nodes;
        if (nodes.some((node) => (node.text ?? "").includes("Camera permission is off"))) {
          handled = true;
          break;
        }
        const deny =
          nodeForId(nodes, "permission_deny_button") ??
          nodeForText(nodes, "Don’t allow") ??
          nodeForText(nodes, "Don't allow");
        if (deny) {
          tapNode(deny, { settle: 500 });
          handled = true;
          break;
        }
        sleep(200);
      }
      assertUi(handled, "camera-denial permission flow did not resolve");
      if (dumpUi().xml.includes("Camera permission is off")) break;
    }
    waitForTextWithScroll("Camera permission is off", 10_000);
    checkCameraPermissionDenied();
    assertUi(incidentPackBlobCount() === 0, "camera denial created an encrypted item");
    assertUi(visibleVideoCaptureTemp() === null, "camera denial created plaintext");
    // VISIBLE_VIDEO_CASE:CAMERA_DENIAL_END

    const openSilentRecorder = () => {
      shell(["pm", "grant", PACKAGE, "android.permission.CAMERA"]);
      shell(["pm", "revoke", PACKAGE, "android.permission.RECORD_AUDIO"], { allowFailure: true });
      tapId("incident_capture_record_video_button", { scroll: true });
      dialogButton("positive");
      const deadline = Date.now() + 20_000;
      while (Date.now() < deadline) {
        const nodes = dumpUi().nodes;
        if (nodeForId(nodes, "visible_video_capture_root")) return;
        const deny =
          nodeForId(nodes, "permission_deny_button") ??
          nodeForText(nodes, "Don’t allow") ??
          nodeForText(nodes, "Don't allow");
        if (deny) tapNode(deny, { settle: 500 });
        else sleep(250);
      }
      throw new Error("silent visible-video recorder did not open");
    };

    // VISIBLE_VIDEO_CASE:SILENT_CAPTURE_BEGIN
    openSilentRecorder();
    waitForText("Camera ready", 20_000);
    assertUi(uiText("visible_video_sound_state").includes("Silent video"), "microphone denial was not labelled as silent video");
    const previewNode = waitForId("visible_video_preview", { timeout: 10_000 });
    const [previewLeft, previewTop, previewRight, previewBottom] = previewNode.coordinates;
    assertUi(
      previewRight - previewLeft >= 240 && previewBottom - previewTop >= 180,
      "visible-video preview has no useful visible bounds",
    );
    assertUi(visibleVideoCaptureTemp() === null, "camera preview created plaintext before Start");
    assertUi(incidentPackBlobCount() === 0, "camera preview created an encrypted item");
    tapId("visible_video_start_button");
    waitForText("Recording silent video", 12_000);
    const timerBefore = uiText("visible_video_timer");
    const firstTemp = waitForVisibleVideoTemp(true, 12_000);
    sleep(2_000);
    const timerAfter = uiText("visible_video_timer");
    assertUi(
      timerBefore !== timerAfter && /\d:\d{2}\s*\/\s*1:00/u.test(timerAfter),
      "visible-video timer did not visibly advance",
    );
    const grownTemp = visibleVideoCaptureTemp();
    assertUi(
      grownTemp && grownTemp.bytes > 0 && grownTemp.bytes >= firstTemp.bytes && grownTemp.bytes <= 15 * 1024 * 1024,
      "visible video temp did not remain within its growing hard bound",
    );
    dumpUi("visible_video_recording_state", true);
    assertUi(incidentPackBlobCount() === 0, "recording created an item before Stop and Use video");
    // VISIBLE_VIDEO_CASE:SILENT_CAPTURE_END

    // VISIBLE_VIDEO_CASE:FOREGROUND_LIFECYCLE_CLEANUP_BEGIN
    shell(["input", "keyevent", "KEYCODE_HOME"]);
    waitForVisibleVideoTemp(false, 10_000);
    assertUi(incidentPackBlobCount() === 0, "Home saved an unfinished visible video");
    reopenVideoPack();
    assertUi(visibleVideoCaptureTemp() === null, "incident-pack re-entry found abandoned video plaintext");

    openSilentRecorder();
    waitForText("Camera ready", 20_000);
    tapId("visible_video_start_button");
    waitForText("Recording silent video", 12_000);
    waitForVisibleVideoTemp(true, 12_000);
    shell(["input", "keyevent", "KEYCODE_BACK"]);
    waitForVisibleVideoTemp(false, 10_000);
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    assertUi(incidentPackBlobCount() === 0, "Back saved an unfinished visible video");

    openSilentRecorder();
    waitForText("Camera ready", 20_000);
    tapId("visible_video_start_button");
    waitForText("Recording silent video", 12_000);
    sleep(2_000);
    tapId("visible_video_stop_button");
    waitForText("Video stopped. Nothing is saved yet", 20_000);
    waitForVisibleVideoTemp(true, 8_000);
    tapId("visible_video_retake_button");
    waitForText("Camera ready", 20_000);
    waitForVisibleVideoTemp(false, 10_000);
    assertUi(incidentPackBlobCount() === 0, "Retake saved the rejected visible video");
    tapId("visible_video_discard_button");
    waitForId("incident_pack_screen_root", { timeout: 10_000 });

    openSilentRecorder();
    waitForText("Camera ready", 20_000);
    tapId("visible_video_start_button");
    waitForText("Recording silent video", 12_000);
    waitForVisibleVideoTemp(true, 12_000);
    shell(["settings", "put", "system", "accelerometer_rotation", "0"]);
    shell(["settings", "put", "system", "user_rotation", "1"]);
    waitForDisplayRotation("90");
    waitForVisibleVideoTemp(false, 10_000);
    shell(["settings", "put", "system", "user_rotation", "0"]);
    waitForDisplayRotation("0");
    waitForId("incident_pack_screen_root", { timeout: 15_000 });
    assertUi(incidentPackBlobCount() === 0, "rotation saved an unfinished visible video");

    openSilentRecorder();
    waitForText("Camera ready", 20_000);
    tapId("visible_video_start_button");
    waitForText("Recording silent video", 12_000);
    waitForVisibleVideoTemp(true, 12_000);
    shell(["input", "keyevent", "KEYCODE_SLEEP"]);
    waitForVisibleVideoTemp(false, 10_000);
    shell(["input", "keyevent", "KEYCODE_WAKEUP"]);
    shell(["wm", "dismiss-keyguard"], { allowFailure: true });
    waitForId("incident_pack_screen_root", { timeout: 15_000 });
    assertUi(incidentPackBlobCount() === 0, "screen lock saved an unfinished visible video");

    openSilentRecorder();
    waitForText("Camera ready", 20_000);
    tapId("visible_video_start_button");
    waitForText("Recording silent video", 12_000);
    waitForVisibleVideoTemp(true, 12_000);
    shell(["pm", "revoke", PACKAGE, "android.permission.CAMERA"]);
    sleep(1_000);
    shell(["pm", "grant", PACKAGE, "android.permission.CAMERA"]);
    reopenVideoPack();
    waitForVisibleVideoTemp(false, 10_000);
    assertUi(incidentPackBlobCount() === 0, "permission-loss recovery saved an unfinished visible video");
    // VISIBLE_VIDEO_CASE:FOREGROUND_LIFECYCLE_CLEANUP_END

    // VISIBLE_VIDEO_CASE:HINDI_CONTROLS_BEGIN
    scrollToTop();
    tapId("incident_pack_language_button");
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    openSilentRecorder();
    waitForId("visible_video_capture_root", { timeout: 20_000 });
    assertUi(/[\u0900-\u097f]/u.test(dumpUi().xml), "visible-video controls did not switch to Hindi");
    tapId("visible_video_discard_button", { scroll: true });
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    assertUi(visibleVideoCaptureTemp() === null, "Hindi Discard left video plaintext");
    scrollToTop();
    tapId("incident_pack_language_button");
    waitForText("Incident pack", 10_000);
    // VISIBLE_VIDEO_CASE:HINDI_CONTROLS_END

    // VISIBLE_VIDEO_CASE:EXPLICIT_REVIEW_AND_SAVE_BEGIN
    const beforeVideo = new Set(incidentPackBlobNames());
    openSilentRecorder();
    waitForText("Camera ready", 20_000);
    tapId("visible_video_start_button");
    waitForText("Recording silent video", 12_000);
    sleep(SAVED_VIDEO_RUNTIME_MS);
    assertUi(incidentPackBlobCount() === 0, "visible recording saved before Stop");
    tapId("visible_video_stop_button");
    waitForText("Video stopped. Nothing is saved yet", 20_000);
    const stoppedTemp = waitForVisibleVideoTemp(true, 8_000);
    assertUi(stoppedTemp.bytes > 8 && stoppedTemp.bytes <= 15 * 1024 * 1024, "stopped MP4 size is invalid");
    const stoppedVideoBytes = adb(
      ["exec-out", "run-as", PACKAGE, "cat", stoppedTemp.relative],
      { encoding: null, timeout: 30_000 },
    ).stdout;
    assertUi(
      Buffer.isBuffer(stoppedVideoBytes) &&
        stoppedVideoBytes.length === stoppedTemp.bytes &&
        stoppedVideoBytes.subarray(4, 8).toString("ascii") === "ftyp",
      "stopped capture is not the exact bounded MP4 plaintext",
    );
    const stoppedVideoSha256 = sha256(stoppedVideoBytes);
    assertUi(incidentPackBlobCount() === 0, "Stop saved video without Use video");
    tapId("visible_video_play_button");
    waitForText("Playing the stopped video", 10_000);
    tapId("visible_video_stop_review_button");
    waitForText("Playback stopped. Nothing is saved yet", 10_000);
    assertUi(visibleVideoCaptureTemp() !== null, "review Stop removed the unsaved video before a choice");
    tapId("visible_video_use_button");
    waitForTextWithScroll("Video encrypted and saved", 20_000);
    waitForVisibleVideoTemp(false, 10_000);
    const afterVideo = incidentPackBlobNames();
    const videoBlobNames = afterVideo.filter((name) => !beforeVideo.has(name));
    assertUi(videoBlobNames.length === 1, "Use video did not create exactly one encrypted item");
    // VISIBLE_VIDEO_CASE:EXPLICIT_REVIEW_AND_SAVE_END

    // VISIBLE_VIDEO_CASE:SAVED_PLAYBACK_EXPORT_DELETE_BEGIN
    startMain();
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    waitForTextWithScroll("Foreground video recording", 15_000);
    const reviewBaseline = new Set(appPrivateFileNames());
    tapText("Play saved video", { scroll: true });
    waitForTextWithScroll("Ready. Nothing is playing", 15_000);
    const readyFiles = waitForMediaReviewPlaintextCount(1);
    assertUi(readyFiles[0].endsWith(".mp4"), "saved-video review did not use the exact final MP4 cache suffix");
    assertReviewPrivateFileDelta(reviewBaseline, readyFiles, "saved-video ready state");
    assertUi(!dumpUi().xml.includes("Playing saved video"), "saved video autoplayed after opening");
    tapId("incident_media_review_video_play_button");
    tapIdWhileTextVisible("incident_media_review_video_stop_button", "Playing saved video");
    waitForTextWithScroll("Playback stopped. Temporary copy removed", 10_000);
    waitForMediaReviewPlaintextCount(0);
    assertReviewPrivateFileDelta(reviewBaseline, [], "saved-video explicit Stop cleanup");

    scrollToTop();
    tapText("Play saved video", { scroll: true });
    waitForTextWithScroll("Ready. Nothing is playing", 15_000);
    tapId("incident_media_review_video_play_button");
    waitForTextWithScroll("Playing saved video", 10_000);
    waitForTextWithScroll("Playback finished. Temporary copy removed", 20_000);
    waitForMediaReviewPlaintextCount(0);
    assertReviewPrivateFileDelta(reviewBaseline, [], "saved-video natural completion cleanup");

    scrollToTop();
    tapText("Play saved video", { scroll: true });
    waitForTextWithScroll("Ready. Nothing is playing", 15_000);
    tapId("incident_media_review_video_play_button");
    waitForTextWithScroll("Playing saved video", 10_000);
    shell(["input", "keyevent", "KEYCODE_HOME"]);
    waitForMediaReviewPlaintextCount(0);
    assertReviewPrivateFileDelta(reviewBaseline, [], "saved-video Home cleanup");

    resumeMain();
    tapId("open_notebook_button");
    tapId("notebook_note_button", { scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    tapId("incident_pack_export_button", { scroll: true });
    dialogButton("positive");
    sleep(800);
    openDownloadsRoot();
    tapVisibleText("Save", 8_000);
    if (maybeTapVisibleText("Replace", 1_500)) sleep(500);
    waitForTextWithScroll("exported to the destination", 20_000);
    adb(["pull", remoteExport, localExport], { timeout: 30_000 });
    const entries = readZipEntries(readFileSync(localExport));
    const manifest = JSON.parse(entries.get("manifest.json").toString("utf8"));
    assertUi(manifest.authenticity_or_admissibility_claim === false, "video export makes an evidence claim");
    assertUi(manifest.attachments.length === 1, "video export attachment count is not exact");
    const video = manifest.attachments[0];
    assertUi(
      video.kind === "foreground_video_capture" &&
        video.mime_type === "video/mp4" &&
        video.capture_provenance === "APP_FOREGROUND_VIDEO_OWNER_STARTED",
      "video export kind, MIME or provenance is not exact",
    );
    assertUi(entries.has(video.zip_entry), "video export MP4 entry is missing");
    const videoBytes = entries.get(video.zip_entry);
    assertUi(
      videoBytes.length === video.byte_count &&
        videoBytes.length <= 15 * 1024 * 1024 &&
        videoBytes.subarray(4, 8).toString("ascii") === "ftyp" &&
        video.sha256 === sha256(videoBytes) &&
        video.sha256 === stoppedVideoSha256,
      "exported video bytes, MP4 signature, bound or checksum is invalid",
    );

    // VISIBLE_VIDEO_CASE:TAMPER_MISSING_FAIL_CLOSED_BEGIN
    const videoRelative = `no_backup/incident-pack-v1/${videoBlobNames[0]}`;
    const originalVideo = adb(
      ["exec-out", "run-as", PACKAGE, "cat", videoRelative],
      { encoding: null, timeout: 30_000 },
    ).stdout;
    assertUi(Buffer.isBuffer(originalVideo) && originalVideo.length > 32, "video ciphertext could not be read");
    writeFileSync(localOriginal, originalVideo);
    const mutatedVideo = Buffer.from(originalVideo);
    mutatedVideo[mutatedVideo.length - 1] ^= 0x01;
    writeFileSync(localMutated, mutatedVideo);
    try {
      adb(["push", localMutated, remoteMutated], { timeout: 30_000 });
      shell(["chmod", "0644", remoteMutated]);
      shell(["run-as", PACKAGE, "cp", remoteMutated, videoRelative]);
      scrollToTop();
      tapText("Play saved video", { scroll: true });
      waitForTextWithScroll("could not be opened", 15_000);
      assertUi(mediaReviewPlaintextNames().length === 0, "tampered video left plaintext review data");
      assertReviewPrivateFileDelta(reviewBaseline, [], "tampered-video cleanup");
    } finally {
      adb(["push", localOriginal, remoteMutated], { timeout: 30_000 });
      shell(["chmod", "0644", remoteMutated]);
      shell(["run-as", PACKAGE, "cp", remoteMutated, videoRelative]);
    }

    let videoMovedAside = false;
    try {
      shell(["run-as", PACKAGE, "mv", videoRelative, `${videoRelative}.missing`]);
      videoMovedAside = true;
      scrollToTop();
      tapText("Play saved video", { scroll: true });
      waitForTextWithScroll("could not be opened", 15_000);
      assertUi(mediaReviewPlaintextNames().length === 0, "missing video left plaintext review data");
      assertReviewPrivateFileDelta(
        reviewBaseline,
        [],
        "missing-video cleanup",
        [`./${videoRelative}.missing`],
      );
    } finally {
      if (videoMovedAside) {
        shell(["run-as", PACKAGE, "mv", `${videoRelative}.missing`, videoRelative]);
      }
    }
    const restoredVideo = adb(
      ["exec-out", "run-as", PACKAGE, "cat", videoRelative],
      { encoding: null, timeout: 30_000 },
    ).stdout;
    assertUi(
      Buffer.isBuffer(restoredVideo) &&
        restoredVideo.length === originalVideo.length &&
        sha256(restoredVideo) === sha256(originalVideo),
      "video ciphertext restoration was not byte-exact",
    );
    // VISIBLE_VIDEO_CASE:TAMPER_MISSING_FAIL_CLOSED_END

    tapId("incident_pack_item_remove", { occurrence: 0, scroll: true });
    dialogButton("positive");
    waitForTextWithScroll("copy removed", 15_000);
    assertUi(incidentPackBlobCount() === 0, "deleting the video left its encrypted blob");
    assertUi(visibleVideoCaptureTemp() === null, "deleting the video created capture plaintext");
    assertUi(mediaReviewPlaintextNames().length === 0, "deleting the video left review plaintext");

    scrollToTop();
    openSilentRecorder();
    waitForText("Camera ready", 20_000);
    tapId("visible_video_start_button");
    waitForText("Recording silent video", 12_000);
    sleep(2_000);
    tapId("visible_video_stop_button");
    waitForText("Video stopped. Nothing is saved yet", 20_000);
    tapId("visible_video_use_button");
    waitForTextWithScroll("Video encrypted and saved", 20_000);
    waitForVisibleVideoTemp(false, 10_000);
    assertUi(incidentPackBlobCount() === 1, "second saved video was not available for note-deletion coverage");
    capture("visible_video_capture_review");
    tapId("incident_pack_back_button", { scroll: true });
    scrollToTop();
    tapId("delete_private_note_button", { scroll: true });
    dialogButton("positive");
    startMain();
    tapId("open_notebook_button");
    waitForId("notebook_empty", { timeout: 10_000 });
    assertUi(incidentPackBlobCount() === 0, "deleting the video note left its encrypted blob");
    assertUi(visibleVideoCaptureTemp() === null, "deleting the video note left capture plaintext");
    assertUi(mediaReviewPlaintextNames().length === 0, "deleting the video note left review plaintext");
    shell(["rm", "-f", remoteExport, remoteMutated]);
    // VISIBLE_VIDEO_CASE:SAVED_PLAYBACK_EXPORT_DELETE_END
  });

  await journey("trusted_alert_manual", async () => {
    startMain();
    tapId("manage_contacts_button");
    setText("trusted_contact_name", "Regression Contact");
    setText("trusted_contact_phone", "0000000000");
    tapStableId("save_trusted_contact_button");
    startMain();
    tapId("manage_contacts_button");
    assertUi(dumpUi().xml.includes("Regression Contact"), "trusted contact did not persist");
    pressBack();
    tapId("help_now_button");
    tapId("open_trusted_alert_button", { scroll: true });
    tapId("alert_choose_delhi", { scroll: true });
    tapText("Regression Contact", { scroll: true });
    assertUi(uiText("alert_message_preview").includes("Nyaya Saathi alert"), "alert preview is missing");
    tapId("open_sms_composer_button", { scroll: true });
    dialogButton("negative");
    tapId("open_share_composer_button", { scroll: true });
    dialogButton("negative");
    capture("trusted_alert_manual");
  });

  await journey("legal_aid", async () => {
    startMain();
    tapId("open_legal_aid_button", { scroll: true });
    tapId("legal_aid_delhi_button");
    assertUi(dumpUi().xml.includes("15100"), "NALSA 15100 is missing from Delhi results");
    tapId("legal_aid_dial_button", { occurrence: 0, scroll: true });
    dialogButton("negative");
    tapId("legal_aid_back_button", { scroll: true });
    startMain();
    tapId("open_legal_aid_button", { scroll: true });
    tapId("legal_aid_mumbai_button", { scroll: true });
    assertUi(dumpUi().xml.toLowerCase().includes("mumbai"), "Mumbai legal-aid results are missing");
    capture("legal_aid");
  });

  await journey("audio_permission_denial", async () => {
    shell(["pm", "revoke", PACKAGE, "android.permission.RECORD_AUDIO"], { allowFailure: true });
    shell(["pm", "clear-permission-flags", PACKAGE, "android.permission.RECORD_AUDIO", "user-set"], { allowFailure: true });
    shell(["pm", "clear-permission-flags", PACKAGE, "android.permission.RECORD_AUDIO", "user-fixed"], { allowFailure: true });
    startMain();
    tapId("open_audio_lab_button", { scroll: true });
    tapId("audio_lab_start_button", { scroll: true });
    dialogButton("negative");
    tapId("audio_lab_start_button", { scroll: true });
    dialogButton("positive");
    const deny = waitForPermissionDenyControl();
    tapNode(deny);
    sleep(500);
    checkPermissionDenied();
    assertUi(uiText("audio_lab_state") === "Microphone is off", "Audio Lab did not show the microphone-off state");
    assertUi(dumpUi().nodes.filter((node) => node["resource-id"]?.endsWith(":id/audio_item_title")).length === 0, "Audio Lab retained a recording after denial");
    capture("audio_permission_denial");
  });

  await journey("voice_typed_fallback", async () => {
    startMain();
    tapId("help_now_button");
    tapId("quick_finder_voice_button", { scroll: true });
    waitForId("voice_type_instead_button", { timeout: 15_000, scroll: true });
    checkPermissionDenied();
    capture("voice_typed_fallback");
    tapId("voice_type_instead_button", { scroll: true });
    waitForId("quick_finder_input", { timeout: 10_000 });
  });

  await journey("emergency_dialer", async () => {
    startMain();
    tapId("help_now_button");
    tapId("quick_dial_112_button");
    dialogButton("positive");
    sleep(1_000);
    const activities = shell(["dumpsys", "activity", "activities"]).stdout;
    assertUi(/tel:112|tel%3A112/iu.test(activities), "112 ACTION_DIAL intent was not visible");
    pressBack();
    capture("emergency_dialer");
  });

  await journey("hindi_surfaces", async () => {
    startMain();
    tapId("language_button");
    waitForId("help_now_button", { timeout: 12_000 });
    let xml = dumpUi().xml;
    assertUi(/[\u0900-\u097f]/u.test(xml), "Hindi main screen has no Devanagari text");
    tapId("help_now_button");
    assertUi(/[\u0900-\u097f]/u.test(dumpUi().xml), "Hindi Help Now has no Devanagari text");
    tapId("quick_finder_unknown", { scroll: true });
    assertUi(/[\u0900-\u097f]/u.test(dumpUi().xml), "Hindi result has no Devanagari text");
    capture("hindi_surfaces");
    ensureEnglishMain();
  });

  await journey("large_text_and_rotation", async () => {
    shell(["settings", "put", "system", "font_scale", "2.0"]);
    shell(["settings", "put", "system", "accelerometer_rotation", "0"]);
    shell(["settings", "put", "system", "user_rotation", "1"]);
    startMain();
    tapId("help_now_button", { scroll: true });
    waitForId("quick_finder_input", { timeout: 12_000, scroll: true });
    capture("large_text_and_rotation");
    shell(["settings", "put", "system", "user_rotation", "0"]);
    shell(["settings", "put", "system", "font_scale", originalSettings.font_scale || "1.0"]);
  });

  await journey("delete_everything", async () => {
    const deleteFixtureName = "nyaya-saathi-synthetic-incident.txt";
    const localDeleteFixture = path.join(evidenceDirectory, "delete-everything-synthetic-fixture.txt");
    writeFileSync(localDeleteFixture, Buffer.from("NYAYA SAATHI SYNTHETIC INCIDENT FIXTURE\nNo real personal data.\n", "utf8"));
    adb(["push", localDeleteFixture, `/sdcard/Download/${deleteFixtureName}`], { timeout: 30_000 });
    startMain();
    tapId("prepare_before_button");
    tapId("choose_delhi");
    tapId("questioning_option");
    tapId("action_option_one");
    tapId("start_private_note_button", { scroll: true, timeout: 30_000 });
    setText("note_events", "Delete all regression fixture");
    tapStableId("save_private_note_button");
    waitForId("open_incident_pack_button", { timeout: 10_000, scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    tapId("incident_pack_add_document_button", { scroll: true });
    dialogButton("positive");
    sleep(800);
    openDownloadsRoot(deleteFixtureName);
    tapDocumentPickerTitle(deleteFixtureName, 8_000);
    waitForTextWithScroll("Encrypted file copy added", 15_000);
    assertUi(incidentPackBlobCount() === 1, "Delete everything precondition import was not encrypted");
    const beforeDeleteEverything = shell(
      ["run-as", PACKAGE, "ls", "-1", "no_backup/incident-pack-v1"],
      { allowFailure: true },
    );
    assertUi(
      beforeDeleteEverything.status === 0 &&
        beforeDeleteEverything.stdout.split(/\r?\n/u).some((name) => /^incident-pack-[0-9a-f-]{36}\.enc$/u.test(name)),
      "Delete everything precondition has no encrypted incident attachment",
    );
    startMain();
    tapId("open_notebook_button");
    tapId("delete_everything_button", { scroll: true });
    dialogButton("positive");
    waitForText("deleted", 10_000);
    assertUi(dumpUi().nodes.filter((node) => node["resource-id"]?.endsWith(":id/notebook_note_button")).length === 0, "Delete everything left a notebook row");
    const runAsAvailable = shell(["run-as", PACKAGE, "pwd"], { allowFailure: true });
    assertUi(runAsAvailable.status === 0, "run-as was unavailable during Delete everything verification");
    const packDirectoryAfterDelete = shell(
      ["run-as", PACKAGE, "ls", "-d", "no_backup/incident-pack-v1"],
      { allowFailure: true },
    );
    assertUi(packDirectoryAfterDelete.status !== 0, "Delete everything left the encrypted incident-pack directory");
    assertUi(
      shell(["test", "-f", `/sdcard/Download/${deleteFixtureName}`], { allowFailure: true }).status === 0,
      "Delete everything removed the owner-selected external source",
    );
    pressBack();
    tapId("manage_contacts_button");
    assertUi(dumpUi().nodes.filter((node) => node["resource-id"]?.endsWith(":id/notebook_note_button")).length === 0, "Delete everything left a trusted contact");
    capture("delete_everything");
  });

  await journey("incident_timeline_case_summary", async () => {
    const fixtureName = "nyaya-saathi-timeline-synthetic.txt";
    const remoteFixture = `/sdcard/Download/${fixtureName}`;
    const remoteExport = "/sdcard/Download/nyaya-saathi-incident-pack.zip";
    const localFixture = path.join(evidenceDirectory, "timeline-synthetic-fixture.txt");
    const localExport = path.join(evidenceDirectory, "timeline-incident-pack.zip");
    const unsavedText = "Unsaved synthetic timeline draft";
    const laterText = "Later synthetic timeline event";
    const earlierText = "Earlier synthetic timeline event";
    const editedEarlierText = "Earlier synthetic timeline event edited";
    writeFileSync(
      localFixture,
      Buffer.from("NYAYA SAATHI SYNTHETIC TIMELINE FIXTURE\nNo real person or event.\n", "utf8"),
    );
    shell(["rm", "-f", remoteFixture, remoteExport]);
    adb(["push", localFixture, remoteFixture], { timeout: 30_000 });

    // TIMELINE_CASE_SUMMARY_CASE:CREATE_AND_SORT_BEGIN
    startMain();
    tapId("prepare_before_button");
    tapId("choose_delhi");
    tapId("questioning_option");
    tapId("action_option_one");
    tapId("start_private_note_button", { scroll: true, timeout: 30_000 });
    setText("note_station_area", "Synthetic Timeline Station");
    setText("note_events", "Legacy note event remains unchanged");
    tapStableId("save_private_note_button");
    waitForId("open_incident_pack_button", { timeout: 10_000, scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    waitForId("incident_pack_screen_root", { timeout: 10_000 });

    tapId("incident_pack_add_document_button", { scroll: true });
    dialogButton("positive");
    sleep(800);
    openDownloadsRoot(fixtureName);
    tapDocumentPickerTitle(fixtureName, 8_000);
    waitForTextWithScroll("Encrypted file copy added", 15_000);
    assertUi(incidentPackBlobCount() === 1, "timeline fixture was not encrypted in the incident pack");

    // TIMELINE_CASE_SUMMARY_CASE:CANCEL_BEGIN
    tapId("incident_timeline_add_event_button", { scroll: true });
    setText("incident_event_editor_text", unsavedText);
    tapId("incident_event_editor_cancel", { scroll: true });
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    assertUi(!dumpUi().xml.includes(unsavedText), "cancelled timeline draft was persisted");
    // TIMELINE_CASE_SUMMARY_CASE:CANCEL_END

    tapId("incident_timeline_add_event_button", { scroll: true });
    setText("incident_event_editor_text", laterText);
    tapId("incident_event_editor_save", { scroll: true });
    waitForTextWithScroll(laterText, 10_000);
    tapId("incident_timeline_add_event_button", { scroll: true });
    setText("incident_event_editor_text", earlierText);
    choosePreviousMonthFirstDay();
    tapId("incident_event_editor_save", { scroll: true });
    waitForTextWithScroll(earlierText, 10_000);
    assertScrollTextOrder(earlierText, laterText);
    // TIMELINE_CASE_SUMMARY_CASE:CREATE_AND_SORT_END

    // TIMELINE_CASE_SUMMARY_CASE:EDIT_BEGIN
    scrollToTop();
    tapId("incident_timeline_event_edit", { occurrence: 0, scroll: true });
    assertUi(
      uiText("incident_event_editor_text") === earlierText,
      "chronologically first event did not open for editing",
    );
    setText("incident_event_editor_text", editedEarlierText);
    shell(["settings", "put", "system", "accelerometer_rotation", "0"]);
    shell(["settings", "put", "system", "user_rotation", "1"]);
    waitForDisplayRotation("90");
    assertUi(
      dumpUi().xml.includes(editedEarlierText),
      "unsaved event edit did not survive landscape recreation",
    );
    shell(["settings", "put", "system", "user_rotation", "0"]);
    waitForDisplayRotation("0");
    assertUi(
      dumpUi().xml.includes(editedEarlierText),
      "unsaved event edit did not survive portrait recreation",
    );
    tapId("incident_event_editor_save", { scroll: true });
    waitForTextWithScroll(editedEarlierText, 10_000);
    const editedTimelineNodes = dumpUi().nodes;
    assertUi(
      !editedTimelineNodes.some((node) => node.text === earlierText) &&
        editedTimelineNodes.some((node) => node.text === editedEarlierText),
      "edited event text did not replace the original",
    );
    tapId("incident_pack_back_button", { scroll: true });
    waitForId("open_incident_pack_button", { timeout: 10_000, scroll: true });
    tapId("open_incident_pack_button", { scroll: true });
    waitForTextWithScroll(editedEarlierText, 10_000);
    assertScrollTextOrder(editedEarlierText, laterText);
    // TIMELINE_CASE_SUMMARY_CASE:EDIT_END

    // TIMELINE_CASE_SUMMARY_CASE:SUMMARY_EN_HI_BEGIN
    scrollToTop();
    tapId("incident_timeline_summary_button", { scroll: true });
    waitForId("incident_summary_root", { timeout: 10_000 });
    const englishSummary = uiText("incident_summary_text");
    assertUi(
      englishSummary.includes(editedEarlierText) && englishSummary.includes(laterText) &&
        englishSummary.indexOf(editedEarlierText) < englishSummary.indexOf(laterText) &&
        englishSummary.includes(fixtureName) && englishSummary.toLowerCase().includes("added to app"),
      "English case summary lost chronology or attachment provenance",
    );
    tapId("incident_summary_copy", { scroll: true });
    waitForText("clipboard is outside", 8_000);
    dialogButton("negative");
    waitForId("incident_summary_root", { timeout: 8_000 });
    tapId("incident_summary_share", { scroll: true });
    waitForText("unencrypted copy", 8_000);
    dialogButton("positive");
    sleep(800);
    pressBack();
    waitForId("incident_summary_root", { timeout: 10_000 });
    pressBack();
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    scrollToTop();
    tapId("incident_pack_language_button");
    waitForId("incident_pack_screen_root", { timeout: 10_000 });
    assertUi(/[\u0900-\u097f]/u.test(dumpUi().xml), "timeline did not switch to Hindi");
    tapId("incident_timeline_summary_button", { scroll: true });
    waitForId("incident_summary_root", { timeout: 10_000 });
    const hindiSummary = uiText("incident_summary_text");
    assertUi(
      /[\u0900-\u097f]/u.test(hindiSummary) && hindiSummary.includes(editedEarlierText) &&
        hindiSummary.includes(laterText),
      "Hindi case summary lost localized labels or saved user text",
    );
    pressBack();
    scrollToTop();
    tapId("incident_pack_language_button");
    waitForText("Incident pack", 10_000);
    // TIMELINE_CASE_SUMMARY_CASE:SUMMARY_EN_HI_END

    // TIMELINE_CASE_SUMMARY_CASE:EXPORT_BEGIN
    tapId("incident_pack_export_button", { scroll: true });
    dialogButton("positive");
    sleep(800);
    openDownloadsRoot();
    tapVisibleText("Save", 8_000);
    if (maybeTapVisibleText("Replace", 1_500)) sleep(500);
    waitForTextWithScroll("exported to the destination", 20_000);
    adb(["pull", remoteExport, localExport], { timeout: 30_000 });
    const entries = readZipEntries(readFileSync(localExport));
    assertUi(entries.has("incident-note.txt"), "timeline export omitted incident-note.txt");
    const exportedSummary = entries.get("incident-note.txt").toString("utf8");
    assertUi(
      exportedSummary.includes(editedEarlierText) && exportedSummary.includes(laterText) &&
        exportedSummary.indexOf(editedEarlierText) < exportedSummary.indexOf(laterText) &&
        exportedSummary.includes(fixtureName) && exportedSummary.toLowerCase().includes("added to app"),
      "exported summary diverged from the preview chronology or provenance",
    );
    // TIMELINE_CASE_SUMMARY_CASE:EXPORT_END

    // TIMELINE_CASE_SUMMARY_CASE:DELETE_REENTRY_BEGIN
    tapId("incident_timeline_event_delete", { occurrence: 0, scroll: true });
    dialogButton("positive");
    waitForTextWithScroll("Timeline event deleted", 10_000);
    assertTextAbsentAcrossScroll(editedEarlierText);
    waitForTextWithScroll(laterText, 10_000);
    waitForTextWithScroll(fixtureName, 10_000);
    waitForTextWithScroll("Note started", 10_000);
    assertUi(incidentPackBlobCount() === 1, "deleting a user event changed attachment bytes");
    scrollToTop();
    tapId("incident_pack_back_button", { scroll: true });
    scrollToTop();
    tapId("delete_private_note_button", { scroll: true });
    dialogButton("positive");
    startMain();
    tapId("open_notebook_button");
    waitForId("notebook_empty", { timeout: 10_000 });
    assertUi(
      dumpUi().nodes.filter((node) => node["resource-id"]?.endsWith(":id/notebook_note_button")).length === 0,
      "note deletion left timeline data reachable",
    );
    const packDirectoryAfterDelete = shell(
      ["run-as", PACKAGE, "ls", "-1", "no_backup/incident-pack-v1"],
      { allowFailure: true },
    );
    assertUi(
      packDirectoryAfterDelete.status === 0 &&
        !packDirectoryAfterDelete.stdout.split(/\r?\n/u).some((name) => /^incident-pack-[0-9a-f-]{36}\.enc$/u.test(name)),
      "note deletion left its encrypted attachment or timeline pack",
    );
    // TIMELINE_CASE_SUMMARY_CASE:DELETE_REENTRY_END
    capture("incident_timeline_case_summary");
  });

  await journey("uninstall_removes_data", async () => {
    exitInfoBeforeUninstall = readExitInfo();
    assertUi(
      !hasAppExitCrashOrAnr(exitInfoBeforeUninstall),
      "process exit history contains a crash or ANR before uninstall",
    );
    adb(["uninstall", PACKAGE], { timeout: 30_000 });
    installed = false;
    const result = shell(["pm", "path", PACKAGE], { allowFailure: true });
    assertUi(result.status !== 0 || !result.stdout.includes("package:"), "package remains after uninstall");
  });

  const crashBuffer = adb(["logcat", "-b", "crash", "-d"]).stdout;
  const logcat = adb(
    ["logcat", "-d", "-v", "threadtime"],
    { maxBuffer: 64 * 1024 * 1024 },
  ).stdout;
  const exitInfoAfterUninstall = readExitInfo();
  const exitInfo = `${exitInfoBeforeUninstall}\n--- AFTER UNINSTALL ---\n${exitInfoAfterUninstall}`;
  writeFileSync(path.join(evidenceDirectory, "crash-buffer.txt"), crashBuffer, "utf8");
  writeFileSync(path.join(evidenceDirectory, "logcat.txt"), logcat, "utf8");
  writeFileSync(path.join(evidenceDirectory, "exit-info.txt"), exitInfo, "utf8");
  assertUi(!hasAppCrashOrAnr(`${crashBuffer}\n${logcat}`), "Nyaya Saathi crash or ANR detected");
  assertUi(!hasAppExitCrashOrAnr(exitInfo), "process exit history contains a crash or ANR");
} catch (error) {
  overallError = error;
} finally {
  try {
    if (installed) {
      const uninstall = adb(["uninstall", PACKAGE], { allowFailure: true, timeout: 30_000 });
      if (uninstall.status !== 0) throw new Error("failure cleanup could not uninstall disposable app data");
      installed = false;
    }
    shell(["rm", "-f", "/sdcard/Download/nyaya-saathi-synthetic-incident.txt", "/sdcard/Download/nyaya-saathi-incident-pack.zip", "/sdcard/Download/nyaya-saathi-review-metadata.txt", "/data/local/tmp/nyaya-saathi-incident-tampered.enc", "/data/local/tmp/nyaya-saathi-review-mutated.enc", "/data/local/tmp/nyaya-saathi-video-mutated.enc"], { allowFailure: true });
    shell(["ip", "link", "set", "eth0", "up"], { allowFailure: true });
    shell(["svc", "wifi", "enable"], { allowFailure: true });
    shell(["svc", "data", "enable"], { allowFailure: true });
    shell(["svc", "data", "enable"], { allowFailure: true });
    shell(["cmd", "connectivity", "airplane-mode", originalSettings.airplane_mode_on === "1" ? "enable" : "disable"], { allowFailure: true });
    if (originalSettings.font_scale) shell(["settings", "put", "system", "font_scale", originalSettings.font_scale], { allowFailure: true });
    if (originalSettings.accelerometer_rotation) shell(["settings", "put", "system", "accelerometer_rotation", originalSettings.accelerometer_rotation], { allowFailure: true });
    if (originalSettings.user_rotation) shell(["settings", "put", "system", "user_rotation", originalSettings.user_rotation], { allowFailure: true });
  } catch (restoreError) {
    overallError = overallError
      ? new Error(`${overallError.message}\nenvironment restoration also failed: ${restoreError.message}`)
      : new Error(`environment restoration failed: ${restoreError.message}`);
  }

  const executedJourneyNames = journeys.map((journeyResult) => journeyResult.name);
  const missingJourneys = selectedJourneys.filter((name) => !executedJourneyNames.includes(name));
  const canonicalMissingJourneys = REQUIRED_JOURNEYS.filter(
    (name) => !executedJourneyNames.includes(name),
  );
  const unexpectedJourneys = [...new Set(executedJourneyNames.filter((name) => !selectedJourneys.includes(name)))];
  const duplicateJourneys = [...new Set(executedJourneyNames.filter((name, index) => executedJourneyNames.indexOf(name) !== index))];
  if (
    !overallError &&
    (missingJourneys.length > 0 || unexpectedJourneys.length > 0 || duplicateJourneys.length > 0 ||
      executedJourneyNames.length !== selectedJourneys.length)
  ) {
    overallError = new Error(
      `required journey inventory mismatch: missing=${missingJourneys.join(",") || "none"}; ` +
      `unexpected=${unexpectedJourneys.join(",") || "none"}; duplicates=${duplicateJourneys.join(",") || "none"}`,
    );
  }
  const summary = {
    schema_version: 1,
    generated_at: new Date().toISOString(),
    status: overallError ? "FAIL" : (fullRun ? "PASS" : "PARTIAL_PASS"),
    full_run: fullRun,
    package: PACKAGE,
    apk: { path: path.relative(ROOT, apkPath).replaceAll("\\", "/"), sha256: actualSha256 },
    environment,
    network_probe: networkProbe,
    required_journeys: REQUIRED_JOURNEYS,
    selected_journeys: selectedJourneys,
    journey_start: journeyStart,
    journey_end: journeyEnd,
    journeys,
    missing_journeys: canonicalMissingJourneys,
    selected_missing_journeys: missingJourneys,
    unexpected_journeys: unexpectedJourneys,
    duplicate_journeys: duplicateJourneys,
    skipped,
    error: overallError?.message ?? null,
  };
  writeFileSync(path.join(evidenceDirectory, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  writeFileSync(
    path.join(evidenceDirectory, "commands.txt"),
    `${commandRecords.map((record) => JSON.stringify(record)).join("\n")}\n`,
    "utf8",
  );
  const evidenceFiles = readdirSync(evidenceDirectory).filter((name) => name !== "SHA256SUMS.txt").sort();
  const checksums = evidenceFiles.map((name) => `${sha256(readFileSync(path.join(evidenceDirectory, name)))}  ${name}`);
  writeFileSync(path.join(evidenceDirectory, "SHA256SUMS.txt"), `${checksums.join("\n")}\n`, "utf8");
}

if (overallError) {
  console.error(`FAIL whole-APK emulator regression: ${overallError.message}`);
  process.exit(1);
}
if (fullRun) {
  console.log(`PASS whole-APK emulator regression: ${journeys.length}/${REQUIRED_JOURNEYS.length} journeys; fresh_install_only; 0 crashes/ANRs; ${skipped.length} truthful skips.`);
} else {
  console.log(`TARGETED whole-APK emulator regression: PARTIAL_PASS ${journeys.length}/${selectedJourneys.length} selected journeys; ${REQUIRED_JOURNEYS.length - journeys.length} canonical journeys not run; fresh_install_only; 0 crashes/ANRs; ${skipped.length} truthful skips.`);
}
