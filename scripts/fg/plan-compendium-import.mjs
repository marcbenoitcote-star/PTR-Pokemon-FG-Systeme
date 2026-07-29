import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const DIRECT_PACKS = new Map([
    ["compendium-ptr-rolltables", "rolltables"],
    ["compendium-ptr-moves", "moves"],
    ["compendium-ptr-journals", "journals"],
    ["compendium-ptr-items", "items"],
    ["compendium-ptr-feats", "feats"],
]);

const ITEM_TYPE_PACKS = new Map([
    ["ability", "abilities"],
    ["capability", "capabilities"],
    ["condition", "effects"],
    ["edge", "edges"],
    ["effect", "effects"],
    ["pokeedge", "poke-edges"],
    ["species", "species"],
]);

async function* walkJson(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const entryPath = path.join(directory, entry.name);
        if (entry.isDirectory()) yield* walkJson(entryPath);
        else if (entry.isFile() && path.extname(entry.name) === ".json") yield entryPath;
    }
}

function slugify(name) {
    const value = String(name ?? "");
    const startsNegativeNumber = /^-\d/.test(value.trim());
    return (
        (startsNegativeNumber ? "-" : "") +
        value
            .toLowerCase()
            .replace("'", "")
            .replace(/[^a-z0-9]+/gi, " ")
            .trim()
            .replace(/\s+|-{2,}/g, "-")
    );
}

function canonicalize(value) {
    if (Array.isArray(value)) return value.map(canonicalize);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
        Object.keys(value)
            .sort()
            .map((key) => [key, canonicalize(value[key])])
    );
}

function comparable(value, { material = false } = {}) {
    const copy = structuredClone(value);
    delete copy._key;
    if (material) {
        delete copy._stats;
        delete copy.flags?.exportSource;
        delete copy.flags?.importSource;
        delete copy.flags?.core?.sourceId;
        if (copy.flags?.core && Object.keys(copy.flags.core).length === 0) {
            delete copy.flags.core;
        }
    }
    return JSON.stringify(canonicalize(copy));
}

function addToIndex(index, key, value) {
    if (!key) return;
    const entries = index.get(key) ?? [];
    entries.push(value);
    index.set(key, entries);
}

async function loadPack(sourceRoot, pack) {
    const directory = path.join(sourceRoot, pack);
    const documents = [];
    const folders = [];

    for await (const filePath of walkJson(directory)) {
        const data = JSON.parse(await readFile(filePath, "utf8"));
        const entry = {
            data,
            filePath,
            relativePath: path.relative(directory, filePath),
        };
        if (path.basename(filePath) === "_folder.json") folders.push(entry);
        else documents.push(entry);
    }

    const documentById = new Map();
    const folderById = new Map();
    const documentBySlug = new Map();
    const documentByName = new Map();

    for (const entry of documents) {
        if (entry.data._id) documentById.set(entry.data._id, entry);
        const type = entry.data.type ?? "";
        const slug = entry.data.system?.slug || slugify(entry.data.name);
        addToIndex(documentBySlug, `${type}\0${slug}`, entry);
        addToIndex(documentByName, `${type}\0${String(entry.data.name ?? "").toLowerCase()}`, entry);
    }
    for (const entry of folders) {
        if (entry.data._id) folderById.set(entry.data._id, entry);
    }

    return {
        pack,
        directory,
        documents,
        folders,
        documentById,
        documentBySlug,
        documentByName,
        folderById,
    };
}

function getExportPackName(data) {
    return data?.metadata?.name ?? null;
}

function resolveDocumentPack(data, document) {
    const directPack = DIRECT_PACKS.get(getExportPackName(data));
    if (directPack) return directPack;
    const target = ITEM_TYPE_PACKS.get(document?.type);
    if (!target) {
        throw new Error(
            `No target pack mapping for item type ${JSON.stringify(document?.type)} ` +
                `from ${getExportPackName(data)}`
        );
    }
    return target;
}

function buildFolderTargets(data) {
    const folders = new Map((data.folders ?? []).map((folder) => [folder._id, folder]));
    const targets = new Map([...folders.keys()].map((id) => [id, new Set()]));
    const directPack = DIRECT_PACKS.get(getExportPackName(data));

    if (directPack) {
        for (const set of targets.values()) set.add(directPack);
        return { folders, targets };
    }

    for (const document of data.items ?? []) {
        const targetPack = resolveDocumentPack(data, document);
        let folderId = document.folder;
        const seen = new Set();
        while (folderId && folders.has(folderId) && !seen.has(folderId)) {
            seen.add(folderId);
            targets.get(folderId).add(targetPack);
            folderId = folders.get(folderId).folder;
        }
    }
    return { folders, targets };
}

function matchDocument(packIndex, document) {
    const idMatch = document._id ? packIndex.documentById.get(document._id) : null;
    if (idMatch) return { method: "id", entry: idMatch };

    const type = document.type ?? "";
    const slug = document.system?.slug || slugify(document.name);
    const slugMatches = packIndex.documentBySlug.get(`${type}\0${slug}`) ?? [];
    if (slugMatches.length === 1) return { method: "slug", entry: slugMatches[0] };
    if (slugMatches.length > 1) return { method: "ambiguous-slug", entries: slugMatches };

    const nameMatches =
        packIndex.documentByName.get(
            `${type}\0${String(document.name ?? "").toLowerCase()}`
        ) ?? [];
    if (nameMatches.length === 1) return { method: "name", entry: nameMatches[0] };
    if (nameMatches.length > 1) return { method: "ambiguous-name", entries: nameMatches };
    return { method: "new" };
}

