import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const moduleRoot = path.resolve(
  process.argv[2] ?? path.join(systemRoot, "..", "ptr1e-status-afflictions")
);
const minimumVersion = "0.3.14";
const managedStatuses = [
  "burned",
  "poisoned",
  "badly-poisoned",
  "sleep",
  "frozen",
  "paralysis",
  "confused",
  "infatuation",
  "rage",
  "flinch",
  "suppressed",
  "disabled",
  "seeded",
  "cursed",
  "bleeding",
  "weakened",
  "provoked",
  "drowsy",
  "chilled"
];
const requiredSettings = [
  "enabled",
  "chat",
  "bossCounts",
  "turnSummary",
  "worldItems"
];
const apiMethods = [
  "apply",
  "remove",
  "markHeavyShift",
  "setTemporaryInjuries",
  "getTemporaryInjuries",
  "setNonlethalHits",
  "getNonlethalHits",
  "setStageCounter",
  "getStageCounter",
  "createConditionData",
  "createEffectData"
];
const featureMarkers = [
  "registerStatusEffects",
  "patchActorCreateEmbedded",
  "patchConditionTurnEnd",
  "patchConditionFromEffects",
  "registerMovementHooks",
  "registerStageCounterRuleElement",
  "patchMoveStrikeKeyword",
  "getStrikeAccuracyModifier",
  "setTemporaryInjuries",
  "setNonlethalHits"
];
const errors = [];

const systemManifest = readJson(path.join(systemRoot, "system.json"));
const relationship = systemManifest.relationships?.requires?.find(
  entry => entry.id === "ptr1e-status-afflictions"
);
validateRelationship(relationship);

const moduleManifestPath = path.join(moduleRoot, "module.json");
const moduleSourcePath = path.join(moduleRoot, "scripts/main.js");
let moduleManifest = null;
let moduleSource = "";

if (!fs.existsSync(moduleManifestPath) || !fs.existsSync(moduleSourcePath)) {
  errors.push(`local status module files not found: ${moduleRoot}`);
}
else {
  moduleManifest = readJson(moduleManifestPath);
  moduleSource = fs.readFileSync(moduleSourcePath, "utf8");
  validateModuleManifest(moduleManifest);
  validateManagedStatuses(moduleSource);
  validateDefaultSettings(moduleSource);
  validateSourceFeatures(moduleSource);
  validateApi(moduleSource);
  validateTemplates();
}

validateNativeFallback();
validateSystemRuntimeApi();

const result = {
  systemVersion: systemManifest.version,
  module: moduleManifest
    ? { id: moduleManifest.id, version: moduleManifest.version }
    : { id: "ptr1e-status-afflictions", available: false },
  managedStatuses: managedStatuses.length,
  replacement: {
    hudAndConditionCreation: true,
    nativeFallbackRetained: true
  },
  utilities: {
    temporaryInjuries: true,
    nonlethalHit: true,
    stageCounter: true,
    multiStrike: true
  },
  errors
};

console.log(JSON.stringify(result, null, 2));
if (errors.length) process.exitCode = 1;

function validateRelationship(entry) {
  if (!entry) {
    errors.push("system.json does not require ptr1e-status-afflictions");
    return;
  }
  if (entry.type !== "module") {
    errors.push("ptr1e-status-afflictions relationship type is not module");
  }
  if (
    entry.manifest
    !== "https://github.com/marcbenoitcote-star/ptr1e-status-afflictions/releases/latest/download/module.json"
  ) {
    errors.push("ptr1e-status-afflictions does not use the Pokemon FG release manifest");
  }
  if (!isAtLeast(entry.compatibility?.minimum, minimumVersion)) {
    errors.push(`ptr1e-status-afflictions minimum version is lower than ${minimumVersion}`);
  }
}

