import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const packsRoot = path.join(systemRoot, "packs", "_source");
const featsRoot = path.join(packsRoot, "feats");

const keepTopFolders = new Set([
  "1. Class League Battle [UDT]",
  "1. Elementalist Class [UDT]",
  "1. Fighter Class [UDT]",
  "1. General Feature",
  "1. Professional Class [UDT]",
  "1. Supernatural Class [UDT]"
]);

// These virtual class folders and their exact contents were captured from the
// live PTR Feats compendium in Pokemon Another World on 2026-07-30.
const keepVirtualFolders = new Map([
  ["Glitch Bender", [
    "Code Injection",
    "Corrupt Reality",
    "Glitch Bender",
    "Glitch Burst",
    "Glitch Shuffle",
    "I Am Error",
    "Null Error"
  ]],
  ["Heartless", [
    "Heartless",
    "I Shall Bring You Despair",
    "Not A God, But A Demon",
    "Unrivaled Battle Power Rank 1",
    "Unrivaled Battle Power Rank 2",
    "Unrivaled Battle Power Rank 3"
  ]],
  ["Mentor", [
    "Egg Tutor",
    "Expand Horizons",
    "Guidance",
    "Lessons",
    "Lifelong Learning",
    "Mentor",
    "Move Tutor",
    "Tutoring"
  ]],
  ["Messiah", [
    "In My Name Rank 1",
    "In My Name Rank 2",
    "In My Name Rank 3",
    "In My Name Rank 4",
    "Messiah"
  ]],
  ["Redeemer", [
    "Banisher of Malice",
    "Deep Breaths",
    "Light Within Darkness",
    "Open Your Heart",
    "Redeemer",
    "Silver Bullet",
    "Warrior of Light"
  ]],
  ["Signer", [
    "Sign Mastery Rank 1",
    "Sign Mastery Rank 2",
    "Sign Mastery Rank 3",
    "Sign Mastery Rank 4",
    "Signer"
  ]],
  ["Touched", [
    "Major Gift",
    "Pact Gift"
  ]],
  ["Tyrant", [
    "Hardened Heart",
    "No Room For Failure",
    "Obey Me!",
    "Shadowblooded",
    "This Machine",
    "Tyrant",
    "Ultraviolet"
  ]],
  ["Usurper", [
    "Gift of Power",
    "Shared Strengths Rank 1",
    "Shared Strengths Rank 2",
    "Shared Strengths Rank 3",
    "Usurper"
  ]]
]);

const keepVirtualItemNames = new Set(
  [...keepVirtualFolders.values()].flat()
);
const prune = process.argv.includes("--prune");
const outputDirectory = readOption("--out")
  ?? path.join(systemRoot, ".fg-imports", "feat-pruning", "2026-07-30");
const archivePath = path.join(
  outputDirectory,
  "fvtt-Item-pack-pokemon-another-world-remove-item-feats-archive.json"
);
const reportPath = path.join(outputDirectory, "feat-archive-report.json");
const existingArchive = fs.existsSync(archivePath)
  ? JSON.parse(fs.readFileSync(archivePath, "utf8"))
  : null;

const allFeatSourceFiles = walk(featsRoot)
  .filter(file => file.endsWith(".json"));
const featFiles = allFeatSourceFiles
  .filter(file => path.basename(file) !== "_folder.json");
const folderFiles = allFeatSourceFiles
  .filter(file => path.basename(file) === "_folder.json");
const folders = folderFiles.map(file => ({
  data: JSON.parse(fs.readFileSync(file, "utf8")),
  file
}));
const foldersById = new Map(folders.map(folder => [folder.data._id, folder]));
const generalFolder = folders.find(
  folder => folder.data.name === "1. General Feature" && !folder.data.folder
);

if (!generalFolder) {
  throw new Error("The top-level 1. General Feature folder is missing.");
}

