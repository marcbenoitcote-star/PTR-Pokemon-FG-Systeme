export const GetSceneControlButtons = {
    listen: () => {
        Hooks.on('getSceneControlButtons', function (hudButtons) {
            const hud = hudButtons.tokens;
            if (hud) {
              hud.tools["dexButton"] = {
                name: "dexButton",
                title: "PTU.DexButtonName",
                toolclip: { "heading": "PTU.DexButtonHintHeading", "items": [ { "content": "PTU.DexButtonHintContent" } ]},
                icon: "fas fa-tablet-alt",
                button: true,
                onClick: game.ptu.macros.pokedex
              }
            }
          });
    },
};
