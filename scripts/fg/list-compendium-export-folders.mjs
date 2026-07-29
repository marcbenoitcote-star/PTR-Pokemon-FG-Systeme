import { readFile } from "node:fs/promises";
import path from "node:path";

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

for (const exportPath of process.argv.slice(2)) {
    const data = JSON.parse(await readFile(exportPath, "utf8"));
    const folders = new Map((data.folders ?? []).map((folder) => [folder._id, folder]));
    const folderPaths = new Map();

    function resolveFolderPath(folderId, visiting = new Set()) {
        if (!folderId) return "";
        if (folderPaths.has(folderId)) return folderPaths.get(folderId);
        const folder = folders.get(folderId);
        if (!folder) return `(missing:${folderId})`;
        if (visiting.has(folderId)) return `(cycle:${folderId})`;
        visiting.add(folderId);
        const parentPath = resolveFolderPath(folder.folder, visiting);
        visiting.delete(folderId);
        const result = parentPath ? `${parentPath} / ${folder.name}` : folder.name;
        folderPaths.set(folderId, result);
        return result;
    }

    const directDocuments = new Map();
    for (const item of data.items ?? []) {
        const entries = directDocuments.get(item.folder ?? null) ?? [];
        entries.push(item);
        directDocuments.set(item.folder ?? null, entries);
    }

    const rows = [...folders.values()]
        .map((folder) => {
            const direct = directDocuments.get(folder._id) ?? [];
            const folderPath = resolveFolderPath(folder._id);
            const descendant = (data.items ?? []).filter((item) => {
                let current = item.folder;
                const seen = new Set();
                while (current && folders.has(current) && !seen.has(current)) {
                    if (current === folder._id) return true;
                    seen.add(current);
                    current = folders.get(current).folder;
                }
                return false;
            });
            return {
                id: folder._id,
                path: folderPath,
                directDocuments: direct.length,
                descendantDocuments: descendant.length,
                directTypes: countBy(direct.map((item) => item.type)),
                descendantTypes: countBy(descendant.map((item) => item.type)),
            };
        })
        .sort((left, right) => left.path.localeCompare(right.path));

    console.log(
        JSON.stringify(
            {
                file: path.basename(exportPath),
                folders: rows,
                documentsWithoutFolder: (directDocuments.get(null) ?? []).map((item) => ({
                    id: item._id,
                    name: item.name,
                    type: item.type ?? null,
                    slug: item.system?.slug ?? null,
                })),
            },
            null,
            2
        )
    );
}
