import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const requirements = [
  {
    id: "ptr1e-weather-atmosphere",
    minimum: "0.1.6",
    root: path.resolve(process.argv[2] ?? path.join(systemRoot, "..", "ptr1e-weather-atmosphere")),
    api: "game.ptrWeatherAtmosphere",
    sourceMarkers: ["getSceneState", "setSceneState", "syncManagedEffects"]
  },
  {
    id: "ptr1e-runic-tab",
    minimum: "0.2.0",
    root: path.resolve(process.argv[3] ?? path.join(systemRoot, "..", "ptr1e-runic-tab")),
    api: "game.ptrRunic",
    sourceMarkers: ["getConfig", "setConfig", "createRuneItemData", "isRuneItem", "getRuneMetadata"]
  },
  {
    id: "ptr1e-ap-charges",
    minimum: "0.4.4",
    root: path.resolve(process.argv[4] ?? path.join(systemRoot, "..", "ptr1e-ap-charges")),
    api: "game.ptrApCharges",
    sourceMarkers: ["getActorApData", "adjustActorManualAp", "consumeCharge", "spendAP", "resetActorCharges"]
  },
  {
    id: "ptr1e-status-afflictions",
    minimum: "0.3.14",
    root: path.resolve(process.argv[5] ?? path.join(systemRoot, "..", "ptr1e-status-afflictions")),
    api: "game.ptrStatus",
    sourceMarkers: [
      "apply",
      "remove",
      "setTemporaryInjuries",
      "getTemporaryInjuries",
      "setNonlethalHits",
      "getNonlethalHits",
      "setStageCounter",
      "getStageCounter",
      "createConditionData",
      "createEffectData"
    ]
  }
];
const errors = [];
const modules = [];
const systemManifest = readJson(path.join(systemRoot, "system.json"));
const relationshipIds = systemManifest.relationships?.requires?.map(entry => entry.id) ?? [];

for (const requirement of requirements) {
  const relationship = systemManifest.relationships?.requires?.find(
    entry => entry.id === requirement.id
  );
  validateRelationship(requirement, relationship);
  modules.push(validateLocalModule(requirement, relationship));
}

if (new Set(relationshipIds).size !== relationshipIds.length) {
  errors.push("system.json contains duplicate required-module relationships");
}

const integrationSource = fs.readFileSync(
  path.join(systemRoot, "src/module/system/required-modules.js"),
  "utf8"
);
for (const requirement of requirements) {
  for (const marker of [requirement.id, requirement.api.replace("game.", ""), ...requirement.sourceMarkers]) {
    if (!integrationSource.includes(marker)) {
      errors.push(`required-modules.js is missing ${marker}`);
    }
  }
}

const gamePtuSource = fs.readFileSync(
  path.join(systemRoot, "src/scripts/game-ptu.js"),
  "utf8"
);
if (!gamePtuSource.includes("initializeRequiredModuleValidation();")) {
  errors.push("GamePTU.onReady does not initialize required-module validation");
}

for (const language of ["en", "es"]) {
  const translations = readJson(path.join(systemRoot, `static/lang/${language}.json`));
  if (!translations.PTU?.FGModules?.RequiredMissing) {
    errors.push(`static/lang/${language}.json is missing PTU.FGModules.RequiredMissing`);
  }
}

const result = {
  system: {
    version: systemManifest.version,
    requiredModules: relationshipIds
  },
  modules,
  errors
};

console.log(JSON.stringify(result, null, 2));
if (errors.length) process.exitCode = 1;

function validateRelationship(requirement, relationship) {
  if (!relationship) {
    errors.push(`system.json does not require ${requirement.id}`);
    return;
  }
  if (relationship.type !== "module") {
    errors.push(`${requirement.id} relationship type is not module`);
  }
  if (
    relationship.manifest
    !== `https://github.com/marcbenoitcote-star/${requirement.id}/releases/latest/download/module.json`
  ) {
    errors.push(`${requirement.id} relationship does not use the Pokemon FG release manifest`);
  }
  if (!isAtLeast(relationship.compatibility?.minimum, requirement.minimum)) {
    errors.push(`${requirement.id} minimum version is lower than ${requirement.minimum}`);
  }
}

function validateLocalModule(requirement, relationship) {
  const manifestPath = path.join(requirement.root, "module.json");
  const sourcePath = path.join(requirement.root, "scripts/main.js");
  if (!fs.existsSync(manifestPath) || !fs.existsSync(sourcePath)) {
    errors.push(`local module files not found for ${requirement.id}: ${requirement.root}`);
    return { id: requirement.id, available: false };
  }

  const manifest = readJson(manifestPath);
  const source = fs.readFileSync(sourcePath, "utf8");
  if (manifest.id !== requirement.id) {
    errors.push(`unexpected local module id for ${requirement.id}: ${manifest.id}`);
  }
  if (!isAtLeast(manifest.version, relationship?.compatibility?.minimum ?? requirement.minimum)) {
    errors.push(`${requirement.id} ${manifest.version} is older than the required version`);
  }
  if (!manifest.relationships?.systems?.some(system => system.id === "ptu")) {
    errors.push(`${requirement.id} does not declare PTR1e system compatibility`);
  }
  for (const marker of [requirement.api, ...requirement.sourceMarkers]) {
    if (!source.includes(marker)) {
      errors.push(`${requirement.id} source is missing ${marker}`);
    }
  }

  return {
    id: manifest.id,
    version: manifest.version,
    available: true
  };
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
