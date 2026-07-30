import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const stableWorkflowPath = path.join(
  systemRoot,
  ".github/workflows/latest-release.yml"
);
const prereleaseWorkflowPath = path.join(
  systemRoot,
  ".github/workflows/latest-prerelease.yml"
);
const staticImagesPath = path.join(systemRoot, "static/images");
const compatibilityImagesPath = path.join(staticImagesPath, "item_icons");

const workflowPaths = [stableWorkflowPath, prereleaseWorkflowPath];
for (const workflowPath of workflowPaths) {
  const workflow = fs.readFileSync(workflowPath, "utf8");
  assert.doesNotMatch(
    workflow,
    /cp\s+-r\s+static\/images\s+images(?:\s|$)/,
    `${path.basename(workflowPath)} must not duplicate the complete image library`
  );
  assert.match(
    workflow,
    /cp\s+-r\s+static\/images\/item_icons\s+images\/item_icons/,
    `${path.basename(workflowPath)} must retain legacy item icon compatibility`
  );
  for (const excluded of [
    "packs/_source",
    "node_modules",
    "package.json",
    "package-lock.json",
    "scripts",
    "utils"
  ]) {
    assert.ok(
      workflow.includes(`-x!${excluded}`),
      `${path.basename(workflowPath)} must exclude ${excluded}`
    );
  }
}

const scannedPaths = [
  path.join(systemRoot, "packs/_source"),
  path.join(systemRoot, "src"),
  path.join(systemRoot, "static"),
  path.join(systemRoot, "system.json")
];
const legacyDirectories = new Map();
for (const filePath of collectTextFiles(scannedPaths)) {
  const source = fs.readFileSync(filePath, "utf8");
  for (const match of source.matchAll(/systems\/ptu\/images\/([^/"'\\?\s<]+)/g)) {
    const directory = match[1];
    const references = legacyDirectories.get(directory) ?? [];
    references.push(path.relative(systemRoot, filePath));
    legacyDirectories.set(directory, references);
  }
}

const unexpectedDirectories = [...legacyDirectories.keys()].filter(
  directory => !["item_icons", "pokemon_sprites"].includes(directory)
);
assert.deepEqual(
  unexpectedDirectories,
  [],
  `Unexpected legacy system image directories: ${unexpectedDirectories.join(", ")}`
);

for (const reference of legacyDirectories.get("pokemon_sprites") ?? []) {
  assert.equal(
    reference.replaceAll("\\", "/"),
    "src/module/migration/migrations/108-sprites-fix.js",
    "Legacy pokemon_sprites references are only allowed in the migration compatibility handler"
  );
}

const fullImageBytes = directorySize(staticImagesPath);
const compatibilityImageBytes = directorySize(compatibilityImagesPath);
const avoidedDuplicateBytes = fullImageBytes - compatibilityImageBytes;
assert.ok(
  avoidedDuplicateBytes > 50 * 1024 * 1024,
  "The optimized layout should avoid at least 50 MiB of duplicate images"
);

console.log(JSON.stringify({
  workflows: workflowPaths.map(filePath => path.relative(systemRoot, filePath)),
  legacyImageDirectories: Object.fromEntries(
    [...legacyDirectories.entries()].map(([directory, references]) => [
      directory,
      new Set(references).size
    ])
  ),
  fullImageBytes,
  compatibilityImageBytes,
  avoidedDuplicateBytes,
  avoidedDuplicateMiB: Number((avoidedDuplicateBytes / 1024 / 1024).toFixed(2)),
  errors: []
}, null, 2));

function collectTextFiles(entries) {
  const files = [];
  for (const entryPath of entries) {
    const entry = fs.statSync(entryPath);
    if (entry.isFile()) {
      files.push(entryPath);
      continue;
    }

    for (const child of fs.readdirSync(entryPath, { withFileTypes: true })) {
      const childPath = path.join(entryPath, child.name);
      if (child.isDirectory()) files.push(...collectTextFiles([childPath]));
      else if (/\.(?:hbs|html|js|json|mjs|svg)$/i.test(child.name)) files.push(childPath);
    }
  }
  return files;
}

function directorySize(directory) {
  let total = 0;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    total += entry.isDirectory() ? directorySize(entryPath) : fs.statSync(entryPath).size;
  }
  return total;
}
