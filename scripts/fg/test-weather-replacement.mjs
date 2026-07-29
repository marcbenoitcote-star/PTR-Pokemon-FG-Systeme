import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const sourcePath = path.join(systemRoot, "src/module/system/weather-replacement.js");
const source = fs.readFileSync(sourcePath, "utf8");
const sourceUrl = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const weatherReplacement = await import(sourceUrl);
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

try {
  testSettingRegistration();
  await testSuccessfulArchive();
  await testArchiveFailureKeepsLegacyData();
  await testMissingModuleNotification();
  console.log(JSON.stringify({ tests: 4, errors: [] }, null, 2));
}
finally {
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
}

function testSettingRegistration() {
  const registrations = new Map();
  globalThis.game = {
    settings: {
      register: (_namespace, key, definition) => registrations.set(key, definition)
    }
  };

  weatherReplacement.registerWeatherReplacementSettings();

  assert.deepEqual([...registrations.keys()], [
    "weatherEffects",
    "legacyWeatherEffectsBackup"
  ]);
  assert.deepEqual(registrations.get("weatherEffects").default, []);
  assert.deepEqual(registrations.get("legacyWeatherEffectsBackup").default, { archives: [] });
}

async function testSuccessfulArchive() {
  const legacyEffects = [
    { _id: "one", name: "Rain" },
    { _id: "two", name: "Global Blessing" }
  ];
  const values = new Map([
    ["weatherEffects", structuredClone(legacyEffects)],
    ["legacyWeatherEffectsBackup", { archives: [] }]
  ]);
  const writes = [];
  const notifications = notificationRecorder();
  installRuntime({
    values,
    notifications,
    set: async (key, value) => {
      writes.push([key, structuredClone(value)]);
      values.set(key, structuredClone(value));
      return value;
    }
  });

  await weatherReplacement.initializeWeatherReplacement();

  assert.equal(writes.length, 2);
  assert.equal(writes[0][0], "legacyWeatherEffectsBackup");
  assert.equal(writes[1][0], "weatherEffects");
  assert.deepEqual(values.get("weatherEffects"), []);

  const backup = values.get("legacyWeatherEffectsBackup");
  assert.equal(backup.archives.length, 1);
  assert.equal(backup.archives[0].systemVersion, "4.4.3.37-fg.3");
  assert.deepEqual(backup.archives[0].effects, legacyEffects);
  assert.equal(notifications.warnCalls.length, 1);
  assert.equal(notifications.errorCalls.length, 0);
}

async function testArchiveFailureKeepsLegacyData() {
  const legacyEffects = [{ _id: "one", name: "Rain" }];
  const values = new Map([
    ["weatherEffects", structuredClone(legacyEffects)],
    ["legacyWeatherEffectsBackup", { archives: [] }]
  ]);
  const writes = [];
  const notifications = notificationRecorder();
  installRuntime({
    values,
    notifications,
    set: async (key, value) => {
      writes.push([key, structuredClone(value)]);
      if (key === "legacyWeatherEffectsBackup") throw new Error("simulated write failure");
      values.set(key, structuredClone(value));
      return value;
    }
  });

  await weatherReplacement.initializeWeatherReplacement();

  assert.deepEqual(values.get("weatherEffects"), legacyEffects);
  assert.equal(writes.some(([key]) => key === "weatherEffects"), false);
  assert.equal(notifications.warnCalls.length, 0);
  assert.equal(notifications.errorCalls.length, 1);
}

async function testMissingModuleNotification() {
  const values = new Map([
    ["weatherEffects", []],
    ["legacyWeatherEffectsBackup", { archives: [] }]
  ]);
  const notifications = notificationRecorder();
  installRuntime({ values, notifications, moduleActive: false });

  await weatherReplacement.initializeWeatherReplacement();

  assert.equal(notifications.errorCalls.length, 1);
  assert.match(notifications.errorCalls[0][0], /PTU\.FGWeather\.ModuleMissing/);
}

function installRuntime({
  values,
  notifications,
  moduleActive = true,
  set = async (key, value) => {
    values.set(key, structuredClone(value));
    return value;
  }
}) {
  console.error = () => {};
  console.warn = () => {};
  globalThis.foundry = {
    utils: {
      deepClone: value => structuredClone(value)
    }
  };
  globalThis.ui = { notifications };
  globalThis.game = {
    user: { id: "gm-a", isGM: true },
    users: [
      { id: "gm-a", active: true, isGM: true },
      { id: "gm-b", active: true, isGM: true }
    ],
    system: { version: "4.4.3.37-fg.3" },
    modules: new Map([
      ["ptr1e-weather-atmosphere", { active: moduleActive }]
    ]),
    ptrWeatherAtmosphere: moduleActive
      ? {
          getSceneState() {},
          async setSceneState() {},
          async syncManagedEffects() {}
        }
      : undefined,
    settings: {
      get: (_namespace, key) => structuredClone(values.get(key)),
      set: (_namespace, key, value) => set(key, value)
    },
    i18n: {
      localize: key => key,
      format: (key, data) => `${key}:${data.count}`
    }
  };
}

function notificationRecorder() {
  return {
    warnCalls: [],
    errorCalls: [],
    warn(...args) {
      this.warnCalls.push(args);
    },
    error(...args) {
      this.errorCalls.push(args);
    }
  };
}