const feats = featFiles.map(file => {
  const raw = fs.readFileSync(file, "utf8");
  const data = JSON.parse(raw);
  const relativePath = normalizePath(path.relative(featsRoot, file));
  const topFolder = findTopFolder(data.folder);
  const keptByRealFolder = keepTopFolders.has(topFolder?.name);
  const keptByVirtualFolder = keepVirtualItemNames.has(data.name);

  return {
    data,
    file,
    raw,
    relativePath,
    topFolder: topFolder?.name ?? null,
    baseKeep: keptByRealFolder || keptByVirtualFolder,
    keptByRealFolder,
    keptByVirtualFolder
  };
});

const featsById = new Map(feats.map(feat => [feat.data._id, feat]));
const keptIds = new Set(
  feats.filter(feat => feat.baseKeep).map(feat => feat.data._id)
);
const dependencyReasons = new Map();
const featReferencePattern = /Compendium\.ptu\.feats\.Item\.([A-Za-z0-9]{16})/g;

let dependencyAdded = true;
while (dependencyAdded) {
  dependencyAdded = false;

  for (const keptId of [...keptIds]) {
    const source = featsById.get(keptId);
    featReferencePattern.lastIndex = 0;

    for (
      let match = featReferencePattern.exec(source.raw);
      match;
      match = featReferencePattern.exec(source.raw)
    ) {
      const targetId = match[1];
      if (!featsById.has(targetId) || keptIds.has(targetId)) continue;

      keptIds.add(targetId);
      dependencyReasons.set(targetId, source.data.name);
      dependencyAdded = true;
    }
  }
}

const keptFeats = feats.filter(feat => keptIds.has(feat.data._id));
const archivedFeats = feats.filter(feat => !keptIds.has(feat.data._id));
const archivedIds = new Set(archivedFeats.map(feat => feat.data._id));

if (archivedFeats.length === 0 && existingArchive?.items?.length > 0) {
  validateArchive(existingArchive);
  console.log(JSON.stringify({
    archivePath,
    reportPath,
    mode: "no-op; source pack already matches the requested scope",
    sourceItems: feats.length,
    preservedArchiveItems: existingArchive.items.length,
    preservedArchiveFolders: existingArchive.folders.length
  }, null, 2));
  process.exit(0);
}

const archivedFolderIds = new Set();

for (const feat of archivedFeats) {
  let folderId = feat.data.folder;

  while (folderId && !archivedFolderIds.has(folderId)) {
    archivedFolderIds.add(folderId);
    folderId = foldersById.get(folderId)?.data.folder ?? null;
  }
}

const archivedFolders = folders
  .filter(folder => archivedFolderIds.has(folder.data._id))
  .map(folder => folder.data);
const missingSourceFolders = archivedFeats
  .filter(feat => feat.data.folder && !foldersById.has(feat.data.folder))
  .map(feat => ({
    id: feat.data._id,
    name: feat.data.name,
    missingFolderId: feat.data.folder,
    path: feat.relativePath
  }));
const mergedArchiveItems = new Map(
  (existingArchive?.items ?? []).map(item => [item._id, item])
);
for (const feat of archivedFeats) {
  mergedArchiveItems.set(feat.data._id, {
    ...feat.data,
    folder: feat.data.folder && foldersById.has(feat.data.folder)
      ? feat.data.folder
      : null
  });
}
const mergedArchiveFolders = new Map(
  (existingArchive?.folders ?? []).map(folder => [folder._id, folder])
);
for (const folder of archivedFolders) {
  mergedArchiveFolders.set(folder._id, folder);
}

const referencesToArchive = [];
for (const file of walk(packsRoot).filter(candidate => candidate.endsWith(".json"))) {
  const raw = fs.readFileSync(file, "utf8");
  const relativePath = normalizePath(path.relative(packsRoot, file));
  let sourceFeat = null;

  if (
    file.startsWith(`${featsRoot}${path.sep}`)
    && path.basename(file) !== "_folder.json"
  ) {
    const sourceData = JSON.parse(raw);
    sourceFeat = featsById.get(sourceData._id) ?? null;
  }

  featReferencePattern.lastIndex = 0;
  for (
    let match = featReferencePattern.exec(raw);
    match;
    match = featReferencePattern.exec(raw)
  ) {
    const targetId = match[1];
    if (!archivedIds.has(targetId)) continue;
    if (sourceFeat && !keptIds.has(sourceFeat.data._id)) continue;

    referencesToArchive.push({
      source: relativePath,
      sourceType: sourceFeat ? "kept-feat" : relativePath.split("/")[0],
      targetId,
      targetName: featsById.get(targetId)?.data.name ?? null
    });
  }
}

