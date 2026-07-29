import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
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

const MIXED_WRAPPERS = new Map([
    ["PTR Ability", "abilities"],
    ["PTR Capabilities", "capabilities"],
    ["PTR Edge", "edges"],
    ["PTR Effects", "effects"],
    ["PTR Poke Edges", "poke-edges"],
    ["PTR Species", "species"],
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

function normalizeRelativePath(value) {
    return value.split(path.sep).join("/");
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

function comparable(value) {
    const copy = structuredClone(value);
    delete copy._key;
    delete copy._stats;
    delete copy.flags?.exportSource;
    delete copy.flags?.importSource;
    delete copy.flags?.core?.sourceId;
    if (copy.flags?.core && Object.keys(copy.flags.core).length === 0) {
        delete copy.flags.core;
    }
    return JSON.stringify(canonicalize(copy));
}

function duplicateComparable(value) {
    const copy = structuredClone(value);
    delete copy._id;
    delete copy._key;
    delete copy._stats;
    delete copy.folder;
    delete copy.flags?.exportSource;
    delete copy.flags?.importSource;
    delete copy.flags?.core?.sourceId;
    if (copy.flags?.core && Object.keys(copy.flags.core).length === 0) {
        delete copy.flags.core;
    }
    return JSON.stringify(canonicalize(copy));
}

function addToIndex(index, key, value) {
    if (!key) return;
    const entries = index.get(key) ?? [];
    entries.push(value);
    index.set(key, entries);
}

function identityKey(document) {
    const type = document.type ?? "";
    const slug = document.system?.slug;
    if (slug) return `${type}\0slug\0${slug}`;
    return `${type}\0name\0${String(document.name ?? "").toLowerCase()}`;
}

async function loadPack(sourceRoot, pack) {
    const directory = path.join(sourceRoot, pack);
    const documents = [];
    const folders = [];

    for await (const filePath of walkJson(directory)) {
        const data = JSON.parse(await readFile(filePath, "utf8"));
        const relativePath = path.relative(directory, filePath);
        const entry = { data, filePath, relativePath };
        if (path.basename(filePath) === "_folder.json") {
            entry.folderPath = normalizeRelativePath(path.dirname(relativePath));
            folders.push(entry);
        } else {
            documents.push(entry);
        }
    }

    const documentById = new Map();
    const documentByIdentity = new Map();
    const documentByPath = new Map();
    const folderById = new Map();
    const folderByPath = new Map();

    for (const entry of documents) {
        if (entry.data._id) documentById.set(entry.data._id, entry);
        addToIndex(documentByIdentity, identityKey(entry.data), entry);
        documentByPath.set(path.resolve(entry.filePath).toLowerCase(), entry);
    }
    for (const entry of folders) {
        if (entry.data._id) folderById.set(entry.data._id, entry);
        addToIndex(folderByPath, entry.folderPath.toLowerCase(), entry);
    }

    return {
        pack,
        directory,
        documents,
        folders,
        documentById,
        documentByIdentity,
        documentByPath,
        folderById,
        folderByPath,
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

function getFolderPathResolver(data) {
    const folders = new Map((data.folders ?? []).map((folder) => [folder._id, folder]));
    const cache = new Map();

    function getSegments(folderId, visiting = new Set()) {
        if (!folderId) return [];
        if (cache.has(folderId)) return cache.get(folderId);
        const folder = folders.get(folderId);
        if (!folder) throw new Error(`Missing exported folder ${folderId}`);
        if (visiting.has(folderId)) throw new Error(`Folder cycle at ${folderId}`);
        visiting.add(folderId);
        const segments = [...getSegments(folder.folder, visiting), folder.name];
        visiting.delete(folderId);
        cache.set(folderId, segments);
        return segments;
    }

    return { folders, getSegments };
}

function stripMixedWrapper(data, pack, segments) {
    if (DIRECT_PACKS.has(getExportPackName(data)) || segments.length === 0) return segments;
    return MIXED_WRAPPERS.get(segments[0]) === pack ? segments.slice(1) : segments;
}

function isVariantDocument(document, folderPath) {
    return (
        /(^|\/)[^/]*(udt|playtest)[^/]*(\/|$)/i.test(folderPath) ||
        /\[(?:UDT|[^\]]*Playtest[^\]]*)\]/i.test(String(document.name ?? "")) ||
        /-(?:udt|cr)$/i.test(String(document.system?.slug ?? ""))
    );
}

function cleanImportedDocument(document) {
    const copy = structuredClone(document);
    delete copy._key;
    delete copy.flags?.exportSource;
    delete copy.flags?.importSource;
    delete copy.flags?.core?.sourceId;
    if (copy.flags?.core && Object.keys(copy.flags.core).length === 0) {
        delete copy.flags.core;
    }
    if (copy.ownership) copy.ownership = { default: 0 };
    if (copy._stats?.lastModifiedBy) copy._stats.lastModifiedBy = "ptubuilder000000";
    return copy;
}

function rewriteStrings(value, replacements) {
    if (typeof value === "string") {
        let result = value;
        for (const [from, to] of replacements) {
            if (from !== to && result.includes(from)) result = result.split(from).join(to);
        }
        return result;
    }
    if (Array.isArray(value)) return value.map((entry) => rewriteStrings(entry, replacements));
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [
            key,
            rewriteStrings(entry, replacements),
        ])
    );
}

function increment(object, key, amount = 1) {
    object[key] = (object[key] ?? 0) + amount;
}

function addAction(report, pack, kind, action) {
    const packReport = (report.packs[pack] ??= { documents: {}, folders: {} });
    increment(packReport[kind], action);
}

function normalizeReferenceLabel(value) {
    return String(value ?? "")
        .replace(/<[^>]+>/g, " ")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/gi, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
}

function collectPredicateSlugs(value, results = []) {
    if (typeof value === "string") {
        for (const match of value.matchAll(
            /(?:^|[^a-z0-9-])(?:move|item|ability|effect|species):([a-z0-9-]+)/gi
        )) {
            results.push(match[1]);
        }
        return results;
    }
    if (Array.isArray(value)) {
        for (const entry of value) collectPredicateSlugs(entry, results);
        return results;
    }
    if (!value || typeof value !== "object") return results;
    for (const entry of Object.values(value)) collectPredicateSlugs(entry, results);
    return results;
}

function collectReferenceHints(
    value,
    inheritedHint = null,
    results = [],
    valuePath = "$"
) {
    if (typeof value === "string") {
        const pattern =
            /Compendium\.ptu\.([a-z0-9-]+)\.(?:(?:Item|RollTable|JournalEntry)\.)?([A-Za-z0-9]{16})/g;
        for (const match of value.matchAll(pattern)) {
            const suffix = value.slice(match.index + match[0].length);
            const inlineLabel = suffix.match(/^\]\{([^}]+)\}/)?.[1] ?? null;
            results.push({
                pack: match[1],
                id: match[2],
                hint: inlineLabel || inheritedHint,
                path: valuePath,
                context: value.slice(
                    Math.max(0, match.index - 80),
                    Math.min(value.length, match.index + match[0].length + 120)
                ),
            });
        }
        return results;
    }
    if (Array.isArray(value)) {
        value.forEach((entry, index) =>
            collectReferenceHints(entry, inheritedHint, results, `${valuePath}[${index}]`)
        );
        return results;
    }
    if (!value || typeof value !== "object") return results;

    const localHint =
        value.name ??
        value.label ??
        value.slug ??
        collectPredicateSlugs(value.predicate)[0] ??
        (typeof value.text === "string" && !value.text.includes("@UUID")
            ? value.text
            : inheritedHint);
    for (const [key, entry] of Object.entries(value)) {
        collectReferenceHints(entry, localHint, results, `${valuePath}.${key}`);
    }
    return results;
}

