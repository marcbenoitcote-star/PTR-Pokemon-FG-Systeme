const REQUIRED_MODULES = Object.freeze([
    Object.freeze({
        id: "ptr1e-weather-atmosphere",
        title: "PTR1e Weather & Atmosphere Engine",
        minimum: "0.1.6",
        api: "ptrWeatherAtmosphere",
        methods: Object.freeze(["getSceneState", "setSceneState", "syncManagedEffects"])
    }),
    Object.freeze({
        id: "ptr1e-runic-tab",
        title: "PTR1e Runic Tab",
        minimum: "0.2.0",
        api: "ptrRunic",
        methods: Object.freeze(["getConfig", "setConfig", "createRuneItemData", "isRuneItem", "getRuneMetadata"])
    }),
    Object.freeze({
        id: "ptr1e-ap-charges",
        title: "PTR1e AP Charges",
        minimum: "0.4.4",
        api: "ptrApCharges",
        methods: Object.freeze([
            "getActorApData",
            "adjustActorManualAp",
            "consumeCharge",
            "spendAP",
            "resetActorCharges"
        ])
    }),
    Object.freeze({
        id: "ptr1e-status-afflictions",
        title: "PTR1e Status Afflictions",
        minimum: "0.3.14",
        api: "ptrStatus",
        settings: Object.freeze([
            Object.freeze({
                namespace: "ptr1e-status-afflictions",
                key: "enabled",
                expected: true
            })
        ]),
        methods: Object.freeze([
            "apply",
            "remove",
            "markHeavyShift",
            "setTemporaryInjuries",
            "getTemporaryInjuries",
            "setNonlethalHits",
            "getNonlethalHits",
            "setStageCounter",
            "getStageCounter",
            "createConditionData",
            "createEffectData"
        ])
    })
]);

export function initializeRequiredModuleValidation({
    maxAttempts = 20,
    retryDelay = 250
} = {}) {
    const validate = attemptsRemaining => {
        const failures = evaluateRequiredModules();
        if (
            attemptsRemaining > 1
            && failures.some(failure => failure.retryable)
        ) {
            globalThis.setTimeout(
                () => validate(attemptsRemaining - 1),
                retryDelay
            );
            return;
        }

        game.ptu.integrations = {
            ...game.ptu.integrations,
            ...buildIntegrationStatus(failures)
        };
        if (!game.user.isGM || failures.length === 0) return;

        const modules = failures
            .map(failure => `${failure.title} (${failure.id} >= ${failure.minimum}: ${failure.reason})`)
            .join(", ");

        console.error(`PTU | Required Pokemon FG modules are unavailable: ${modules}`);
        ui.notifications.error(game.i18n.format("PTU.FGModules.RequiredMissing", {
            modules
        }), { permanent: true });
    };

    globalThis.setTimeout(
        () => validate(Math.max(1, Number(maxAttempts) || 1)),
        0
    );
}

export function evaluateRequiredModules({
    modules = game.modules,
    apiHost = game,
    settings = game.settings,
    isNewerVersion = foundry.utils.isNewerVersion
} = {}) {
    return REQUIRED_MODULES.flatMap(requirement => {
        const module = modules?.get?.(requirement.id);
        if (!module) {
            return [{ ...requirement, reason: "not installed" }];
        }
        if (!module.active) {
            return [{ ...requirement, reason: "inactive" }];
        }

        const installedVersion = module.version ?? module.metadata?.version;
        if (
            !installedVersion
            || isNewerVersion(requirement.minimum, installedVersion)
        ) {
            return [{
                ...requirement,
                reason: `version ${installedVersion ?? "unknown"}`
            }];
        }

        const api = apiHost?.[requirement.api];
        const missingMethods = requirement.methods.filter(method => (
            typeof api?.[method] !== "function"
        ));
        if (missingMethods.length > 0) {
            return [{
                ...requirement,
                reason: `incompatible API (${missingMethods.join(", ")})`,
                retryable: true
            }];
        }

        const invalidSettings = (requirement.settings ?? []).filter(setting => {
            try {
                return settings?.get?.(setting.namespace, setting.key) !== setting.expected;
            }
            catch {
                return true;
            }
        });
        if (invalidSettings.length > 0) {
            return [{
                ...requirement,
                reason: `required setting disabled (${invalidSettings
                    .map(setting => `${setting.namespace}.${setting.key}`)
                    .join(", ")})`
            }];
        }

        return [];
    });
}

function buildIntegrationStatus(failures) {
    const failuresById = new Map(failures.map(failure => [failure.id, failure]));

    return Object.fromEntries(REQUIRED_MODULES.map(requirement => [
        requirement.id,
        Object.freeze({
            active: !failuresById.has(requirement.id),
            minimum: requirement.minimum,
            api: requirement.api,
            reason: failuresById.get(requirement.id)?.reason ?? null
        })
    ]));
}

export { REQUIRED_MODULES };
