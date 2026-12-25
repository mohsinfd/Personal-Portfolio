import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), "utf8");
const assetPath = path.join(
  ROOT,
  "apps",
  "android",
  "src",
  "main",
  "assets",
  "private-demo-content.json",
);
const obsoleteAssetPath = path.join(
  ROOT,
  "apps",
  "android",
  "src",
  "main",
  "assets",
  "coverage-scale-cards.json",
);
const layoutRoot = path.join(ROOT, "apps", "android", "src", "main", "res", "layout");

const CORE_SCENARIOS = [
  "questioning",
  "arrest",
  "traffic",
  "prepare",
  "unknown",
  "fir",
  "station",
  "search_person",
  "search_phone",
  "search_vehicle",
  "search_home",
  "protest",
];
const ALLOWED_FAMILIES = new Set([
  "questioning_station",
  "arrest_detention",
  "fir_complaint",
  "search_seizure",
  "traffic",
  "women_vulnerable",
  "children",
  "protest_crowd",
  "emergency_support",
  "accessibility",
  "preparation",
]);
const ALLOWED_SOURCE_HOSTS = new Set([
  "www.indiacode.nic.in",
  "www.mha.gov.in",
  "nalsa.gov.in",
  "www.cybercrime.gov.in",
  "112.gov.in",
]);
const FORBIDDEN_COPY = [
  /NOT LEGAL CONTENT/i,
  /routing fixture/i,
  /source pending/i,
  /legal review pending/i,
  /unreviewed translation/i,
  /488/,
  /500 active cards/i,
];

let assertions = 0;
function check(condition, message) {
  assertions += 1;
  assert.ok(condition, message);
}

function nonEmpty(value) {
  return typeof value === "string" && value.trim().length >= 3;
}

function normalized(value) {
  return value
    .normalize("NFC")
    .toLocaleLowerCase("en-IN")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .trim();
}

function validatePack(pack) {
  check(pack.schema_version === 2, "guidance schema must be version 2");
  check(pack.content_status === "OWNER_REVIEW_SANDBOX_OFFICIAL_SOURCES", "sandbox status changed");
  check(Array.isArray(pack.encounter_results), "encounter results missing");
  check(pack.encounter_results.length === 50, "visible guidance library must contain exactly 50 cards");
  check(Array.isArray(pack.claims) && pack.claims.length >= 25, "official source inventory is incomplete");

  const claimIds = new Set();
  for (const claim of pack.claims) {
    check(nonEmpty(claim.claim_id), "source claim ID missing");
    check(!claimIds.has(claim.claim_id), `duplicate source claim ${claim.claim_id}`);
    claimIds.add(claim.claim_id);
    check(nonEmpty(claim.source_title), `source title missing for ${claim.claim_id}`);
    check(nonEmpty(claim.provision), `source provision missing for ${claim.claim_id}`);
    const sourceUrl = new URL(claim.official_url);
    check(sourceUrl.protocol === "https:", `source is not HTTPS for ${claim.claim_id}`);
    check(ALLOWED_SOURCE_HOSTS.has(sourceUrl.hostname), `source host is not an approved official host: ${sourceUrl.hostname}`);
    check(/^2026-08-10T/.test(claim.content_verified_at), `source check date missing for ${claim.claim_id}`);
  }

  const scenarioIds = new Set();
  const aliases = new Map();
  for (const item of pack.encounter_results) {
    check(nonEmpty(item.scenario), "scenario ID missing");
    check(!scenarioIds.has(item.scenario), `duplicate scenario ${item.scenario}`);
    scenarioIds.add(item.scenario);
    check(ALLOWED_FAMILIES.has(item.family), `unexpected family ${item.family}`);
    for (const field of ["title", "say_this", "do_now", "avoid", "know_limit"]) {
      check(item[field] && nonEmpty(item[field].en), `${item.scenario} missing English ${field}`);
      check(item[field] && nonEmpty(item[field].hi), `${item.scenario} missing Hindi ${field}`);
      check(!/à¤|à¥|â€”|â€¦/.test(item[field].hi), `${item.scenario} contains broken Hindi encoding`);
    }
    check(item.aliases && item.aliases.en.length >= 3, `${item.scenario} lacks English search aliases`);
    check(item.aliases && item.aliases.hi.length >= 3, `${item.scenario} lacks Hindi search aliases`);
    for (const alias of [...item.aliases.en, ...item.aliases.hi]) {
      check(nonEmpty(alias), `${item.scenario} contains an empty alias`);
      const key = normalized(alias);
      const owner = aliases.get(key);
      check(!owner || owner === item.scenario, `ambiguous exact alias ${alias}: ${owner} / ${item.scenario}`);
      aliases.set(key, item.scenario);
    }
    check(Array.isArray(item.source_claim_ids) && item.source_claim_ids.length > 0, `${item.scenario} has no official source`);
    for (const claimId of item.source_claim_ids) {
      check(claimIds.has(claimId), `${item.scenario} cites unknown source ${claimId}`);
    }
    check(!Object.hasOwn(item, "source_status"), `${item.scenario} exposes a source-pending label`);
    const visibleCopy = JSON.stringify(item);
    for (const forbidden of FORBIDDEN_COPY) {
      check(!forbidden.test(visibleCopy), `${item.scenario} exposes fixture/process copy`);
    }
  }
  for (const scenario of CORE_SCENARIOS) {
    check(scenarioIds.has(scenario), `core route ${scenario} is missing`);
  }
  return scenarioIds;
}

