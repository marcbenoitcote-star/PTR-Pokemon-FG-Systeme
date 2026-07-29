import { readFile, readdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";

const sourceRootArgument = process.argv.find((argument) =>
    argument.startsWith("--source-root=")
);
const allowMissingArgument = process.argv.find((argument) =>
    argument.startsWith("--allow-missing=")
);
const changedSinceArgument = process.argv.find((argument) =>
    argument.startsWith("--changed-since=")
);
const sourceRoot = path.resolve(
    sourceRootArgument?.slice("--source-root=".length) ?? "packs/_source"
);
const allowMissingPath = allowMissingArgument
    ? path.resolve(allowMissingArgument.slice("--allow-missing=".length))
    : null;
const allowedMissingData = allowMissingPath
    ? JSON.parse(await readFile(allowMissingPath, "utf8"))
    : { references: [] };
const allowedMissing = new Map(
    (allowedMissingData.references ?? []).map((reference) => [
        `${reference.pack}\0${reference.id}`,
        reference,
    ])
);
const changedSince = changedSinceArgument?.slice("--changed-since=".length) ?? null;
let scopedFiles = null;
if (changedSince) {
    const safeDirectory = process.cwd().split(path.sep).join("/");
    const gitArguments = ["-c", `safe.directory=${safeDirectory}`];
    const changed = execFileSync(
        "git",
        [
            ...gitArguments,
            "diff",
            "--name-only",
            "--diff-filter=ACMR",
            changedSince,
            "--",
            "packs/_source",
        ],
        { encoding: "utf8" }
    );
    const untracked = execFileSync(
        "git",
        [
            ...gitArguments,
            "ls-files",
            "--others",
            "--exclude-standard",
            "--",
            "packs/_source",
        ],
        { encoding: "utf8" }
    );
    scopedFiles = new Set(
        `${changed}\n${untracked}`
            .split(/\r?\n/)
            .map((file) => file.trim())
            .filter(Boolean)
            .map((file) => path.resolve(file).toLowerCase())
    );
}

async function* walkJson(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const entryPath = path.join(directory, entry.name);
        if (entry.isDirectory()) yield* walkJson(entryPath);
        else if (entry.isFile() && path.extname(entry.name) === ".json") {
            yield entryPath;
        }
    }
}

const errors = [];
const packs = new Map();
const globalIds = new Map();
let fileCount = 0;
let documentCount = 0;
let folderCount = 0;

for (const packEntry of await readdir(sourceRoot, { withFileTypes: true })) {
    if (!packEntry.isDirectory()) continue;
    const pack = packEntry.name;
    const packDirectory = path.join(sourceRoot, pack);
    const documents = new Map();
    const folders = new Map();
    const entries = [];

    for await (const filePath of walkJson(packDirectory)) {
        fileCount += 1;
        let data;
        try {
            data = JSON.parse(await readFile(filePath, "utf8"));
        } catch (error) {
            errors.push({
                kind: "invalid-json",
                file: path.relative(process.cwd(), filePath),
                message: error.message,
            });
            continue;
        }

        const relativePath = path.relative(sourceRoot, filePath);
        if (!data._id) {
            errors.push({ kind: "missing-id", file: relativePath });
            continue;
        }
        if (globalIds.has(data._id)) {
            errors.push({
                kind: "duplicate-global-id",
                id: data._id,
                file: relativePath,
                firstFile: globalIds.get(data._id),
            });
        } else {
            globalIds.set(data._id, relativePath);
        }

        const entry = { data, filePath, relativePath };
        entries.push(entry);
        if (path.basename(filePath) === "_folder.json") {
            folderCount += 1;
            folders.set(data._id, entry);
        } else {
            documentCount += 1;
            documents.set(data._id, entry);
        }
    }

    packs.set(pack, { documents, folders, entries });
}

for (const [pack, packData] of packs) {
    for (const entry of packData.entries) {
        if (scopedFiles && !scopedFiles.has(path.resolve(entry.filePath).toLowerCase())) {
            continue;
        }
        const folderId = entry.data.folder;
        if (folderId && !packData.folders.has(folderId)) {
            errors.push({
                kind: "missing-folder",
                pack,
                file: entry.relativePath,
                folderId,
            });
        }
    }
}

const referencePattern =
    /Compendium\.ptu\.([a-z0-9-]+)\.(?:(?:Item|Actor|RollTable|JournalEntry|Macro|Adventure)\.)?([A-Za-z0-9]{16})/g;
const missingReferences = new Map();
for (const [sourcePack, packData] of packs) {
    for (const entry of packData.entries) {
        if (scopedFiles && !scopedFiles.has(path.resolve(entry.filePath).toLowerCase())) {
            continue;
        }
        const serialized = JSON.stringify(entry.data);
        for (const match of serialized.matchAll(referencePattern)) {
            const [, referencedPack, referencedId] = match;
            const targetPack = packs.get(referencedPack);
            if (!targetPack || targetPack.documents.has(referencedId)) continue;
            const key = `${referencedPack}\0${referencedId}`;
            const missing = missingReferences.get(key) ?? {
                pack: referencedPack,
                id: referencedId,
                allowed: allowedMissing.has(key),
                sources: [],
            };
            missing.sources.push({
                pack: sourcePack,
                id: entry.data._id,
                name: entry.data.name ?? null,
                file: entry.relativePath,
            });
            missingReferences.set(key, missing);
        }
    }
}

const unexpectedMissing = [...missingReferences.values()].filter(
    (reference) => !reference.allowed
);
for (const reference of unexpectedMissing) {
    errors.push({
        kind: "unexpected-missing-reference",
        ...reference,
    });
}

const unusedAllowances = [...allowedMissing.entries()]
    .filter(([key]) => !missingReferences.has(key))
    .map(([, reference]) => reference);

const report = {
    sourceRoot,
    allowMissing: allowMissingPath,
    changedSince,
    scopedFiles: scopedFiles?.size ?? null,
    counts: {
        packs: packs.size,
        files: fileCount,
        documents: documentCount,
        folders: folderCount,
        globalIds: globalIds.size,
    },
    errors,
    missingReferences: [...missingReferences.values()].map((reference) => ({
        ...reference,
        occurrences: reference.sources.length,
        sources: reference.sources.slice(0, 20),
    })),
    unusedAllowances,
};

console.log(JSON.stringify(report, null, 2));
if (errors.length > 0) process.exitCode = 1;
