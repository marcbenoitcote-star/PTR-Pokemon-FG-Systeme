const WEATHER_MODULE_ID = "ptr1e-weather-atmosphere";
const LEGACY_SETTING = "weatherEffects";
const LEGACY_BACKUP_SETTING = "legacyWeatherEffectsBackup";

export function registerWeatherReplacementSettings() {
    game.settings.register("ptu", LEGACY_SETTING, {
        name: "Legacy Weather & Global Effects",
        scope: "world",
        config: false,
        default: [],
        type: Object
    });

    game.settings.register("ptu", LEGACY_BACKUP_SETTING, {
        name: "Legacy Weather & Global Effects Backup",
        scope: "world",
        config: false,
        default: { archives: [] },
        type: Object
    });
}

export async function initializeWeatherReplacement() {
    validateWeatherModule();

    if (!isMigrationCoordinator()) return;

    try {
        await archiveLegacyWeatherEffects();
    }
    catch (error) {
        console.error("PTU | Failed to archive legacy Weather & Global Effects.", error);
        ui.notifications.error(game.i18n.localize("PTU.FGWeather.LegacyArchiveFailed"), { permanent: true });
    }
}

function validateWeatherModule() {
    if (!game.user.isGM) return;

    const module = game.modules.get(WEATHER_MODULE_ID);
    const api = game.ptrWeatherAtmosphere;
    const hasExpectedApi = (
        typeof api?.getSceneState === "function"
        && typeof api?.setSceneState === "function"
        && typeof api?.syncManagedEffects === "function"
    );

    if (module?.active && hasExpectedApi) return;

    console.error(
        `PTU | Required module "${WEATHER_MODULE_ID}" is missing, inactive, or does not expose the expected API.`
    );
    ui.notifications.error(game.i18n.localize("PTU.FGWeather.ModuleMissing"), { permanent: true });
}

function isMigrationCoordinator() {
    if (!game.user.isGM) return false;

    const activeGMs = game.users
        .filter(user => user.active && user.isGM)
        .sort((a, b) => a.id.localeCompare(b.id));

    return activeGMs.length === 0 || activeGMs[0].id === game.user.id;
}

async function archiveLegacyWeatherEffects() {
    const legacyEffects = game.settings.get("ptu", LEGACY_SETTING);
    if (!Array.isArray(legacyEffects) || legacyEffects.length === 0) return;

    const currentBackup = game.settings.get("ptu", LEGACY_BACKUP_SETTING);
    const archives = Array.isArray(currentBackup?.archives)
        ? foundry.utils.deepClone(currentBackup.archives)
        : [];

    archives.push({
        archivedAt: new Date().toISOString(),
        systemVersion: game.system.version,
        effects: foundry.utils.deepClone(legacyEffects)
    });

    await game.settings.set("ptu", LEGACY_BACKUP_SETTING, { archives });
    await game.settings.set("ptu", LEGACY_SETTING, []);

    console.warn(
        `PTU | Archived ${legacyEffects.length} legacy Weather & Global Effects. `
        + `Recreate the desired state with ${WEATHER_MODULE_ID}.`
    );
    ui.notifications.warn(game.i18n.format("PTU.FGWeather.LegacyArchived", {
        count: legacyEffects.length
    }), { permanent: true });
}

export const WEATHER_REPLACEMENT = Object.freeze({
    moduleId: WEATHER_MODULE_ID,
    legacySetting: LEGACY_SETTING,
    legacyBackupSetting: LEGACY_BACKUP_SETTING
});