function expectRejected(name, mutate) {
  const value = structuredClone(canonical);
  mutate(value);
  let rejected = false;
  try {
    validatePack(value);
  } catch {
    rejected = true;
  }
  check(rejected, `negative case was accepted: ${name}`);
}

const canonical = JSON.parse(fs.readFileSync(assetPath, "utf8"));
const scenarioIds = validatePack(canonical);

expectRejected("missing card", value => value.encounter_results.pop());
expectRejected("duplicate scenario", value => { value.encounter_results[1].scenario = value.encounter_results[0].scenario; });
expectRejected("missing English title", value => { value.encounter_results[0].title.en = ""; });
expectRejected("missing Hindi action", value => { value.encounter_results[0].do_now.hi = ""; });
expectRejected("missing source", value => { value.encounter_results[0].source_claim_ids = []; });
expectRejected("unknown source", value => { value.encounter_results[0].source_claim_ids = ["invented"]; });
expectRejected("non-official host", value => { value.claims[0].official_url = "https://example.com/claim"; });
expectRejected("insecure source", value => { value.claims[0].official_url = "http://www.indiacode.nic.in/claim"; });
expectRejected("duplicate alias", value => { value.encounter_results[1].aliases.en[0] = value.encounter_results[0].aliases.en[0]; });
expectRejected("fixture marker", value => { value.encounter_results[0].say_this.en = "NOT LEGAL CONTENT routing fixture"; });
expectRejected("missing fallback", value => { value.encounter_results.find(item => item.scenario === "unknown").scenario = "other"; });
expectRejected("unsupported family", value => { value.encounter_results[0].family = "generated_scale"; });

check(!fs.existsSync(obsoleteAssetPath), "obsolete 488-card fixture asset is still packaged");

const layouts = fs.readdirSync(layoutRoot)
  .filter(name => name.endsWith(".xml"))
  .map(name => ({ name, text: fs.readFileSync(path.join(layoutRoot, name), "utf8") }));
const disclaimerRefs = layouts.filter(layout => layout.text.includes("@string/private_demo_warning"));
check(disclaimerRefs.length === 1, "legal disclaimer must appear in exactly one layout");
check(disclaimerRefs[0].name === "activity_main.xml", "legal disclaimer must appear only on Home");

const englishStrings = read("apps", "android", "src", "main", "res", "values", "strings.xml");
const hindiStrings = read("apps", "android", "src", "main", "res", "values-hi", "strings.xml");
check(englishStrings.includes('<string name="private_demo_warning">Demo — not legal advice</string>'), "Home disclaimer changed");
check(hindiStrings.includes('<string name="private_demo_warning">डेमो — कानूनी सलाह नहीं</string>'), "Hindi Home disclaimer changed");
for (const forbidden of FORBIDDEN_COPY) {
  check(!forbidden.test(englishStrings), "English resources expose obsolete fixture/process copy");
  check(!forbidden.test(hindiStrings), "Hindi resources expose obsolete fixture/process copy");
}

function collectProductTextFiles(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectProductTextFiles(fullPath));
    } else if (/\.(?:java|xml|json|kt|kts|txt|md)$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}
