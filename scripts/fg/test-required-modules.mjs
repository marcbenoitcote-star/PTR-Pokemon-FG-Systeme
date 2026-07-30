import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const source = fs.readFileSync(
  path.join(systemRoot, "src/module/system/required-modules.js"),
  "utf8"
);
const sourceUrl = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const {
  REQUIRED_MODULES,
  evaluateRequiredModules,
  initializeRequiredModuleValidation
} = await import(sourceUrl);

testRequirements();
testCompatibleModules();
testMissingInactiveAndOldModules();
testIncompatibleApi();
testRequiredSettings();
testRuntimeInitialization();
testDelayedApiInitialization();

console.log(JSON.stringify({ tests: 7, errors: [] }, null, 2));

function testRequirements() {
  assert.deepEqual(
    REQUIRED_MODULES.map(({ id, minimum, api }) => ({ id, minimum, api })),
    [
      {
        id: "ptr1e-weather-atmosphere",
        minimum: "0.1.6",
        api: "ptrWeatherAtmosphere"
      },
      {
        id: "ptr1e-runic-tab",
        minimum: "0.2.0",
        api: "ptrRunic"
      },
      {
        id: "ptr1e-ap-charges",
        minimum: "0.4.4",
        api: "ptrApCharges"
      },
      {
        id: "ptr1e-status-afflictions",
        minimum: "0.3.14",
        api: "ptrStatus"
      }
    ]
  );
}

function testCompatibleModules() {
  const runtime = compatibleRuntime();
  assert.deepEqual(evaluateRequiredModules(runtime), []);
}

function testMissingInactiveAndOldModules() {
  const runtime = compatibleRuntime();
  runtime.modules.delete("ptr1e-runic-tab");
  runtime.modules.get("ptr1e-weather-atmosphere").active = false;
  runtime.modules.get("ptr1e-ap-charges").version = "0.4.3";

  assert.deepEqual(
    evaluateRequiredModules(runtime).map(({ id, reason }) => ({ id, reason })),
    [
      { id: "ptr1e-weather-atmosphere", reason: "inactive" },
      { id: "ptr1e-runic-tab", reason: "not installed" },
      { id: "ptr1e-ap-charges", reason: "version 0.4.3" }
    ]
  );
}

function testIncompatibleApi() {
  const runtime = compatibleRuntime();
  delete runtime.apiHost.ptrRunic.setConfig;
  delete runtime.apiHost.ptrApCharges.spendAP;
  delete runtime.apiHost.ptrStatus.setTemporaryInjuries;

  const failures = evaluateRequiredModules(runtime);
  assert.equal(failures.length, 3);
  assert.match(failures[0].reason, /setConfig/);
  assert.match(failures[1].reason, /spendAP/);
  assert.match(failures[2].reason, /setTemporaryInjuries/);
}

function testRequiredSettings() {
  const runtime = compatibleRuntime();
  runtime.settingValues.set("ptr1e-status-afflictions.enabled", false);

  const failures = evaluateRequiredModules(runtime);
  assert.equal(failures.length, 1);
  assert.equal(failures[0].id, "ptr1e-status-afflictions");
  assert.match(failures[0].reason, /ptr1e-status-afflictions\.enabled/);
}