const archive = {
  package: "world.remove-item",
  metadata: {
    label: "Remove item",
    type: "Item",
    name: "remove-item",
    path: "packs/remove-item",
    system: "ptu",
    ownership: {
      PLAYER: "NONE",
      ASSISTANT: "OWNER"
    },
    flags: {},
    package: "world",
    id: "world.remove-item",
    packageType: "world",
    packageName: "pokemon-another-world"
  },
  type: "Item",
  items: [...mergedArchiveItems.values()],
  source: {
    world: "pokemon-another-world",
    system: "ptu",
    version: {
      core: "13.351",
      system: readSystemVersion()
    }
  },
  folders: [...mergedArchiveFolders.values()]
};

const keptFolderCounts = Object.fromEntries(
  [...keepTopFolders].map(folderName => [
    folderName,
    keptFeats.filter(feat => feat.topFolder === folderName).length
  ])
);
const virtualFolderCounts = Object.fromEntries(
  [...keepVirtualFolders].map(([folderName, names]) => [
    folderName,
    names.filter(name => feats.some(feat => feat.data.name === name)).length
  ])
);

const report = {
  generatedAt: new Date().toISOString(),
  mode: prune
    ? "archive created, then source feat pack pruned"
    : "archive-only; no source feat was deleted",
  keepRule: {
    exactTopFoldersWithDescendants: [...keepTopFolders],
    exactVirtualFolders: Object.fromEntries(keepVirtualFolders),
    dependencyClosure: true
  },
  counts: {
    total: feats.length,
    requestedKeep: feats.filter(feat => feat.baseKeep).length,
    dependencyKeep: dependencyReasons.size,
    finalKeep: keptFeats.length,
    archive: archivedFeats.length,
    archiveFolders: archivedFolders.length,
    cumulativeArchive: archive.items.length,
    cumulativeArchiveFolders: archive.folders.length
  },
  keptFolderCounts,
  virtualFolderCounts,
  bytes: {
    total: sumBytes(feats),
    finalKeep: sumBytes(keptFeats),
    archive: sumBytes(archivedFeats)
  },
  dependencyKeep: [...dependencyReasons].map(([id, requiredBy]) => ({
    id,
    name: featsById.get(id)?.data.name ?? null,
    requiredBy,
    path: featsById.get(id)?.relativePath ?? null
  })),
  missingSourceFolders,
  referencesToArchive: {
    total: referencesToArchive.length,
    uniqueSources: new Set(referencesToArchive.map(reference => reference.source)).size,
    uniqueTargets: new Set(referencesToArchive.map(reference => reference.targetId)).size,
    entries: referencesToArchive
  },
  prune: null
};

fs.mkdirSync(outputDirectory, { recursive: true });
fs.writeFileSync(archivePath, `${JSON.stringify(archive, null, 2)}\n`);
validateArchive(archive);

if (prune) {
  report.prune = pruneFeatSources();
}

fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

console.log(JSON.stringify({
  archivePath,
  reportPath,
  mode: report.mode,
  counts: report.counts,
  keptFolderCounts: report.keptFolderCounts,
  virtualFolderCounts: report.virtualFolderCounts,
  bytes: report.bytes,
  dependencyKeep: report.dependencyKeep,
  missingSourceFolders: report.missingSourceFolders,
  referencesToArchive: {
    total: report.referencesToArchive.total,
    uniqueSources: report.referencesToArchive.uniqueSources,
    uniqueTargets: report.referencesToArchive.uniqueTargets
  },
  prune: report.prune
}, null, 2));