const productSource = collectProductTextFiles(path.join(ROOT, "apps", "android", "src", "main"))
  .map(file => fs.readFileSync(file, "utf8"))
  .join("\n");
check((productSource.match(/not legal advice/gi) ?? []).length === 1, "English legal disclaimer is duplicated outside Home");
check((productSource.match(/कानूनी सलाह नहीं/g) ?? []).length === 1, "Hindi legal disclaimer is duplicated outside Home");

const stringNames = value => Array.from(value.matchAll(/<string\s+name="([^"]+)"/g), match => match[1]);
const englishKeys = stringNames(englishStrings);
const hindiKeys = stringNames(hindiStrings);
check(englishKeys.length === new Set(englishKeys).size, "duplicate English string key");
check(hindiKeys.length === new Set(hindiKeys).size, "duplicate Hindi string key");
check(englishKeys.length === hindiKeys.length, "English/Hindi resource counts differ");
for (const key of englishKeys) {
  check(hindiKeys.includes(key), `Hindi string missing: ${key}`);
}

const contentRepository = read("apps", "android", "src", "main", "java", "org", "nyayasaathi", "prototype", "solod0", "ContentRepository.java");
const coverageMatcher = read("apps", "android", "src", "main", "java", "org", "nyayasaathi", "prototype", "solod0", "CoverageMatcher.java");
const mainActivity = read("apps", "android", "src", "main", "java", "org", "nyayasaathi", "prototype", "solod0", "MainActivity.java");
check(!contentRepository.includes("coverage-scale-cards.json"), "content repository still merges the fixture asset");
check(contentRepository.includes("Encounter result has no official source"), "content repository no longer fails closed on unsourced cards");
check(coverageMatcher.includes('private static final String CONTENT_FILE = "private-demo-content.json";'), "search does not use the useful pack");
check(!coverageMatcher.includes("coverage-scale-cards.json"), "search still loads the fixture asset");
check(coverageMatcher.includes("int bestCardScore = searchScore("), "Prepare matching does not score full card titles");
check(coverageMatcher.includes("normalize(card.title.text(LanguageController.currentCode()))"), "Prepare matching does not use the active-language title");
check(mainActivity.includes('R.string.action_fir_refused,\n                "fir_refused"'), "guided FIR refusal still opens a generic card");
check(mainActivity.includes('R.string.action_challan,\n                "traffic_stop_documents_challan"'), "guided challan choice still opens a generic card");
for (const match of mainActivity.matchAll(/new RapidRoute\(0, "([^"]+)"\)/g)) {
  check(scenarioIds.has(match[1]), `rapid route points to missing card ${match[1]}`);
}

const manifest = read("apps", "android", "src", "main", "AndroidManifest.xml");
check(!manifest.includes("android.permission.INTERNET"), "sandbox guidance added Internet permission");
const permissions = Array.from(manifest.matchAll(/<uses-permission\s+android:name="([^"]+)"/g), match => match[1]);
const expectedPermissions = [
  "android.permission.CAMERA",
  "android.permission.FOREGROUND_SERVICE",
  "android.permission.FOREGROUND_SERVICE_MICROPHONE",
  "android.permission.POST_NOTIFICATIONS",
  "android.permission.RECORD_AUDIO",
];
check(
  JSON.stringify([...permissions].sort()) === JSON.stringify(expectedPermissions),
  "permission set is not the exact five-permission sandbox allowlist",
);

const buildFile = read("apps", "android", "build.gradle.kts");
check(buildFile.includes('versionCode = 25'), "sandbox version code changed");
check(buildFile.includes('versionName = "0.23.0-useful-guidance-sandbox"'), "sandbox version name changed");

