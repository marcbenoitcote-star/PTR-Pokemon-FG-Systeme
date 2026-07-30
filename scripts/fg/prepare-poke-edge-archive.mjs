import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const packsRoot = path.join(systemRoot, "packs", "_source");
const edgesRoot = path.join(packsRoot, "poke-edges");
const keepTopFolders = new Set(["Playtest", "Playtests", "UDT"]);
const prune = process.argv.includes("--prune");
const outputDirectory = readOption("--out")
  ?? path.join(systemRoot, ".fg-imports", "poke-edge-pruning", "2026-07-30");
const archivePath = path.join(
  outputDirectory,
  "fvtt-Item-pack-pokemon-another-world-remove-item-poke-edges-archive.json"
);
const reportPath = path.join(outputDirectory, "edge-archive-report.json");
const reviewPath = path.join(outputDirectory, "removed-edges-review.md");
const existingArchive = fs.existsSync(archivePath)
  ? JSON.parse(fs.readFileSync(archivePath, "utf8"))
  : null;

const sourceFiles = walk(edgesRoot).filter(file => file.endsWith(".json"));
const edgeFiles = sourceFiles.filter(
  file => path.basename(file) !== "_folder.json"
);
const folderFiles = sourceFiles.filter(
  file => path.basename(file) === "_folder.json"
);
const folders = folderFiles.map(file => ({
  data: JSON.parse(fs.readFileSync(file, "utf8")),
  file
}));
const foldersById = new Map(
  folders.map(folder => [folder.data._id, folder])
);
const edges = edgeFiles.map(file => {
  const raw = fs.readFileSync(file, "utf8");
  const data = JSON.parse(raw);
  const topFolder = findTopFolder(data.folder);

  return {
    data,
    file,
    raw,
    relativePath: normalizePath(path.relative(edgesRoot, file)),
    topFolder: topFolder?.name ?? null,
    keep: Boolean(topFolder && keepTopFolders.has(topFolder.name))
  };
});
const keptEdges = edges.filter(edge => edge.keep);
const archivedEdges = edges.filter(edge => !edge.keep);
const archivedIds = new Set(archivedEdges.map(edge => edge.data._id));

if (archivedEdges.length === 0 && existingArchive?.items?.length > 0) {
  validateArchive(existingArchive);
  writeReview(existingArchive);
  console.log(JSON.stringify({
    archivePath,
    reportPath,
    reviewPath,
    mode: "no-op; source pack already matches the requested scope",
    sourceItems: edges.length,
    preservedArchiveItems: existingArchive.items.length,
    preservedArchiveFolders: existingArchive.folders.length
  }, null, 2));
  process.exit(0);
}

const archivedFolderIds = new Set();
for (const edge of archivedEdges) {
  let folderId = edge.data.folder;

  while (folderId && !archivedFolderIds.has(folderId)) {
    archivedFolderIds.add(folderId);
    folderId = foldersById.get(folderId)?.data.folder ?? null;
  }
}

const archivedFolders = folders
  .filter(folder => archivedFolderIds.has(folder.data._id))
  .map(folder => folder.data);
const mergedArchiveItems = new Map(
  (existingArchive?.items ?? []).map(item => [item._id, item])
);
for (const edge of archivedEdges) {
  mergedArchiveItems.set(edge.data._id, {
    ...edge.data,
    folder: edge.data.folder && archivedFolderIds.has(edge.data.folder)
      ? edge.data.folder
      : null
  });
}
const mergedArchiveFolders = new Map(
  (existingArchive?.folders ?? []).map(folder => [folder._id, folder])
);
for (const folder of archivedFolders) {
  mergedArchiveFolders.set(folder._id, folder);
}

const referencesToArchive = findReferencesToArchive();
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

fs.mkdirSync(outputDirectory, { recursive: true });
fs.writeFileSync(archivePath, `${JSON.stringify(archive, null, 2)}\n`);
validateArchive(archive);
const archiveSha256 = sha256File(archivePath);
const report = {
  generatedAt: new Date().toISOString(),
  mode: prune
    ? "archive created, then source edge pack pruned"
    : "archive-only; no source edge was deleted",
  keepRule: {
    exactTopFoldersWithDescendants: [...keepTopFolders],
    dependencyClosure: false
  },
  counts: {
    total: edges.length,
    finalKeep: keptEdges.length,
    archive: archivedEdges.length,
    archiveFolders: archivedFolders.length,
    cumulativeArchive: archive.items.length,
    cumulativeArchiveFolders: archive.folders.length
  },
  keptFolderCounts: Object.fromEntries(
    [...keepTopFolders].map(folderName => [
      folderName,
      keptEdges.filter(edge => edge.topFolder === folderName).length
    ])
  ),
  bytes: {
    total: sumBytes(edges),
    finalKeep: sumBytes(keptEdges),
    archive: sumBytes(archivedEdges)
  },
  referencesToArchive: {
    total: referencesToArchive.length,
    uniqueSources: new Set(
      referencesToArchive.map(reference => reference.source)
    ).size,
    uniqueTargets: new Set(
      referencesToArchive.map(reference => reference.targetId)
    ).size,
    entries: referencesToArchive
  },
  archiveSha256,
  prune: prune ? pruneEdgeSources() : null
};

fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
writeReview(archive);

console.log(JSON.stringify({
  archivePath,
  reportPath,
  reviewPath,
  mode: report.mode,
  counts: report.counts,
  keptFolderCounts: report.keptFolderCounts,
  bytes: report.bytes,
  referencesToArchive: {
    total: report.referencesToArchive.total,
    uniqueSources: report.referencesToArchive.uniqueSources,
    uniqueTargets: report.referencesToArchive.uniqueTargets
  },
  archiveSha256,
  prune: report.prune
}, null, 2));

