import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const moduleRoot = path.resolve(
  process.argv[2] ?? path.join(systemRoot, "..", "ptr1e-weather-atmosphere")
);
const errors = [];

const systemManifest = readJson(path.join(systemRoot, "system.json"));
const relationship = systemManifest.relationships?.requires?.find(
  entry => entry.id === "ptr1e-weather-atmosphere"
);

if (!relationship) {
  errors.push("system.json does not require ptr1e-weather-atmosphere");
}
else {
  if (relationship.type !== "module") {
    errors.push("ptr1e-weather-atmosphere relationship type is not module");
  }
  if (!relationship.manifest?.endsWith("/releases/latest/download/module.json")) {
    errors.push("ptr1e-weather-atmosphere relationship has no stable release manifest");
  }
  if (!isAtLeast(relationship.compatibility?.minimum, "0.1.6")) {
    errors.push("ptr1e-weather-atmosphere minimum version is lower than 0.1.6");
  }
}

const deletedLegacyPaths = [
  "src/module/apps/weather.js",
  "static/templates/apps/weather.hbs"
];
for (const relativePath of deletedLegacyPaths) {
  if (fs.existsSync(path.join(systemRoot, relativePath))) {
    errors.push(`legacy file still exists: ${relativePath}`);
  }
}

const sourceFiles = walk(path.join(systemRoot, "src"), file => file.endsWith(".js"));
const forbiddenPatterns = [
  ["Weather.globalEffects", /Weather\.globalEffects/],
  ["game.ptu.weather", /game\.ptu\.weather/],
  ["legacy weather button", /weatherButton/],
  ["legacy Weather import", /apps\/weather\.js/]
];
for (const [label, pattern] of forbiddenPatterns) {
  const matches = sourceFiles.filter(file => pattern.test(fs.readFileSync(file, "utf8")));
  if (matches.length) {
    errors.push(`${label} remains in ${matches.map(relative).join(", ")}`);
  }
}

const legacySettingMatches = sourceFiles.filter(file => (
  fs.readFileSync(file, "utf8").includes("weatherEffects")
));
if (
  legacySettingMatches.length !== 1
  || relative(legacySettingMatches[0]) !== "src/module/system/weather-replacement.js"
) {
  errors.push(
    `legacy weatherEffects usage is not isolated: ${legacySettingMatches.map(relative).join(", ")}`
  );
}

const replacementSource = fs.readFileSync(
  path.join(systemRoot, "src/module/system/weather-replacement.js"),
  "utf8"
);
for (const requiredText of ["legacyWeatherEffectsBackup"]) {
  if (!replacementSource.includes(requiredText)) {
    errors.push(`weather replacement is missing ${requiredText}`);
  }
}

const requiredModulesSource = fs.readFileSync(
  path.join(systemRoot, "src/module/system/required-modules.js"),
  "utf8"
);
for (const requiredText of [
  "ptr1e-weather-atmosphere",
  "getSceneState",
  "setSceneState",
  "syncManagedEffects"
]) {
  if (!requiredModulesSource.includes(requiredText)) {
    errors.push(`required-module validation is missing ${requiredText}`);
  }
}

for (const language of ["en", "es"]) {
  const translations = readJson(path.join(systemRoot, `static/lang/${language}.json`));
  for (const key of ["ModuleMissing", "LegacyArchived", "LegacyArchiveFailed"]) {
    if (!translations.PTU?.FGWeather?.[key]) {
      errors.push(`static/lang/${language}.json is missing PTU.FGWeather.${key}`);
    }
  }
}

let moduleSummary = { available: false };
if (!fs.existsSync(path.join(moduleRoot, "module.json"))) {
  errors.push(`local module manifest not found: ${path.join(moduleRoot, "module.json")}`);
}
else {
  const moduleManifest = readJson(path.join(moduleRoot, "module.json"));
  const moduleSource = fs.readFileSync(path.join(moduleRoot, "scripts/main.js"), "utf8");
  moduleSummary = {
    available: true,
    id: moduleManifest.id,
    version: moduleManifest.version
  };

  if (moduleManifest.id !== "ptr1e-weather-atmosphere") {
    errors.push(`unexpected local module id: ${moduleManifest.id}`);
  }
  if (!isAtLeast(moduleManifest.version, relationship?.compatibility?.minimum ?? "0.1.6")) {
    errors.push(
      `local module ${moduleManifest.version} is older than required `
      + `${relationship?.compatibility?.minimum}`
    );
  }
  for (const requiredText of [
    "game.ptrWeatherAtmosphere",
    "getSceneState",
    "setSceneState",
    "syncManagedEffects",
    "flags.ptr1e-weather-atmosphere.state"
  ]) {
    const normalizedRequirement = requiredText === "flags.ptr1e-weather-atmosphere.state"
      ? 'const STATE_FLAG = "state"'
      : requiredText;
    if (!moduleSource.includes(normalizedRequirement)) {
      errors.push(`local module source is missing ${requiredText}`);
    }
  }
}

const result = {
  system: {
    version: systemManifest.version,
    requiredModule: relationship ?? null
  },
  module: moduleSummary,
  sourceFilesChecked: sourceFiles.length,
  errors
};

console.log(JSON.stringify(result, null, 2));
if (errors.length) process.exitCode = 1;

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function walk(directory, include) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walk(fullPath, include));
    else if (include(fullPath)) files.push(fullPath);
  }
  return files;
}

function relative(file) {
  return path.relative(systemRoot, file).replaceAll("\\", "/");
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