function testRuntimeInitialization() {
  const runtime = compatibleRuntime();
  const originalSetTimeout = globalThis.setTimeout;
  const originalConsoleError = console.error;
  const errorCalls = [];

  try {
    globalThis.setTimeout = callback => callback();
    console.error = () => {};
    globalThis.foundry = {
      utils: {
        isNewerVersion: runtime.isNewerVersion
      }
    };
    globalThis.ui = {
      notifications: {
        error: (...args) => errorCalls.push(args)
      }
    };
    globalThis.game = {
      user: { isGM: true },
      modules: runtime.modules,
      settings: runtime.settings,
      ptu: {},
      i18n: {
        format: (key, data) => `${key}:${data.modules}`
      },
      ...runtime.apiHost
    };

    initializeRequiredModuleValidation();
    assert.equal(errorCalls.length, 0);
    assert.equal(game.ptu.integrations["ptr1e-runic-tab"].active, true);
    assert.equal(game.ptu.integrations["ptr1e-status-afflictions"].active, true);

    game.modules.get("ptr1e-ap-charges").active = false;
    initializeRequiredModuleValidation();
    assert.equal(errorCalls.length, 1);
    assert.equal(game.ptu.integrations["ptr1e-ap-charges"].active, false);
    assert.equal(game.ptu.integrations["ptr1e-ap-charges"].reason, "inactive");

    game.user.isGM = false;
    game.modules.get("ptr1e-ap-charges").active = true;
    initializeRequiredModuleValidation();
    assert.equal(errorCalls.length, 1);
    assert.equal(game.ptu.integrations["ptr1e-ap-charges"].active, true);
  }
  finally {
    globalThis.setTimeout = originalSetTimeout;
    console.error = originalConsoleError;
  }
}

function testDelayedApiInitialization() {
  const runtime = compatibleRuntime();
  const originalSetTimeout = globalThis.setTimeout;
  const originalConsoleError = console.error;
  const scheduled = [];
  const errorCalls = [];

  try {
    globalThis.setTimeout = callback => {
      scheduled.push(callback);
      return scheduled.length;
    };
    console.error = () => {};
    globalThis.foundry = {
      utils: {
        isNewerVersion: runtime.isNewerVersion
      }
    };
    globalThis.ui = {
      notifications: {
        error: (...args) => errorCalls.push(args)
      }
    };
    globalThis.game = {
      user: { isGM: true },
      modules: runtime.modules,
      settings: runtime.settings,
      ptu: {},
      i18n: {
        format: (key, data) => `${key}:${data.modules}`
      },
      ...runtime.apiHost
    };

    delete game.ptrStatus;
    initializeRequiredModuleValidation({ maxAttempts: 3, retryDelay: 1 });
    assert.equal(scheduled.length, 1);

    scheduled.shift()();
    assert.equal(errorCalls.length, 0);
    assert.equal(scheduled.length, 1);
    assert.equal(game.ptu.integrations, undefined);

    game.ptrStatus = runtime.apiHost.ptrStatus;
    scheduled.shift()();
    assert.equal(errorCalls.length, 0);
    assert.equal(game.ptu.integrations["ptr1e-status-afflictions"].active, true);
  }
  finally {
    globalThis.setTimeout = originalSetTimeout;
    console.error = originalConsoleError;
  }
}

function compatibleRuntime() {
  const modules = new Map(REQUIRED_MODULES.map(requirement => [
    requirement.id,
    { active: true, version: requirement.minimum }
  ]));
  const apiHost = Object.fromEntries(REQUIRED_MODULES.map(requirement => [
    requirement.api,
    Object.fromEntries(requirement.methods.map(method => [method, () => {}]))
  ]));
  const settingValues = new Map();
  for (const requirement of REQUIRED_MODULES) {
    for (const setting of requirement.settings ?? []) {
      settingValues.set(
        `${setting.namespace}.${setting.key}`,
        setting.expected
      );
    }
  }
  const settings = {
    get: (namespace, key) => settingValues.get(`${namespace}.${key}`)
  };

  return {
    modules,
    apiHost,
    settings,
    settingValues,
    isNewerVersion: (candidate, baseline) => compareVersions(candidate, baseline) > 0
  };
}

function compareVersions(left, right) {
  const leftParts = left.split(".").map(Number);
  const rightParts = right.split(".").map(Number);
  const length = Math.max(leftParts.length, rightParts.length);
  for (let index = 0; index < length; index += 1) {
    const difference = (leftParts[index] ?? 0) - (rightParts[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}