const timelineEditor = read("apps", "android", "src", "main", "java", "org", "nyayasaathi", "prototype", "solod0", "IncidentTimelineEventEditorActivity.java");
const timelineLayout = read("apps", "android", "src", "main", "res", "layout", "activity_incident_timeline_event_editor.xml");
const styles = read("apps", "android", "src", "main", "res", "values", "styles.xml");
const summaryLayout = read("apps", "android", "src", "main", "res", "layout", "activity_incident_summary.xml");
const runner = read("tools", "prototype", "run-whole-apk-emulator-regression.mjs");
const boundedAdbHelper = read("tools", "prototype", "run-bounded-adb.ps1");
check(timelineEditor.includes("onRetainNonConfigurationInstance"), "rotation-only draft retention missing");
check(timelineEditor.includes("getLastNonConfigurationInstance"), "rotation draft restore missing");
check(!timelineEditor.includes("STATE_TEXT"), "timeline draft is still serialized into a Bundle");
check(!timelineEditor.includes("onSaveInstanceState"), "timeline draft still writes saved instance state");
check((timelineLayout.match(/android:saveEnabled="false"/g) ?? []).length === 2, "sensitive timeline time controls can enter saved state");
check(
  /<EditText\s+android:id="@\+id\/incident_event_editor_text"[^>]*style="@style\/PrivateNoteInput"/u.test(timelineLayout),
  "timeline text no longer uses the private-input state policy",
);
check(
  /<style name="PrivateNoteInput"[\s\S]*?<item name="android:saveEnabled">false<\/item>[\s\S]*?<\/style>/u.test(styles),
  "private text inputs can enter the Activity view-state Bundle",
);
check(summaryLayout.includes('android:saveEnabled="false"'), "plain-text summary can enter saved state");
check(runner.includes("const BOUNDED_ADB_HELPER"), "whole-APK UI inspection has no bounded Windows ADB helper");
check(runner.includes('boundedAdb(\n      ["shell", "timeout", "-k", "2", "15", "uiautomator", "dump", remote]'), "uiautomator dump bypasses the bounded ADB helper");
check(boundedAdbHelper.includes("taskkill.exe /PID $process.Id /T /F"), "bounded ADB helper does not terminate the timed-out process tree");
check(boundedAdbHelper.includes("exit 124"), "bounded ADB helper does not report a timeout distinctly");

const memoCard = canonical.encounter_results.find(item => item.scenario === "arrest_memo_copy");
const womanCard = canonical.encounter_results.find(item => item.scenario === "woman_arrest_or_search");
const accessCard = canonical.encounter_results.find(item => item.scenario === "language_disability_access");
check(memoCard.say_this.en.includes("may I have a copy?"), "arrest-memo copy request became an unsupported entitlement");
check(!memoCard.say_this.en.includes("give me a copy"), "arrest-memo copy request overstates section 36");
check(womanCard.say_this.en.includes("If a personal search is being conducted"), "woman-search safeguard lost its conditional scope");
check(!womanCard.say_this.en.includes("identify the woman officer"), "woman arrest/search card overstates the officer requirement");
check(JSON.stringify(accessCard.source_claim_ids) === JSON.stringify(["rpwd_2016"]), "access card cites an unrelated criminal-procedure section");

const requiredJourneysMatch = runner.match(/const REQUIRED_JOURNEYS = Object\.freeze\(\[([\s\S]*?)\]\);/);
check(requiredJourneysMatch, "whole-APK journey declaration missing");
const requiredJourneys = Array.from(requiredJourneysMatch[1].matchAll(/"([^"]+)"/g), match => match[1]);
check(requiredJourneys.length === 21, "whole-APK regression must retain exactly 21 journeys");
check(requiredJourneys.includes("finder_useful_card"), "whole-APK regression lacks useful typed guidance");
check(requiredJourneys.includes("guidance_library_browse"), "whole-APK regression lacks useful library browsing");
check(!runner.includes("finder_generated_card"), "whole-APK regression still advertises a generated filler card");
check(!runner.includes("coverage_explorer_tail_card"), "whole-APK regression still advertises a fixture-tail card");
for (const token of [
  "Money lost to online fraud",
  "Indian Cyber Crime Coordination Centre",
  "A child is missing",
  "Ministry of Home Affairs child-safety advisory",
  "Prepare typed description did not open the exact useful card",
  "guided FIR-refusal choice did not open its specific useful card",
  "versionCode=25",
  "versionName=0.23.0-useful-guidance-sandbox",
]) {
  check(runner.includes(token), `whole-APK regression lost product assertion: ${token}`);
}

execFileSync(process.execPath, [path.join(ROOT, "tools", "sandbox", "build-useful-guidance-pack.mjs"), "--check"], {
  cwd: ROOT,
  stdio: "pipe",
});

console.log(`PASS: useful-guidance sandbox — 50 cards, ${canonical.claims.length} official-source records, 12 negative cases, ${assertions.toLocaleString("en-IN")} assertions`);
