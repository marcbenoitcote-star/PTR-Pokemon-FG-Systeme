import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const systemRoot = path.resolve(scriptDirectory, "..", "..");
const reviewDirectory = path.join(
  systemRoot,
  ".fg-imports",
  "feat-pruning",
  "2026-07-30"
);
const archivePath = path.join(
  reviewDirectory,
  "fvtt-Item-pack-pokemon-another-world-remove-item-feats-archive.json"
);
const archiveReportPath = path.join(reviewDirectory, "feat-archive-report.json");
const reviewPath = path.join(reviewDirectory, "removed-feats-review.md");

if (!fs.existsSync(archivePath)) {
  throw new Error(`Archive not found: ${archivePath}`);
}

const archiveBytes = fs.readFileSync(archivePath);
const archive = JSON.parse(archiveBytes.toString("utf8"));
const report = fs.existsSync(archiveReportPath)
  ? JSON.parse(fs.readFileSync(archiveReportPath, "utf8"))
  : null;
const missingSourceFolders = report?.missingSourceFolders ?? [];
const missingSourceFolderItemIds = new Set(
  missingSourceFolders.map(entry => entry.id)
);
const foldersById = new Map(
  archive.folders.map(folder => [folder._id, folder])
);
const folderPathCache = new Map();
const items = archive.items.map(item => ({
  id: item._id,
  name: item.name ?? "(sans nom)",
  folderPath: missingSourceFolderItemIds.has(item._id)
    ? "Racine / dossier source manquant"
    : resolveFolderPath(item.folder),
  className: readText(item.system?.class),
  source: readText(item.system?.source)
}));

items.sort((left, right) => (
  compareText(left.folderPath, right.folderPath)
  || compareText(left.name, right.name)
  || left.id.localeCompare(right.id)
));

const duplicateIds = findDuplicates(items.map(item => item.id));
if (duplicateIds.length > 0) {
  throw new Error(`Duplicate Item IDs in archive: ${duplicateIds.join(", ")}`);
}

const groupedByFolder = groupBy(items, item => item.folderPath);
const groupedByTopFolder = groupBy(items, item => topFolder(item.folderPath));
const archiveSha256 = crypto
  .createHash("sha256")
  .update(archiveBytes)
  .digest("hex")
  .toUpperCase();
const lines = [
  "# Liste de contrôle des Feats retirés",
  "",
  "Cette liste est générée directement depuis l’archive validée du nettoyage. Elle permet de vérifier exactement ce qui a été retiré du compendium **PTR Feats**.",
  "",
  "## Résumé",
  "",
  `- Feats retirés : **${items.length.toLocaleString("fr-CA")}**`,
  `- Dossiers archivés : **${archive.folders.length.toLocaleString("fr-CA")}**`,
  `- Archive source : \`${path.basename(archivePath)}\``,
  `- SHA-256 de l’archive : \`${archiveSha256}\``,
  "",
  "### Répartition par ancien dossier principal",
  "",
  "| Ancien dossier principal | Feats retirés |",
  "|---|---:|",
  ...[...groupedByTopFolder]
    .sort(([left], [right]) => compareText(left, right))
    .map(([folderName, entries]) => (
      `| ${escapeTableCell(folderName)} | ${entries.length.toLocaleString("fr-CA")} |`
    )),
  "",
  "## Ce qui reste dans PTR Feats",
  "",
  "Les éléments suivants ne figurent pas dans cette liste de retrait :",
  "",
  "- Tous les sous-dossiers de `1. Class League Battle [UDT]`",
  "- Tous les sous-dossiers de `1. Elementalist Class [UDT]`",
  "- Tous les sous-dossiers de `1. Fighter Class [UDT]`",
  "- Tous les sous-dossiers de `1. General Feature`",
  "- Tous les sous-dossiers de `1. Professional Class [UDT]`",
  "- Tous les sous-dossiers de `1. Supernatural Class [UDT]`",
  "- Glitch Bender",
  "- Heartless",
  "- Mentor",
  "- Messiah",
  "- Redeemer",
  "- Signer",
  "- Touched",
  "- Tyrant",
  "- Usurper",
  "- `Shield Proficiency`, conservé comme dépendance technique",
  "",
];

