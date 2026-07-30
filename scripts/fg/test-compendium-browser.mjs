import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const basePath = path.join(
  systemRoot,
  "src/module/apps/compendium-browser/tabs/base.js"
);
const featsPath = path.join(
  systemRoot,
  "src/module/apps/compendium-browser/tabs/feats.js"
);

await testClassDocumentSorting();
await testResultCache();
await testConcurrentResultRendering();
testClassFilterDiscoverability();
testUdtClassMetadata();

console.log(JSON.stringify({ tests: 5, errors: [] }, null, 2));

async function testClassDocumentSorting() {
  const { CompendiumBrowserTab } = await loadCompendiumBrowserTab();

  globalThis.game = { i18n: { lang: "en" } };
  const tab = Object.create(CompendiumBrowserTab.prototype);
  tab.filterData = { order: { by: "class", direction: "asc" } };

  const sorted = tab.sortResult([
    { name: "Top Percentage [UDT]", class: "ace-trainer-udt" },
    { name: "Apparition [UDT]", class: "apparition-udt" },
    { name: "Elite Trainer [UDT]", class: "ace-trainer-udt" },
    { name: "Ace Trainer [UDT]", class: "ace-trainer-udt" }
  ]);

  assert.deepEqual(
    sorted.map(entry => entry.name),
    [
      "Ace Trainer [UDT]",
      "Elite Trainer [UDT]",
      "Top Percentage [UDT]",
      "Apparition [UDT]"
    ]
  );
}

async function testResultCache() {
  const { CompendiumBrowserTab } = await loadCompendiumBrowserTab();
  let filterCalls = 0;

  class CacheTestTab extends CompendiumBrowserTab {
    filterIndexData(entry) {
      filterCalls += 1;
      return entry.enabled;
    }
  }

  const tab = Object.create(CacheTestTab.prototype);
  tab.isInitialized = true;
  tab.indexData = Array.from({ length: 250 }, (_, index) => ({
    name: `Entry ${index.toString().padStart(3, "0")}`,
    enabled: index % 2 === 0
  }));
  tab.filterData = {
    search: { text: "" },
    order: { by: "name", direction: "asc" },
    marker: 0
  };
  tab.scrollLimit = 100;
  tab.resultCacheKey = null;
  tab.resultCache = [];

  tab.getIndexData(0);
  tab.scrollLimit = 200;
  tab.getIndexData(100);
  assert.equal(filterCalls, 250, "Scrolling should reuse the filtered and sorted result cache");

  tab.filterData.marker = 1;
  tab.getIndexData(0);
  assert.equal(filterCalls, 500, "Changing a filter should invalidate the result cache");
}

async function testConcurrentResultRendering() {
  const { CompendiumBrowserTab } = await loadCompendiumBrowserTab();
  let activeRenders = 0;
  let maximumConcurrentRenders = 0;

  globalThis.foundry = {
    applications: {
      handlebars: {
        async renderTemplate(_template, { entry }) {
          activeRenders += 1;
          maximumConcurrentRenders = Math.max(maximumConcurrentRenders, activeRenders);
          await new Promise(resolve => setTimeout(resolve, 5));
          activeRenders -= 1;
          return `<li>${entry.name}</li>`;
        }
      }
    }
  };
  globalThis.DOMParser = class {
    parseFromString(source) {
      return { body: { firstElementChild: source } };
    }
  };

  class RenderTestTab extends CompendiumBrowserTab {
    get templatePath() {
      return "test.hbs";
    }
  }

  const tab = new RenderTestTab({});
  tab.getIndexData = () => [
    { name: "One" },
    { name: "Two" },
    { name: "Three" }
  ];
  tab.filterData = {};
  const rendered = await tab.renderResult(0);

  assert.equal(rendered.length, 3);
  assert.ok(
    maximumConcurrentRenders > 1,
    "Result templates should render concurrently while preserving Promise.all ordering"
  );
}

function testClassFilterDiscoverability() {
  const source = fs.readFileSync(featsPath, "utf8");
  assert.match(
    source,
    /class:\s*\{\s*isExpanded:\s*true,/,
    "The Feature Class filter should be expanded by default"
  );
}

function testUdtClassMetadata() {
  const featsRoot = path.join(systemRoot, "packs/_source/feats");
  const documents = walkJson(featsRoot)
    .map(file => ({
      file,
      relative: path.relative(featsRoot, file),
      data: JSON.parse(fs.readFileSync(file, "utf8"))
    }))
    .filter(({ data }) => data.type === "feat");

  const classDocuments = documents.filter(({ data }) => (
    data.system?.keywords?.includes("Class")
    && /\[UDT\]/i.test(data.name ?? "")
  ));
  assert.ok(
    classDocuments.length >= 70,
    `Expected at least 70 UDT class documents, found ${classDocuments.length}`
  );

  const missingClass = documents.filter(({ data, relative }) => {
    const topFolder = relative.split(path.sep)[0].toLowerCase();
    const belongsToUdtClassFolder = topFolder.includes("-udt");
    const isClass = data.system?.keywords?.includes("Class");
    return (
      belongsToUdtClassFolder
      && !isClass
      && !String(data.system?.class ?? "").trim()
    );
  });
  assert.deepEqual(
    missingClass.map(({ relative }) => relative),
    [],
    "Every Feature in an UDT class folder should carry class metadata"
  );
}

async function loadCompendiumBrowserTab() {
  const source = fs.readFileSync(basePath, "utf8").replace(
    /^import .*?;\r?\n/,
    `const sluggify = value => String(value ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");\n`
  );
  const sourceUrl = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
  return import(`${sourceUrl}#${crypto.randomUUID()}`);
}

function walkJson(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walkJson(entryPath));
    else if (entry.name.endsWith(".json")) files.push(entryPath);
  }
  return files;
}