function findReferencesToArchive() {
  const references = [];
  const pattern = /Compendium\.ptu\.poke-edges\.Item\.([A-Za-z0-9]{16})|@Compendium\[ptu\.poke-edges\.([A-Za-z0-9]{16})\]/g;

  for (const file of walk(packsRoot).filter(
    candidate => candidate.endsWith(".json")
  )) {
    const raw = fs.readFileSync(file, "utf8");
    const relativePath = normalizePath(path.relative(packsRoot, file));
    const sourceEdge = file.startsWith(`${edgesRoot}${path.sep}`)
      && path.basename(file) !== "_folder.json"
      ? edges.find(edge => edge.file === file)
      : null;

    pattern.lastIndex = 0;
    for (
      let match = pattern.exec(raw);
      match;
      match = pattern.exec(raw)
    ) {
      const targetId = match[1] ?? match[2];
      if (!archivedIds.has(targetId)) continue;
      if (sourceEdge && archivedIds.has(sourceEdge.data._id)) continue;

      references.push({
        source: relativePath,
        sourceType: sourceEdge ? "kept-edge" : relativePath.split("/")[0],
        targetId,
        targetName: edges.find(edge => edge.data._id === targetId)?.data.name
          ?? null
      });
    }
  }

  return references;
}

function pruneEdgeSources() {
  for (const edge of archivedEdges) {
    assertInsideEdgesRoot(edge.file);
    fs.unlinkSync(edge.file);
  }

  const keptFolderIds = new Set(
    folders
      .filter(folder => keepTopFolders.has(findTopFolder(folder.data._id)?.name))
      .map(folder => folder.data._id)
  );
  const removedFolders = [];

  for (const folder of folders) {
    if (keptFolderIds.has(folder.data._id)) continue;

    assertInsideEdgesRoot(folder.file);
    fs.unlinkSync(folder.file);
    removedFolders.push({
      id: folder.data._id,
      name: folder.data.name,
      path: normalizePath(path.relative(edgesRoot, folder.file))
    });
  }

  const directories = findDirectories(edgesRoot)
    .sort((left, right) => right.length - left.length);
  let emptyDirectoriesRemoved = 0;

  for (const directory of directories) {
    if (fs.readdirSync(directory).length > 0) continue;
    assertInsideEdgesRoot(directory);
    fs.rmdirSync(directory);
    emptyDirectoriesRemoved += 1;
  }

  return {
    itemsRemoved: archivedEdges.length,
    foldersRemoved: removedFolders.length,
    emptyDirectoriesRemoved,
    removedFolders
  };
}

function writeReview(value) {
  const folderMap = new Map(
    value.folders.map(folder => [folder._id, folder])
  );
  const rows = value.items
    .map(item => ({
      id: item._id,
      name: item.name ?? "(sans nom)",
      folder: resolveFolderPath(item.folder, folderMap),
      source: readText(item.system?.source)
    }))
    .sort((left, right) => (
      left.folder.localeCompare(right.folder, "fr", {
        sensitivity: "base",
        numeric: true
      })
      || left.name.localeCompare(right.name, "fr", {
        sensitivity: "base",
        numeric: true
      })
    ));
  const digest = sha256File(archivePath);
  const lines = [
    "# Liste de contrôle des Poke Edges retirés",
    "",
    "Cette liste est générée directement depuis l’archive Foundry du nettoyage du compendium **PTR Poke Edges**.",
    "",
    `- Poke Edges retirés : **${rows.length.toLocaleString("fr-CA")}**`,
    `- Dossiers archivés : **${value.folders.length.toLocaleString("fr-CA")}**`,
    `- SHA-256 de l’archive : \`${digest}\``,
    "",
    "## Ce qui reste dans PTR Poke Edges",
    "",
    "- Le dossier `Playtest` et tous ses descendants",
    "- Le dossier `UDT` et tous ses descendants",
    "",
    "## Liste complète des Poke Edges retirés",
    "",
    "| Poke Edge | Ancien dossier | Source | ID |",
    "|---|---|---|---|",
    ...rows.map(row => (
      `| ${escapeTableCell(row.name)} | ${escapeTableCell(row.folder)} | ${escapeTableCell(row.source)} | \`${row.id}\` |`
    )),
    ""
  ];

  fs.writeFileSync(reviewPath, lines.join("\n"));
}

function resolveFolderPath(folderId, folderMap) {
  if (!folderId) return "Racine / sans dossier";
  const names = [];
  const seen = new Set();
  let current = folderMap.get(folderId);

  while (current && !seen.has(current._id)) {
    seen.add(current._id);
    names.unshift(current.name ?? "(dossier sans nom)");
    current = current.folder ? folderMap.get(current.folder) : null;
  }

  return names.join(" / ") || "Racine / dossier source manquant";
}

function findTopFolder(folderId) {
  let current = foldersById.get(folderId);
  let last = null;
  const seen = new Set();

  while (current && !seen.has(current.data._id)) {
    seen.add(current.data._id);
    last = current;
    current = current.data.folder
      ? foldersById.get(current.data.folder)
      : null;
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

function readText(value) {
  if (typeof value === "string") return value;
  if (typeof value?.value === "string") return value.value;
  return "";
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

function sha256File(file) {
  return crypto
    .createHash("sha256")
    .update(fs.readFileSync(file))
    .digest("hex")
    .toUpperCase();
}

function escapeTableCell(value) {
  return String(value ?? "")
    .replaceAll("\r", " ")
    .replaceAll("\n", " ")
    .replaceAll("\\", "\\\\")
    .replaceAll("|", "\\|");
}

function assertInsideEdgesRoot(target) {
  const relative = path.relative(edgesRoot, target);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Refusing to modify outside the Poke Edge source: ${target}`);
  }
}
