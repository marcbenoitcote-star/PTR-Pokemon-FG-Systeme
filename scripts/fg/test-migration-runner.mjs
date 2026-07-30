import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const runnerBasePath = path.join(systemRoot, "src/module/migration/runner/base.js");
const runnerPath = path.join(systemRoot, "src/module/migration/runner/index.js");

const { MigrationRunnerBase, MigrationBase } = await loadMigrationRunnerBase();

testHandlerDetection();
await testActorAndEmbeddedItemHandlers();
await testStandaloneItemHandlers();
testRunnerSkipsUnneededDocumentTypes();
testRunnerReportsTokenProgress();
testRunnerEmitsPhaseStatistics();

console.log(JSON.stringify({ tests: 6, errors: [] }, null, 2));

function testHandlerDetection() {
  class EmptyMigration extends MigrationBase {}
  class ActorMigration extends MigrationBase {
    async updateActor() {}
  }

  assert.equal(
    MigrationRunnerBase.hasMigrationHandler(new EmptyMigration(), "updateActor"),
    false,
    "Inherited no-op handlers must not count as migration work"
  );
  assert.equal(
    MigrationRunnerBase.hasMigrationHandler(new ActorMigration(), "updateActor"),
    true,
    "Overridden migration handlers must be detected"
  );
}

async function testActorAndEmbeddedItemHandlers() {
  const calls = { preItem: 0, actor: 0, item: 0 };

  class EmptyMigration extends MigrationBase {
    static version = 0.1;
  }
  class PreItemMigration extends MigrationBase {
    static version = 0.2;
    async preUpdateItem() {
      calls.preItem++;
    }
  }
  class ActorMigration extends MigrationBase {
    static version = 0.3;
    async updateActor(source) {
      calls.actor++;
      source.system.actorMigrated = true;
    }
  }
  class ItemMigration extends MigrationBase {
    static version = 0.4;
    async updateItem(source) {
      calls.item++;
      source.system.itemMigrated = true;
    }
  }

  const migrations = [
    new EmptyMigration(),
    new PreItemMigration(),
    new ActorMigration(),
    new ItemMigration()
  ];
  const runner = new MigrationRunnerBase(migrations);
  const actor = await runner.getUpdatedActor({
    _id: "actor",
    system: { schema: { version: 0.1, lastMigration: null } },
    items: [
      { _id: "one", system: { schema: { version: 0.1, lastMigration: null } } },
      { _id: "two", system: { schema: { version: 0.1, lastMigration: null } } }
    ]
  }, runner.migrations);

  assert.deepEqual(calls, { preItem: 2, actor: 1, item: 2 });
  assert.equal(actor.system.actorMigrated, true);
  assert.ok(actor.items.every(item => item.system.itemMigrated));
  assert.equal(actor.system.schema.version, 0.4);
  assert.ok(actor.items.every(item => item.system.schema.version === 0.4));
}

async function testStandaloneItemHandlers() {
  let calls = 0;
  class EmptyMigration extends MigrationBase {
    static version = 0.1;
  }
  class ItemMigration extends MigrationBase {
    static version = 0.2;
    async updateItem(source) {
      calls++;
      source.system.optimized = true;
    }
  }

  const migrations = [new EmptyMigration(), new ItemMigration()];
  const runner = new MigrationRunnerBase(migrations);
  const item = await runner.getUpdatedItem({
    _id: "item",
    type: "feat",
    system: { schema: { version: 0.1, lastMigration: null } }
  }, runner.migrations);

  assert.equal(calls, 1);
  assert.equal(item.system.optimized, true);
  assert.equal(item.system.schema.version, 0.2);
}

function testRunnerSkipsUnneededDocumentTypes() {
  const source = fs.readFileSync(runnerPath, "utf8");
  for (const handler of [
    "updateJournalEntry",
    "updateMacro",
    "updateTable",
    "updateUser",
    "migrate"
  ]) {
    assert.match(
      source,
      new RegExp(`hasHandler\\(\"${handler}\"\\)|hasMigrationHandler\\(migration, \"${handler}\"\\)`),
      `runMigrations should avoid scanning documents for unused ${handler} handlers`
    );
  }
}

function testRunnerReportsTokenProgress() {
  const source = fs.readFileSync(runnerPath, "utf8");
  assert.match(source, /const hasTokenMigrations = hasHandler\("updateToken"\)/);
  assert.match(source, /const hasSyntheticActorMigrations =/);
  assert.match(source, /this\.progress\.steps = tokenCount/);
  assert.match(source, /statistics\.tokens\+\+/);
}

function testRunnerEmitsPhaseStatistics() {
  const source = fs.readFileSync(runnerPath, "utf8");
  assert.match(source, /statistics\.durationMs =/);
  assert.match(source, /PTU System \| Migration phase completed/);
}

async function loadMigrationRunnerBase() {
  const migrationBaseStub = `
class MigrationBase {
  static version;
  version = this.constructor.version;
  async updateActor() {}
  async preUpdateItem() {}
  async updateItem() {}
  async updateJournalEntry() {}
  async updateMacro() {}
  async updateTable() {}
  async updateToken() {}
  async updateUser() {}
  async migrate() {}
}
`;
  const source = fs.readFileSync(runnerBasePath, "utf8").replace(
    /import \{ MigrationBase \} from "\.\.\/base\.js"\r?\n/,
    migrationBaseStub
  ).replace(
    /export \{ MigrationRunnerBase \}/,
    "export { MigrationRunnerBase, MigrationBase }"
  );
  const sourceUrl = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;

  globalThis.foundry = {
    utils: {
      deepClone: value => structuredClone(value)
    }
  };
  globalThis.game = {
    version: "13.351",
    system: { version: "4.4.3.37-fg.6" }
  };
  return import(sourceUrl);
}
