import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const [baselineArgument, currentArgument = "packs/_source"] = process.argv.slice(2);
if (!baselineArgument) {
    console.error(
        "Usage: node scripts/fg/compare-compendium-source-ids.mjs " +
            "<baseline-source-root> [current-source-root]"
    );
    process.exitCode = 2;
} else {
    async function* walkJson(directory) {
        for (const entry of await readdir(directory, { withFileTypes: true })) {
            const entryPath = path.join(directory, entry.name);
            if (entry.isDirectory()) yield* walkJson(entryPath);
            else if (entry.isFile() && path.extname(entry.name) === ".json") {
                yield entryPath;
            }
        }
    }

    async function load(rootArgument) {
        const root = path.resolve(rootArgument);
        const entries = new Map();
        let documents = 0;
        let folders = 0;
        for await (const filePath of walkJson(root)) {
            const data = JSON.parse(await readFile(filePath, "utf8"));
            if (!data._id) continue;
            const folder = path.basename(filePath) === "_folder.json";
            if (folder) folders += 1;
            else documents += 1;
            entries.set(data._id, {
                id: data._id,
                name: data.name ?? null,
                folder,
                path: path.relative(root, filePath).split(path.sep).join("/"),
            });
        }
        return { root, entries, documents, folders };
    }

    const baseline = await load(baselineArgument);
    const current = await load(currentArgument);
    const added = [...current.entries.values()].filter(
        (entry) => !baseline.entries.has(entry.id)
    );
    const removed = [...baseline.entries.values()].filter(
        (entry) => !current.entries.has(entry.id)
    );
    const moved = [...current.entries.values()]
        .filter((entry) => {
            const previous = baseline.entries.get(entry.id);
            return previous && previous.path !== entry.path;
        })
        .map((entry) => ({
            id: entry.id,
            name: entry.name,
            from: baseline.entries.get(entry.id).path,
            to: entry.path,
        }));

    console.log(
        JSON.stringify(
            {
                baseline: {
                    root: baseline.root,
                    documents: baseline.documents,
                    folders: baseline.folders,
                    ids: baseline.entries.size,
                },
                current: {
                    root: current.root,
                    documents: current.documents,
                    folders: current.folders,
                    ids: current.entries.size,
                },
                added: {
                    count: added.length,
                    documents: added.filter((entry) => !entry.folder).length,
                    folders: added.filter((entry) => entry.folder).length,
                    samples: added.slice(0, 30),
                },
                removed: {
                    count: removed.length,
                    samples: removed.slice(0, 30),
                },
                moved: {
                    count: moved.length,
                    samples: moved.slice(0, 50),
                },
            },
            null,
            2
        )
    );
}