const apply = process.argv.includes("--apply");
const summaryOnly = process.argv.includes("--summary");
const exportPaths = process.argv.slice(2).filter((argument) => !argument.startsWith("--"));
const sourceRootArgument = process.argv.find((argument) => argument.startsWith("--source-root="));
const aliasesArgument = process.argv.find((argument) => argument.startsWith("--aliases="));
const sourceRoot = path.resolve(
    sourceRootArgument?.slice("--source-root=".length) ?? "packs/_source"
);
const aliasesPath = aliasesArgument
    ? path.resolve(aliasesArgument.slice("--aliases=".length))
    : null;
const referenceAliases = aliasesPath
    ? JSON.parse(await readFile(aliasesPath, "utf8")).aliases ?? []
    : [];

if (exportPaths.length === 0) {
    console.error(
        "Usage: node scripts/fg/import-compendium-exports.mjs " +
            "[--apply] [--source-root=packs/_source] <export.json> [...]"
    );
    process.exitCode = 2;
} else {
    const exports = [];
    const requiredPacks = new Set();

    for (const exportPath of exportPaths) {
        const data = JSON.parse(await readFile(exportPath, "utf8"));
        const resolver = getFolderPathResolver(data);
        exports.push({ exportPath, data, ...resolver });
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

    const report = {
        mode: apply ? "apply" : "dry-run",
        sourceRoot,
        aliases: aliasesPath,
        exports: exportPaths.map((exportPath) => path.basename(exportPath)),
        packs: {},
        documentIdRemaps: [],
        folderIdRemaps: [],
        referenceIdRemaps: [],
        deduplicatedDocuments: [],
        filenameDisambiguations: [],
        expectedDuplicateIdentities: [],
        conflicts: [],
        missingReferences: [],
    };

    function printableReport() {
        if (!summaryOnly) return report;
        return {
            mode: report.mode,
            sourceRoot: report.sourceRoot,
            exports: report.exports,
            packs: report.packs,
            documentIdRemaps: {
                count: report.documentIdRemaps.length,
                samples: report.documentIdRemaps.slice(0, 20),
            },
            folderIdRemaps: {
                count: report.folderIdRemaps.length,
                samples: report.folderIdRemaps.slice(0, 20),
            },
            referenceIdRemaps: {
                count: report.referenceIdRemaps.length,
                samples: report.referenceIdRemaps.slice(0, 30),
            },
            deduplicatedDocuments: {
                count: report.deduplicatedDocuments.length,
                samples: report.deduplicatedDocuments.slice(0, 30),
            },
            filenameDisambiguations: {
                count: report.filenameDisambiguations.length,
                samples: report.filenameDisambiguations.slice(0, 30),
            },
            expectedDuplicateIdentities: {
                count: report.expectedDuplicateIdentities.length,
                samples: report.expectedDuplicateIdentities.slice(0, 20),
            },
            conflicts: {
                count: report.conflicts.length,
                samples: report.conflicts.slice(0, 30),
            },
            missingReferences: {
                count: report.missingReferences.length,
                samples: report.missingReferences.slice(0, 30),
            },
        };
    }

    const folderMappings = new Map();
    const plannedFolders = [];

    for (const currentExport of exports) {
        const { data, folders, getSegments, exportPath } = currentExport;
        const directPack = DIRECT_PACKS.get(getExportPackName(data));
        const folderTargets = new Map([...folders.keys()].map((id) => [id, new Set()]));

        if (directPack) {
            for (const targets of folderTargets.values()) targets.add(directPack);
        } else {
            for (const document of data.items ?? []) {
                const pack = resolveDocumentPack(data, document);
                let current = document.folder;
                const seen = new Set();
                while (current && folders.has(current) && !seen.has(current)) {
                    seen.add(current);
                    folderTargets.get(current).add(pack);
                    current = folders.get(current).folder;
                }
            }
        }

        const folderEntries = [...folders.values()].sort(
            (left, right) => getSegments(left._id).length - getSegments(right._id).length
        );

        for (const folder of folderEntries) {
            const targetPacks = folderTargets.get(folder._id);
            if (targetPacks.size !== 1) {
                report.conflicts.push({
                    kind: "folder-target",
                    export: path.basename(exportPath),
                    folderId: folder._id,
                    name: folder.name,
                    targetPacks: [...targetPacks],
                });
                continue;
            }
            const [pack] = targetPacks;
            const segments = stripMixedWrapper(data, pack, getSegments(folder._id));
            const desiredPath = segments.map(slugify).join("/");
            const mappingKey = `${exportPath}\0${pack}\0${folder._id}`;

            if (segments.length === 0) {
                folderMappings.set(mappingKey, null);
                report.folderIdRemaps.push({
                    export: path.basename(exportPath),
                    pack,
                    incomingId: folder._id,
                    targetId: null,
                    reason: "mixed-pack-wrapper",
                });
                continue;
            }

            const packIndex = packIndexes.get(pack);
            const idMatch = packIndex.folderById.get(folder._id);
            const pathMatches = packIndex.folderByPath.get(desiredPath.toLowerCase()) ?? [];
            let targetId;
            let destination;
            let action;

            if (idMatch) {
                targetId = idMatch.data._id;
                destination = idMatch.filePath;
                action = "update";
            } else if (pathMatches.length === 1) {
                targetId = pathMatches[0].data._id;
                destination = pathMatches[0].filePath;
                action = "update-by-path";
                report.folderIdRemaps.push({
                    export: path.basename(exportPath),
                    pack,
                    incomingId: folder._id,
                    targetId,
                    reason: "matching-folder-path",
                    folderPath: desiredPath,
                });
            } else if (pathMatches.length > 1) {
                report.conflicts.push({
                    kind: "ambiguous-folder-path",
                    export: path.basename(exportPath),
                    pack,
                    incomingId: folder._id,
                    folderPath: desiredPath,
                    matches: pathMatches.map((entry) => entry.relativePath),
                });
                continue;
            } else {
                targetId = folder._id;
                destination = path.join(packIndex.directory, ...segments.map(slugify), "_folder.json");
                action = "add";
            }

            folderMappings.set(mappingKey, targetId);
            plannedFolders.push({
                currentExport,
                pack,
                folder,
                targetId,
                destination,
                desiredPath,
                action,
            });
        }
    }

    const plannedDocuments = [];
    const documentIdMap = new Map();
    const incomingReferenceCounts = new Map();
    for (const currentExport of exports) {
        for (const reference of collectReferenceHints(currentExport.data.items ?? [])) {
            const key = `${reference.pack}\0${reference.id}`;
            incomingReferenceCounts.set(
                key,
                (incomingReferenceCounts.get(key) ?? 0) + 1
            );
        }
    }

    for (const currentExport of exports) {
        const { data, getSegments, exportPath } = currentExport;
        for (const document of data.items ?? []) {
            const pack = resolveDocumentPack(data, document);
            const packIndex = packIndexes.get(pack);
            const segments = stripMixedWrapper(data, pack, getSegments(document.folder));
            const desiredFolderPath = segments.map(slugify).join("/");
            const variant = isVariantDocument(document, desiredFolderPath);
            const idMatch = document._id ? packIndex.documentById.get(document._id) : null;
            const identityMatches = packIndex.documentByIdentity.get(identityKey(document)) ?? [];

            let targetId;
            let destination;
            let previousPath = null;
            let action;

            if (idMatch) {
                targetId = idMatch.data._id;
                destination = path.join(
                    packIndex.directory,
                    ...segments.map(slugify),
                    `${document.system?.slug || slugify(document.name)}.json`
                );
                previousPath = idMatch.filePath;
                action = "update-by-id";
            } else if (!variant && identityMatches.length === 1) {
                targetId = identityMatches[0].data._id;
                destination = identityMatches[0].filePath;
                action = "update-by-identity";
                report.documentIdRemaps.push({
                    export: path.basename(exportPath),
                    pack,
                    incomingId: document._id,
                    targetId,
                    name: document.name,
                    slug: document.system?.slug ?? null,
                });
            } else if (!variant && identityMatches.length > 1) {
                report.conflicts.push({
                    kind: "ambiguous-document-identity",
                    export: path.basename(exportPath),
                    pack,
                    incomingId: document._id,
                    name: document.name,
                    slug: document.system?.slug ?? null,
                    matches: identityMatches.map((entry) => ({
                        id: entry.data._id,
                        path: entry.relativePath,
                    })),
                });
                continue;
            } else {
                targetId = document._id;
                destination = path.join(
                    packIndex.directory,
                    ...segments.map(slugify),
                    `${document.system?.slug || slugify(document.name)}.json`
                );
                action = "add";
                if (identityMatches.length > 0) {
                    report.expectedDuplicateIdentities.push({
                        export: path.basename(exportPath),
                        pack,
                        incomingId: document._id,
                        name: document.name,
                        slug: document.system?.slug ?? null,
                        folderPath: desiredFolderPath,
                        existing: identityMatches.map((entry) => ({
                            id: entry.data._id,
                            name: entry.data.name,
                            path: entry.relativePath,
                        })),
                    });
                }
            }

            if (!targetId) {
                report.conflicts.push({
                    kind: "missing-document-id",
                    export: path.basename(exportPath),
                    pack,
                    name: document.name,
                });
                continue;
            }
            if (document._id) documentIdMap.set(document._id, targetId);
            plannedDocuments.push({
                currentExport,
                pack,
                document,
                targetId,
                destination,
                previousPath,
                desiredFolderPath,
                action,
            });
        }
    }

    const duplicateGroups = new Map();
    for (const planned of plannedDocuments) {
        const key = [
            planned.pack,
            planned.desiredFolderPath.toLowerCase(),
            duplicateComparable(planned.document),
        ].join("\0");
        const entries = duplicateGroups.get(key) ?? [];
        entries.push(planned);
        duplicateGroups.set(key, entries);
    }
    const duplicateDocuments = new Set();
    for (const entries of duplicateGroups.values()) {
        if (entries.length <= 1) continue;
        const ranked = entries
            .map((entry, index) => ({
                entry,
                index,
                references:
                    incomingReferenceCounts.get(
                        `${entry.pack}\0${entry.document._id}`
                    ) ?? 0,
            }))
            .sort(
                (left, right) =>
                    right.references - left.references || left.index - right.index
            );
        const keeper = ranked[0].entry;
        for (const duplicate of ranked.slice(1)) {
            duplicateDocuments.add(duplicate.entry);
            documentIdMap.set(duplicate.entry.document._id, keeper.targetId);
            report.deduplicatedDocuments.push({
                export: path.basename(duplicate.entry.currentExport.exportPath),
                pack: duplicate.entry.pack,
                name: duplicate.entry.document.name,
                duplicateId: duplicate.entry.document._id,
                targetId: keeper.targetId,
                retainedReferences: ranked[0].references,
                duplicateReferences: duplicate.references,
                folderPath: duplicate.entry.desiredFolderPath,
            });
        }
    }
    if (duplicateDocuments.size > 0) {
        for (let index = plannedDocuments.length - 1; index >= 0; index -= 1) {
            if (duplicateDocuments.has(plannedDocuments[index])) {
                plannedDocuments.splice(index, 1);
            }
        }
    }

    for (const planned of plannedDocuments) {
        const packIndex = packIndexes.get(planned.pack);
        const occupied = packIndex.documentByPath.get(
            path.resolve(planned.destination).toLowerCase()
        );
        if (!occupied || occupied.data._id === planned.targetId) continue;
        const previousDestination = planned.destination;
        const baseName = slugify(planned.document.name) || "document";
        planned.destination = path.join(
            path.dirname(planned.destination),
            `${baseName}--${planned.targetId}.json`
        );
        report.filenameDisambiguations.push({
            export: path.basename(planned.currentExport.exportPath),
            pack: planned.pack,
            id: planned.targetId,
            name: planned.document.name,
            from: previousDestination,
            to: planned.destination,
            reason: "existing-source-path",
        });
    }

    const documentDestinations = new Map();
    for (const planned of plannedDocuments) {
        const key = planned.destination.toLowerCase();
        const entries = documentDestinations.get(key) ?? [];
        entries.push(planned);
        documentDestinations.set(key, entries);
    }
    for (const [destination, entries] of documentDestinations) {
        if (entries.length <= 1) continue;
        for (const entry of entries) {
            const previousDestination = entry.destination;
            const baseName = slugify(entry.document.name) || "document";
            entry.destination = path.join(
                path.dirname(entry.destination),
                `${baseName}--${entry.targetId}.json`
            );
            report.filenameDisambiguations.push({
                export: path.basename(entry.currentExport.exportPath),
                pack: entry.pack,
                id: entry.targetId,
                name: entry.document.name,
                from: previousDestination,
                to: entry.destination,
            });
        }
    }

    const disambiguatedDestinations = new Map();
    for (const planned of plannedDocuments) {
        const key = planned.destination.toLowerCase();
        const entries = disambiguatedDestinations.get(key) ?? [];
        entries.push(planned);
        disambiguatedDestinations.set(key, entries);
    }
    for (const [destination, entries] of disambiguatedDestinations) {
        if (entries.length <= 1) continue;
        report.conflicts.push({
            kind: "duplicate-document-destination-after-disambiguation",
            destination,
            documents: entries.map((entry) => ({
                export: path.basename(entry.currentExport.exportPath),
                pack: entry.pack,
                id: entry.targetId,
                name: entry.document.name,
            })),
        });
    }

    const idReplacements = [...documentIdMap.entries()].filter(([from, to]) => from !== to);

    for (const planned of plannedFolders) {
        const parentKey = `${planned.currentExport.exportPath}\0${planned.pack}\0${planned.folder.folder}`;
        const parentId = planned.folder.folder
            ? (folderMappings.get(parentKey) ?? null)
            : null;
        const output = cleanImportedDocument({
            ...planned.folder,
            _id: planned.targetId,
            folder: parentId,
        });
        planned.output = rewriteStrings(output, idReplacements);
        const packIndex = packIndexes.get(planned.pack);
        const existing = packIndex.folderById.get(planned.targetId);
        if (existing && comparable(existing.data) === comparable(planned.output)) {
            planned.action = "unchanged";
        }
        addAction(report, planned.pack, "folders", planned.action);
    }

    for (const planned of plannedDocuments) {
        const folderKey = `${planned.currentExport.exportPath}\0${planned.pack}\0${planned.document.folder}`;
        const targetFolderId = planned.document.folder
            ? (folderMappings.get(folderKey) ?? null)
            : null;
        const output = cleanImportedDocument({
            ...planned.document,
            _id: planned.targetId,
            folder: targetFolderId,
        });
        planned.output = rewriteStrings(output, idReplacements);
        const packIndex = packIndexes.get(planned.pack);
        const existing = packIndex.documentById.get(planned.targetId);
        if (existing && comparable(existing.data) === comparable(planned.output)) {
            planned.action = "unchanged";
        } else if (
            existing &&
            planned.previousPath &&
            path.resolve(planned.previousPath) !== path.resolve(planned.destination)
        ) {
            planned.action = "move-and-update";
        }
    }

    const finalIds = new Map();
    const finalDocuments = new Map();
    for (const [pack, packIndex] of packIndexes) {
        finalIds.set(pack, new Set(packIndex.documents.map((entry) => entry.data._id)));
        finalDocuments.set(
            pack,
            new Map(packIndex.documents.map((entry) => [entry.data._id, entry.data]))
        );
    }
    for (const planned of plannedDocuments) {
        finalIds.get(planned.pack).add(planned.targetId);
        finalDocuments.get(planned.pack).set(planned.targetId, planned.output);
    }

    const finalVariantIds = new Map();
    for (const [pack, packIndex] of packIndexes) {
        const ids = new Set();
        for (const entry of packIndex.documents) {
            const folderPath = normalizeRelativePath(path.dirname(entry.relativePath));
            if (isVariantDocument(entry.data, folderPath)) ids.add(entry.data._id);
        }
        finalVariantIds.set(pack, ids);
    }
    for (const planned of plannedDocuments) {
        if (isVariantDocument(planned.output, planned.desiredFolderPath)) {
            finalVariantIds.get(planned.pack).add(planned.targetId);
        }
    }

    const finalNames = new Map();
    const finalSlugs = new Map();
    for (const [pack, documents] of finalDocuments) {
        const nameIndex = new Map();
        const slugIndex = new Map();
        for (const document of documents.values()) {
            const nameKey = normalizeReferenceLabel(document.name);
            if (nameKey) {
                const ids = nameIndex.get(nameKey) ?? new Set();
                ids.add(document._id);
                nameIndex.set(nameKey, ids);
            }
            const slugKey = normalizeReferenceLabel(document.system?.slug);
            if (slugKey) {
                const ids = slugIndex.get(slugKey) ?? new Set();
                ids.add(document._id);
                slugIndex.set(slugKey, ids);
            }
        }
        finalNames.set(pack, nameIndex);
        finalSlugs.set(pack, slugIndex);
    }

    const inferredReferenceIds = new Map();
    for (const alias of referenceAliases) {
        if (!alias.pack || !alias.incomingId || !alias.targetId) {
            report.conflicts.push({
                kind: "invalid-reference-alias",
                alias,
            });
            continue;
        }
        if (!finalIds.get(alias.pack)?.has(alias.targetId)) {
            report.conflicts.push({
                kind: "missing-reference-alias-target",
                alias,
            });
            continue;
        }
        const previous = inferredReferenceIds.get(alias.incomingId);
        if (previous && previous !== alias.targetId) {
            report.conflicts.push({
                kind: "conflicting-reference-alias",
                incomingId: alias.incomingId,
                previousTargetId: previous,
                alias,
            });
            continue;
        }
        inferredReferenceIds.set(alias.incomingId, alias.targetId);
        report.referenceIdRemaps.push({
            incomingId: alias.incomingId,
            targetId: alias.targetId,
            pack: alias.pack,
            strategy: "explicit-alias",
            reason: alias.reason ?? null,
        });
    }

    const referenceHints = [];
    for (const planned of plannedDocuments) {
        for (const hint of collectReferenceHints(planned.output)) {
            referenceHints.push({ ...hint, source: planned });
        }
    }

    const unresolvedReferenceGroups = new Map();
    for (const reference of referenceHints) {
        if (finalIds.get(reference.pack)?.has(reference.id)) continue;
        const key = `${reference.pack}\0${reference.id}`;
        const entries = unresolvedReferenceGroups.get(key) ?? [];
        entries.push(reference);
        unresolvedReferenceGroups.set(key, entries);
    }

    for (const references of unresolvedReferenceGroups.values()) {
        const { pack, id } = references[0];
        if (inferredReferenceIds.has(id)) continue;
        const candidateIds = new Set();
        for (const reference of references) {
            const normalizedHint = normalizeReferenceLabel(reference.hint);
            if (!normalizedHint) continue;
            const nameCandidates =
                finalNames.get(pack)?.get(normalizedHint) ?? new Set();
            const candidates =
                nameCandidates.size > 0
                    ? nameCandidates
                    : (finalSlugs.get(pack)?.get(normalizedHint) ?? new Set());
            for (const candidate of candidates) candidateIds.add(candidate);
        }

        let resolvedCandidateIds = candidateIds;
        const sourcesAreVariants = references.every((reference) =>
            isVariantDocument(reference.source.output, reference.source.desiredFolderPath)
        );
        if (candidateIds.size > 1 && sourcesAreVariants) {
            const variantCandidates = new Set(
                [...candidateIds].filter((id) => finalVariantIds.get(pack)?.has(id))
            );
            if (variantCandidates.size > 0) resolvedCandidateIds = variantCandidates;
        }

        if (resolvedCandidateIds.size > 1) {
            report.conflicts.push({
                kind: "ambiguous-reference-remap",
                incomingId: id,
                pack,
                candidateIds: [...resolvedCandidateIds],
                occurrences: references.slice(0, 20).map((reference) => ({
                    sourcePack: reference.source.pack,
                    sourceId: reference.source.targetId,
                    sourceName: reference.source.output.name,
                    hint: reference.hint,
                    path: reference.path,
                    context: reference.context,
                })),
            });
            continue;
        }
        if (resolvedCandidateIds.size !== 1) continue;

        const [targetId] = resolvedCandidateIds;
        inferredReferenceIds.set(id, targetId);
        report.referenceIdRemaps.push({
            incomingId: id,
            targetId,
            pack,
            strategy: "unique-label",
            hints: [
                ...new Set(references.map((reference) => reference.hint).filter(Boolean)),
            ],
            occurrences: references.length,
        });
    }

    const allIdReplacements = [
        ...idReplacements,
        ...[...inferredReferenceIds.entries()].filter(([from, to]) => from !== to),
    ];
    for (const planned of plannedDocuments) {
        planned.output = rewriteStrings(planned.output, allIdReplacements);
        const packIndex = packIndexes.get(planned.pack);
        const existing = packIndex.documentById.get(planned.targetId);
        if (existing && comparable(existing.data) === comparable(planned.output)) {
            planned.action = "unchanged";
        } else if (
            existing &&
            planned.previousPath &&
            path.resolve(planned.previousPath) !== path.resolve(planned.destination)
        ) {
            planned.action = "move-and-update";
        } else if (planned.action === "unchanged") {
            planned.action = "update-by-id";
        }
        addAction(report, planned.pack, "documents", planned.action);
    }

    const missingReferenceKeys = new Set();
    for (const planned of plannedDocuments) {
        for (const reference of collectReferenceHints(planned.output)) {
            const ids = finalIds.get(reference.pack);
            if (ids && !ids.has(reference.id)) {
                const key = `${planned.pack}\0${planned.targetId}\0${reference.pack}\0${reference.id}`;
                if (missingReferenceKeys.has(key)) continue;
                missingReferenceKeys.add(key);
                report.missingReferences.push({
                    sourcePack: planned.pack,
                    sourceId: planned.targetId,
                    sourceName: planned.output.name,
                    referencedPack: reference.pack,
                    referencedId: reference.id,
                    hint: reference.hint,
                    path: reference.path,
                    context: reference.context,
                });
            }
        }
    }

    if (report.conflicts.length > 0) {
        console.log(JSON.stringify(printableReport(), null, 2));
        process.exitCode = 1;
    } else if (apply) {
        for (const planned of plannedFolders) {
            if (planned.action === "unchanged") continue;
            await mkdir(path.dirname(planned.destination), { recursive: true });
            await writeFile(planned.destination, `${JSON.stringify(planned.output, null, 2)}\n`);
        }
        for (const planned of plannedDocuments) {
            if (planned.action === "unchanged") continue;
            await mkdir(path.dirname(planned.destination), { recursive: true });
            await writeFile(planned.destination, `${JSON.stringify(planned.output, null, 2)}\n`);
            if (
                planned.previousPath &&
                path.resolve(planned.previousPath) !== path.resolve(planned.destination)
            ) {
                await rm(planned.previousPath);
            }
        }
        console.log(JSON.stringify(printableReport(), null, 2));
    } else {
        console.log(JSON.stringify(printableReport(), null, 2));
    }
}