function increment(object, key) {
    object[key] = (object[key] ?? 0) + 1;
}

const exportPaths = process.argv.slice(2).filter((argument) => !argument.startsWith("--"));
const sourceRootArgument = process.argv.find((argument) => argument.startsWith("--source-root="));
const sourceRoot = path.resolve(
    sourceRootArgument?.slice("--source-root=".length) ?? "packs/_source"
);

if (exportPaths.length === 0) {
    console.error(
        "Usage: node scripts/fg/plan-compendium-import.mjs " +
            "[--source-root=packs/_source] <export.json> [...]"
    );
    process.exitCode = 2;
} else {
    const exports = [];
    const requiredPacks = new Set();

    for (const exportPath of exportPaths) {
        const data = JSON.parse(await readFile(exportPath, "utf8"));
        exports.push({ exportPath, data });
        for (const document of data.items ?? []) {
            requiredPacks.add(resolveDocumentPack(data, document));
        }
        const directPack = DIRECT_PACKS.get(getExportPackName(data));
        if (directPack) requiredPacks.add(directPack);
    }

    const packIndexes = new Map();
    for (const pack of [...requiredPacks].sort()) {
        packIndexes.set(pack, await loadPack(sourceRoot, pack));
    }

    const summary = {
        sourceRoot,
        exports: [],
        totalsByPack: {},
        crossPackFolders: [],
        unresolvedFolders: [],
        ambiguousDocuments: [],
        alternateIdentityMatches: [],
    };

    for (const { exportPath, data } of exports) {
        const exportSummary = {
            file: path.basename(exportPath),
            package: data.package ?? null,
            metadataName: getExportPackName(data),
            documents: (data.items ?? []).length,
            folders: (data.folders ?? []).length,
            byPack: {},
        };
        const { folders, targets } = buildFolderTargets(data);

        for (const [folderId, targetPacks] of targets) {
            if (targetPacks.size > 1) {
                summary.crossPackFolders.push({
                    export: exportSummary.file,
                    folderId,
                    name: folders.get(folderId)?.name ?? null,
                    targetPacks: [...targetPacks].sort(),
                });
            } else if (targetPacks.size === 0) {
                summary.unresolvedFolders.push({
                    export: exportSummary.file,
                    folderId,
                    name: folders.get(folderId)?.name ?? null,
                });
            }

            for (const pack of targetPacks) {
                const packSummary = (exportSummary.byPack[pack] ??= {
                    documents: {},
                    folders: {},
                    itemTypes: {},
                });
                const packIndex = packIndexes.get(pack);
                const existing = packIndex.folderById.get(folderId);
                if (!existing) increment(packSummary.folders, "new");
                else if (comparable(existing.data, { material: true }) === comparable(folders.get(folderId), { material: true })) {
                    increment(packSummary.folders, "unchanged");
                } else {
                    increment(packSummary.folders, "modified");
                }
            }
        }

        for (const document of data.items ?? []) {
            const pack = resolveDocumentPack(data, document);
            const packSummary = (exportSummary.byPack[pack] ??= {
                documents: {},
                folders: {},
                itemTypes: {},
            });
            increment(packSummary.itemTypes, document.type ?? "(none)");

            const packIndex = packIndexes.get(pack);
            const match = matchDocument(packIndex, document);
            if (match.method.startsWith("ambiguous-")) {
                increment(packSummary.documents, "ambiguous");
                summary.ambiguousDocuments.push({
                    export: exportSummary.file,
                    pack,
                    id: document._id ?? null,
                    name: document.name ?? null,
                    type: document.type ?? null,
                    method: match.method,
                    matches: match.entries.map((entry) => ({
                        id: entry.data._id,
                        name: entry.data.name,
                        path: entry.relativePath,
                    })),
                });
                continue;
            }
            if (match.method === "new") {
                increment(packSummary.documents, "new");
                continue;
            }
            if (match.method !== "id") {
                increment(packSummary.documents, "alternate-identity");
                summary.alternateIdentityMatches.push({
                    export: exportSummary.file,
                    pack,
                    method: match.method,
                    incoming: {
                        id: document._id ?? null,
                        name: document.name ?? null,
                        slug: document.system?.slug ?? null,
                    },
                    existing: {
                        id: match.entry.data._id ?? null,
                        name: match.entry.data.name ?? null,
                        slug: match.entry.data.system?.slug ?? null,
                        path: match.entry.relativePath,
                    },
                });
                continue;
            }

            const exactSame = comparable(match.entry.data) === comparable(document);
            const materialSame =
                comparable(match.entry.data, { material: true }) ===
                comparable(document, { material: true });
            if (exactSame) increment(packSummary.documents, "unchanged");
            else if (materialSame) increment(packSummary.documents, "metadata-only");
            else increment(packSummary.documents, "modified");
        }

        summary.exports.push(exportSummary);
        for (const [pack, packSummary] of Object.entries(exportSummary.byPack)) {
            const totals = (summary.totalsByPack[pack] ??= {
                documents: {},
                folders: {},
                itemTypes: {},
            });
            for (const [key, count] of Object.entries(packSummary.documents)) {
                totals.documents[key] = (totals.documents[key] ?? 0) + count;
            }
            for (const [key, count] of Object.entries(packSummary.folders)) {
                totals.folders[key] = (totals.folders[key] ?? 0) + count;
            }
            for (const [key, count] of Object.entries(packSummary.itemTypes)) {
                totals.itemTypes[key] = (totals.itemTypes[key] ?? 0) + count;
            }
        }
    }

    console.log(JSON.stringify(summary, null, 2));
}