if (missingSourceFolders.length > 0) {
  lines.push(
    "## Feats dont l’ancien dossier était déjà manquant",
    "",
    "Ces Feats étaient bien présents dans le compendium d’origine, mais l’identifiant de leur dossier ne correspondait déjà plus à un dossier existant. Ils sont classés sous `Racine / dossier source manquant` dans la liste complète.",
    "",
    "| Feat | Ancien identifiant de dossier | ID |",
    "|---|---|---|",
    ...missingSourceFolders
      .sort((left, right) => compareText(left.name, right.name))
      .map(entry => (
        `| ${escapeTableCell(entry.name)} | \`${entry.missingFolderId}\` | \`${entry.id}\` |`
      )),
    ""
  );
}

lines.push(
  "## Liste complète des Feats retirés",
  "",
  ...[...groupedByFolder]
    .sort(([left], [right]) => compareText(left, right))
    .flatMap(([folderName, entries]) => [
      `### ${escapeHeading(folderName)} — ${entries.length.toLocaleString("fr-CA")}`,
      "",
      "| Feat | Class | Source | ID |",
      "|---|---|---|---|",
      ...entries.map(item => (
        `| ${escapeTableCell(item.name)} | ${escapeTableCell(item.className)} | ${escapeTableCell(item.source)} | \`${item.id}\` |`
      )),
      ""
    ])
);

fs.mkdirSync(reviewDirectory, { recursive: true });
fs.writeFileSync(reviewPath, `${lines.join("\n")}\n`);

console.log(JSON.stringify({
  reviewPath,
  archivePath,
  archiveSha256,
  counts: {
    items: items.length,
    folders: archive.folders.length,
    detailedFolderGroups: groupedByFolder.size,
    topFolderGroups: groupedByTopFolder.size,
    missingSourceFolders: missingSourceFolders.length
  },
  topFolderCounts: Object.fromEntries(
    [...groupedByTopFolder]
      .sort(([left], [right]) => compareText(left, right))
      .map(([folderName, entries]) => [folderName, entries.length])
  )
}, null, 2));

function resolveFolderPath(folderId) {
  if (!folderId) return "Racine / sans dossier";
  if (folderPathCache.has(folderId)) return folderPathCache.get(folderId);

  const names = [];
  const seen = new Set();
  let currentId = folderId;

  while (currentId && !seen.has(currentId)) {
    seen.add(currentId);
    const folder = foldersById.get(currentId);
    if (!folder) {
      names.unshift("Racine / dossier source manquant");
      break;
    }
    names.unshift(folder.name ?? "(dossier sans nom)");
    currentId = folder.folder;
  }

  if (currentId && seen.has(currentId)) {
    names.unshift("Racine / cycle de dossiers");
  }

  const resolved = names.join(" / ");
  folderPathCache.set(folderId, resolved);
  return resolved;
}

function topFolder(folderPath) {
  if (folderPath.startsWith("Racine /")) return folderPath;
  return folderPath.split(" / ")[0];
}

function readText(value) {
  if (typeof value === "string") return value;
  if (typeof value?.value === "string") return value.value;
  return "";
}

function compareText(left, right) {
  return left.localeCompare(right, "fr", {
    numeric: true,
    sensitivity: "base"
  });
}

function groupBy(entries, getKey) {
  const groups = new Map();
  for (const entry of entries) {
    const key = getKey(entry);
    const group = groups.get(key) ?? [];
    group.push(entry);
    groups.set(key, group);
  }
  return groups;
}

function findDuplicates(values) {
  const seen = new Set();
  const duplicates = new Set();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return [...duplicates];
}

function escapeTableCell(value) {
  const text = String(value ?? "").replaceAll("\r", " ").replaceAll("\n", " ");
  return text.replaceAll("\\", "\\\\").replaceAll("|", "\\|");
}

function escapeHeading(value) {
  return String(value ?? "").replaceAll("\r", " ").replaceAll("\n", " ");
}
