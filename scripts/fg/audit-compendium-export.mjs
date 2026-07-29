import { readFile } from "node:fs/promises";
import { basename } from "node:path";

function countBy(values) {
    const counts = {};
    for (const value of values) {
        const key = String(value ?? "(none)");
        counts[key] = (counts[key] ?? 0) + 1;
    }
    return Object.fromEntries(
        Object.entries(counts).sort(([left], [right]) => left.localeCompare(right))
    );
}

function getDocuments(data) {
    if (Array.isArray(data)) return data;
    for (const key of ["contents", "documents", "items"]) {
        if (Array.isArray(data?.[key])) return data[key];
    }
    return [];
}

function getDocumentKind(document) {
    if (document?.documentName) return document.documentName;
    if (typeof document?._key === "string") return document._key.split("!")[0];
    return "(unknown)";
}

function summarize(path, data) {
    const documents = getDocuments(data);
    const ids = new Set();
    const duplicateIds = [];

    for (const document of documents) {
        if (!document?._id) continue;
        if (ids.has(document._id)) duplicateIds.push(document._id);
        ids.add(document._id);
    }

    const arrays = Array.isArray(data)
        ? {}
        : Object.fromEntries(
              Object.entries(data)
                  .filter(([, value]) => Array.isArray(value))
                  .map(([key, value]) => [key, value.length])
          );

    return {
        file: basename(path),
        path,
        topLevel: Array.isArray(data) ? "array" : "object",
        keys: Array.isArray(data) ? [] : Object.keys(data),
        package: Array.isArray(data) ? null : (data.package ?? null),
        metadata: Array.isArray(data) ? null : (data.metadata ?? null),
        source: Array.isArray(data) ? null : (data.source ?? null),
        pack: Array.isArray(data)
            ? null
            : {
                  label: data.label ?? null,
                  name: data.name ?? null,
                  type: data.type ?? null,
                  system: data.system ?? null,
                  path: data.path ?? null,
              },
        arrays,
        documents: documents.length,
        documentKinds: countBy(documents.map(getDocumentKind)),
        itemTypes: countBy(documents.map((document) => document?.type)),
        foldersReferenced: new Set(
            documents.map((document) => document?.folder).filter(Boolean)
        ).size,
        folderSamples: Array.isArray(data?.folders)
            ? data.folders.slice(0, 8).map((folder) => ({
                  id: folder._id ?? null,
                  name: folder.name ?? null,
                  parent: folder.folder ?? null,
                  type: folder.type ?? null,
              }))
            : [],
        documentSamples: documents.slice(0, 8).map((document) => ({
            id: document?._id ?? null,
            name: document?.name ?? null,
            type: document?.type ?? null,
            folder: document?.folder ?? null,
            slug: document?.system?.slug ?? null,
        })),
        duplicateIds,
    };
}

if (process.argv.length < 3) {
    console.error("Usage: node scripts/fg/audit-compendium-export.mjs <export.json> [...]");
    process.exitCode = 2;
} else {
    const summaries = [];
    for (const path of process.argv.slice(2)) {
        const data = JSON.parse(await readFile(path, "utf8"));
        summaries.push(summarize(path, data));
    }
    console.log(JSON.stringify(summaries, null, 2));
}
