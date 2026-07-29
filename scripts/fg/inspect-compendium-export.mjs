import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const argumentsWithoutOptions = process.argv
    .slice(2)
    .filter((argument) => !argument.startsWith("--"));
const idsArgument = process.argv.find((argument) => argument.startsWith("--ids="));
const ids = new Set(
    (idsArgument?.slice("--ids=".length) ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
);

if (ids.size === 0 || argumentsWithoutOptions.length === 0) {
    console.error(
        "Usage: node scripts/fg/inspect-compendium-export.mjs " +
            "--ids=<id1,id2,...> <export.json> [...]"
    );
    process.exitCode = 2;
} else {
    const results = [];

    function canonicalize(value) {
        if (Array.isArray(value)) return value.map(canonicalize);
        if (!value || typeof value !== "object") return value;
        return Object.fromEntries(
            Object.keys(value)
                .sort()
                .map((key) => [key, canonicalize(value[key])])
        );
    }

    function contentFingerprint(document) {
        const copy = structuredClone(document);
        delete copy._id;
        delete copy._key;
        delete copy._stats;
        delete copy.folder;
        delete copy.flags?.exportSource;
        delete copy.flags?.importSource;
        return createHash("sha256")
            .update(JSON.stringify(canonicalize(copy)))
            .digest("hex");
    }

    for (const exportPath of argumentsWithoutOptions) {
        const data = JSON.parse(await readFile(exportPath, "utf8"));
        const folders = new Map(
            (data.folders ?? []).map((folder) => [folder._id, folder])
        );

        function getFolderPath(folderId) {
            const names = [];
            const seen = new Set();
            while (folderId && folders.has(folderId) && !seen.has(folderId)) {
                seen.add(folderId);
                const folder = folders.get(folderId);
                names.unshift(folder.name);
                folderId = folder.folder;
            }
            return names.join("/");
        }

        for (const document of data.items ?? []) {
            if (!ids.has(document._id)) continue;
            results.push({
                export: path.basename(exportPath),
                id: document._id,
                name: document.name,
                type: document.type ?? data.metadata?.type ?? null,
                slug: document.system?.slug ?? null,
                folder: getFolderPath(document.folder),
                contentSet: document.system?.contentSet ?? null,
                source: document.system?.source?.value ?? null,
                createdTime: document._stats?.createdTime ?? null,
                modifiedTime: document._stats?.modifiedTime ?? null,
                fingerprint: contentFingerprint(document),
            });
        }
    }

    console.log(JSON.stringify(results, null, 2));
}
