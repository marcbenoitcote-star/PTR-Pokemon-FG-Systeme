import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const packsRoot = path.join(systemRoot, "packs", "_source");
const edgesRoot = path.join(packsRoot, "poke-edges");
const defaultArchive = path.join(
  systemRoot,
  ".fg-imports",
  "poke-edge-pruning",
  "2026-07-30",
  "fvtt-Item-pack-pokemon-another-world-remove-item-poke-edges-archive.json"
);
const archivePath = readOption("--archive") ?? defaultArchive;
const archive = JSON.parse(fs.readFileSync(archivePath, "utf8"));
const archivedNames = new Map(
  archive.items.map(item => [item._id, item.name])
);
const changedFiles = [];
let replacements = 0;

for (const file of walk(packsRoot).filter(
  candidate => candidate.endsWith(".json")
)) {
  if (file.startsWith(`${edgesRoot}${path.sep}`)) continue;

  const original = fs.readFileSync(file, "utf8");
  let updated = original;
  let fileReplacements = 0;

  updated = updated.replace(
    /@UUID\[Compendium\.ptu\.poke-edges\.Item\.([A-Za-z0-9]{16})\]\{([^}]+)\}/g,
    (match, id, label) => replaceArchived(match, id, label)
  );
  updated = updated.replace(
    /@UUID\[Compendium\.ptu\.poke-edges\.Item\.([A-Za-z0-9]{16})\]/g,
    (match, id) => replaceArchived(match, id)
  );
  updated = updated.replace(
    /@Embed\[Compendium\.ptu\.poke-edges\.Item\.([A-Za-z0-9]{16})\]/g,
    (match, id) => replaceArchived(match, id)
  );
  updated = updated.replace(
    /@Compendium\[ptu\.poke-edges\.([A-Za-z0-9]{16})\]\{([^}]+)\}/g,
    (match, id, label) => replaceArchived(match, id, label)
  );
  updated = updated.replace(
    /@Compendium\[ptu\.poke-edges\.([A-Za-z0-9]{16})\]/g,
    (match, id) => replaceArchived(match, id)
  );

  if (updated === original) continue;

  JSON.parse(updated);
  fs.writeFileSync(file, updated);
  changedFiles.push({
    path: normalizePath(path.relative(systemRoot, file)),
    replacements: fileReplacements
  });
  replacements += fileReplacements;

  function replaceArchived(match, id, explicitLabel = null) {
    const archivedName = archivedNames.get(id);
    if (!archivedName) return match;

    fileReplacements += 1;
    return explicitLabel ?? archivedName;
  }
}

console.log(JSON.stringify({
  archivePath,
  replacements,
  changedFiles
}, null, 2));

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(target) : [target];
  });
}

function normalizePath(value) {
  return value.replaceAll("\\", "/");
}

function readOption(name) {
  const prefix = `${name}=`;
  const argument = process.argv.slice(2).find(value => value.startsWith(prefix));
  return argument ? path.resolve(argument.slice(prefix.length)) : null;
}