function pruneFeatSources() {
  const relocated = [];

  for (const feat of keptFeats) {
    let targetFolder = feat.data.folder;

    if (dependencyReasons.has(feat.data._id)) {
      targetFolder = generalFolder.data._id;
    }
    else if (feat.keptByVirtualFolder && !feat.keptByRealFolder) {
      targetFolder = null;
    }

    if (targetFolder !== feat.data.folder) {
      feat.data.folder = targetFolder;
      assertInsideFeatRoot(feat.file);
      fs.writeFileSync(feat.file, `${JSON.stringify(feat.data, null, 2)}\n`);
      relocated.push({
        id: feat.data._id,
        name: feat.data.name,
        path: feat.relativePath,
        folder: targetFolder
      });
    }
  }

  for (const feat of archivedFeats) {
    assertInsideFeatRoot(feat.file);
    fs.unlinkSync(feat.file);
  }

  const keptFolderIds = new Set(
    folders
      .filter(folder => keepTopFolders.has(findTopFolder(folder.data._id)?.name))
      .map(folder => folder.data._id)
  );
  const removedFolders = [];

  for (const folder of folders) {
    if (keptFolderIds.has(folder.data._id)) continue;

    assertInsideFeatRoot(folder.file);
    fs.unlinkSync(folder.file);
    removedFolders.push({
      id: folder.data._id,
      name: folder.data.name,
      path: normalizePath(path.relative(featsRoot, folder.file))
    });
  }

  const directories = findDirectories(featsRoot)
    .sort((left, right) => right.length - left.length);
  let emptyDirectoriesRemoved = 0;

  for (const directory of directories) {
    if (fs.readdirSync(directory).length > 0) continue;
    assertInsideFeatRoot(directory);
    fs.rmdirSync(directory);
    emptyDirectoriesRemoved += 1;
  }

  return {
    itemsRemoved: archivedFeats.length,
    foldersRemoved: removedFolders.length,
    emptyDirectoriesRemoved,
    relocated,
    removedFolders
  };
}

function findTopFolder(folderId) {
  let current = foldersById.get(folderId);
  let last = null;
  const seen = new Set();

  while (current && !seen.has(current.data._id)) {
    seen.add(current.data._id);
    last = current;
    if (!current.data.folder) break;
    current = foldersById.get(current.data.folder);
  }

  return last?.data ?? null;
}

function validateArchive(value) {
  const itemIds = value.items.map(item => item._id);
  const folderIds = new Set(value.folders.map(folder => folder._id));

  if (new Set(itemIds).size !== itemIds.length) {
    throw new Error("The archive contains duplicate Item IDs.");
  }
  if (value.items.some(item => item.folder && !folderIds.has(item.folder))) {
    throw new Error("The archive contains an Item with a missing folder.");
  }
  if (value.folders.some(folder => folder.folder && !folderIds.has(folder.folder))) {
    throw new Error("The archive contains a Folder with a missing parent.");
  }
}

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(target) : [target];
  });
}

function findDirectories(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (!entry.isDirectory()) return [];
    const target = path.join(directory, entry.name);
    return [target, ...findDirectories(target)];
  });
}

function normalizePath(value) {
  return value.replaceAll("\\", "/");
}

function sumBytes(entries) {
  return entries.reduce(
    (total, entry) => total + Buffer.byteLength(entry.raw, "utf8"),
    0
  );
}

function readOption(name) {
  const prefix = `${name}=`;
  const argument = process.argv.slice(2).find(value => value.startsWith(prefix));
  return argument ? path.resolve(argument.slice(prefix.length)) : null;
}

function readSystemVersion() {
  const system = JSON.parse(
    fs.readFileSync(path.join(systemRoot, "system.json"), "utf8")
  );
  return system.version;
}

function assertInsideFeatRoot(target) {
  const relative = path.relative(featsRoot, target);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Refusing to modify a path outside the feat source: ${target}`);
  }
}