function validateModuleManifest(manifest) {
  if (manifest.id !== "ptr1e-status-afflictions") {
    errors.push(`unexpected status module id: ${manifest.id}`);
  }
  if (!isAtLeast(manifest.version, relationship?.compatibility?.minimum ?? minimumVersion)) {
    errors.push(`status module ${manifest.version} is older than the required version`);
  }
  if (!manifest.relationships?.systems?.some(system => system.id === "ptu")) {
    errors.push("status module does not declare PTR1e system compatibility");
  }
}

function validateManagedStatuses(source) {
  const definitions = source.match(
    /const CONDITION_DEFINITIONS = \{([\s\S]*?)\n\};\r?\n\r?\nHooks\.once/
  )?.[1];
  if (!definitions) {
    errors.push("status module condition definitions could not be read");
    return;
  }

  const actual = [...definitions.matchAll(
    /^ {2}(?:"([^"]+)"|([a-z][a-z0-9-]*)):\s*\{/gm
  )].map(match => match[1] ?? match[2]);

  for (const status of managedStatuses) {
    if (!actual.includes(status)) errors.push(`managed status is missing: ${status}`);
  }
  for (const status of actual) {
    if (!managedStatuses.includes(status)) {
      errors.push(`undocumented managed status is present: ${status}`);
    }
  }
}

function validateDefaultSettings(source) {
  for (const setting of requiredSettings) {
    const registration = new RegExp(
      `game\\.settings\\.register\\(MODULE_ID, "${setting}", \\{([\\s\\S]*?)\\n  \\}\\);`
    ).exec(source)?.[1];
    if (!registration) {
      errors.push(`status module setting is missing: ${setting}`);
    }
    else if (!/\bdefault:\s*true\b/.test(registration)) {
      errors.push(`status module setting is not enabled by default: ${setting}`);
    }
  }
}

function validateSourceFeatures(source) {
  for (const marker of featureMarkers) {
    if (!source.includes(marker)) errors.push(`status module source is missing ${marker}`);
  }
}

function validateApi(source) {
  const api = source.match(
    /function exposeApi\(\) \{\s*game\.ptrStatus = \{([\s\S]*?)\n  \};\s*\}/
  )?.[1];
  if (!api) {
    errors.push("game.ptrStatus API could not be read");
    return;
  }
  for (const method of apiMethods) {
    if (!new RegExp(`\\b${method}\\b`).test(api)) {
      errors.push(`game.ptrStatus API is missing ${method}`);
    }
  }
}

function validateTemplates() {
  for (const relativePath of [
    "templates/actor/pokemon-sheet-compact.hbs",
    "templates/actor/trainer-sheet-compact.hbs",
    "templates/item/rules/stage-counter.hbs"
  ]) {
    if (!fs.existsSync(path.join(moduleRoot, relativePath))) {
      errors.push(`status module template is missing: ${relativePath}`);
    }
  }
}

function validateNativeFallback() {
  for (const relativePath of [
    "src/scripts/config/effects.js",
    "src/module/canvas/status-effect.js",
    "src/module/item/effect-types/condition/document.js",
    "src/module/system/check/attack.js"
  ]) {
    if (!fs.existsSync(path.join(systemRoot, relativePath))) {
      errors.push(`native status fallback file is missing: ${relativePath}`);
    }
  }
}

function validateSystemRuntimeApi() {
  const integrationSource = fs.readFileSync(
    path.join(systemRoot, "src/module/system/required-modules.js"),
    "utf8"
  );
  for (const marker of ["ptr1e-status-afflictions", "ptrStatus", ...apiMethods]) {
    if (!integrationSource.includes(marker)) {
      errors.push(`required module runtime validation is missing ${marker}`);
    }
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function isAtLeast(actual, minimum) {
  if (typeof actual !== "string") return false;
  const actualParts = actual.split(".").map(Number);
  const minimumParts = minimum.split(".").map(Number);
  const length = Math.max(actualParts.length, minimumParts.length);
  for (let index = 0; index < length; index += 1) {
    const difference = (actualParts[index] ?? 0) - (minimumParts[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return true;
}
