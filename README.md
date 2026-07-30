[![foundry-shield]][foundry-url]
![Discord](https://img.shields.io/discord/748601513835888682?logo=discord&label=Discord&link=https%3A%2F%2Fdiscord.gg%2Fptufvtt)
[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url]
[![All Release Downloads](https://img.shields.io/github/downloads/marcbenoitcote-star/PTR-Pokemon-FG-Systeme/total.svg)]()

# PTR - Pokemon FG Systeme

Projet Pokemon FG maintenu indépendamment pour Foundry VTT. La première base est la
release amont `4.4.3.37` de
[`righthandofvecna/fvtt-ptr`](https://github.com/righthandofvecna/fvtt-ptr).
L'identifiant Foundry reste `ptu` afin de conserver la compatibilité avec les mondes
PTR existants.

## Politique de maintenance

- Les correctifs Pokemon FG sont conservés dans des commits séparés et vérifiables.
- Les nouvelles releases amont sont comparées avant toute intégration.
- Un changement amont peut être repris, adapté, reporté ou refusé.
- Aucune mise à jour amont n'est fusionnée automatiquement dans la branche stable.

## Installation Pokemon FG

Le manifeste stable à utiliser dans Foundry VTT est :

```text
https://github.com/marcbenoitcote-star/PTR-Pokemon-FG-Systeme/releases/latest/download/system.json
```

Ce lien reste identique pour les futures releases Pokemon FG. Foundry consulte
le champ `manifest` pour détecter les mises à jour et télécharge ensuite
l'archive `system.zip` de la version publiée.

### Remplacer righthandofvecna/fvtt-ptr

Pokemon FG conserve l'identifiant système `ptu` afin que les mondes existants
restent associés au bon système. Il remplace donc l'installation PTR existante;
les deux versions ne doivent pas être installées en parallèle sous le même
identifiant.

1. Fermer le monde et effectuer une sauvegarde Foundry complète, au minimum du
   dossier `Data/worlds`.
2. Dans l'écran **Setup**, ouvrir **Game Systems**.
3. Désinstaller uniquement l'ancien système PTR provenant de
   `righthandofvecna/fvtt-ptr`. Ne pas supprimer le monde.
4. Cliquer sur **Install System** et coller le manifeste Pokemon FG ci-dessus
   dans **Manifest URL**.
5. Installer puis relancer Foundry si l'interface le demande.
6. Installer ou activer les quatre modules Pokemon FG requis signalés par le
   système.
7. Avant d'ouvrir la partie principale, lancer une copie du monde et vérifier
   que le système affiché est `PTR - Pokemon FG Systeme` en version
   `4.4.3.37-fg.7`.

La release courante et ses fichiers peuvent aussi être consultés sur la page
[`4.4.3.37-fg.7`](https://github.com/marcbenoitcote-star/PTR-Pokemon-FG-Systeme/releases/tag/4.4.3.37-fg.7).

## Modules Pokemon FG requis

Le système installe et contrôle quatre dépendances maintenues séparément :

- `ptr1e-weather-atmosphere` 0.1.6 ou supérieur;
- `ptr1e-runic-tab` 0.2.0 ou supérieur;
- `ptr1e-ap-charges` 0.4.4 ou supérieur;
- `ptr1e-status-afflictions` 0.3.14 ou supérieur.

Leur responsabilité, leur politique de mise à jour et la liste des essais
Foundry sont documentées dans
[`docs/FG-REQUIRED-MODULES.md`](docs/FG-REQUIRED-MODULES.md).

## Notes de patch Pokemon FG

Cette section conserve une trace lisible des ajouts, modifications et retraits
propres à Pokemon FG. Le journal détaillé et chronologique reste disponible
dans [`CHANGELOG-FG.md`](CHANGELOG-FG.md).

### 4.4.3.37-fg.7 — Réduction des compendiums Feats et Poke Edges

### Nettoyage finalisé — réduction du compendium PTR Poke Edges

#### Ajouté

- Archive Foundry réimportable contenant les Poke Edges retirés.
- Outils `fg:prepare-poke-edge-archive`, `fg:prune-poke-edges` et
  `fg:clean-archived-poke-edge-references` pour reproduire et contrôler le
  nettoyage.
- Rapport détaillé dans
  [`docs/FG-POKE-EDGES-COMPENDIUM-REDUCTION-2026-07-30.md`](docs/FG-POKE-EDGES-COMPENDIUM-REDUCTION-2026-07-30.md).

#### Modifié

- Le compendium `PTR Poke Edges` contient maintenant 44 Poke Edges au lieu de
  76.
- Seuls les dossiers `Playtests`, `UDT` et tous leurs descendants sont
  conservés.
- 21 liens vers les anciens Poke Edges affichent maintenant leur nom plutôt
  qu'un UUID devenu invalide.

#### Retiré

- 32 Poke Edges situés à la racine du compendium ont été archivés puis retirés
  du pack système.

### Nettoyage finalisé — réduction du compendium Feats

#### Ajouté

- Outil `npm run fg:prepare-feat-archive` produisant une archive Foundry
  réimportable dans `Remove item` et un rapport d'audit local sur le Crucial X9.
- Outil `npm run fg:prune-feats` appliquant le périmètre validé après création
  et validation de l'archive.
- Outil `npm run fg:clean-archived-feat-references` remplaçant les anciens liens
  vers les Feats archivés par leurs noms lisibles.
- Outil `npm run fg:list-removed-feats` régénérant la liste de contrôle complète
  des 1 250 Feats présents dans l'archive.
- Rapport détaillé dans
  [`docs/FG-FEATS-COMPENDIUM-REDUCTION-2026-07-30.md`](docs/FG-FEATS-COMPENDIUM-REDUCTION-2026-07-30.md).

#### Modifié

- Le compendium `PTR Feats` contient maintenant 1 169 Feats au lieu de 2 419.
- Les six arbres `[UDT]`, `1. General Feature`, Glitch Bender, Heartless,
  Mentor, Messiah, Redeemer, Signer, Touched, Tyrant et Usurper sont conservés
  avec leur contenu.
- `Shield Proficiency` est déplacé dans `1. General Feature` afin de préserver
  l'automatisation de `Stalwart Bastion [UDT]`.
- 85 liens dans les Journals, Effects et References affichent maintenant le nom
  de l'ancien Feat plutôt qu'un UUID devenu invalide.

#### Retiré

- 1 250 Feats hors périmètre et 78 dossiers devenus inutiles sont retirés du
  pack système.
- Les Feats retirés restent récupérables dans l'archive locale Foundry; cette
  archive ne doit pas rester importée dans un monde si l'objectif est de
  réduire son chargement.

### 4.4.3.37-fg.6 — Compendium Browser et démarrage des modules

#### Ajouté

- Écran de chargement pendant l'initialisation des onglets de compendium
  volumineux.
- Validation automatique de la structure de la release afin d'empêcher le
  retour des images dupliquées et des fichiers de développement dans le ZIP.
- Progression visible pendant la migration des tokens de scène et bilan
  chronométré de chaque phase dans la console.
- Compteur visible du nombre de résultats affichés et du total disponible, avec
  une indication de défilement pour charger les résultats suivants.
- Message explicite lorsqu'aucune entrée ne correspond aux filtres ou lorsque
  les packs de la catégorie sont désactivés.
- Test de régression dédié au tri des classes et aux métadonnées UDT.
- Rapport de l'audit Foundry réel dans
  [`docs/FG-LIVE-AUDIT-2026-07-29.md`](docs/FG-LIVE-AUDIT-2026-07-29.md).
- Rapport de mesure avant/après dans
  [`docs/FG-SYSTEM-OPTIMIZATION-2026-07-29.md`](docs/FG-SYSTEM-OPTIMIZATION-2026-07-29.md).

#### Modifié

- L'archive système locale de validation passe de 160,38 Mio à 87,92 Mio :
  72,46 Mio et 45,2 % économisés sans retirer de contenu.
- Les workflows stable et prérelease ne dupliquent plus l'ensemble des images;
  seuls les anciens `item_icons` restent copiés pour la compatibilité.
- Le Compendium Browser met en cache ses résultats filtrés et triés pendant le
  défilement, rend les fiches visibles en parallèle et réutilise les sources de
  packs déjà calculées.
- Le moteur de migration ignore les gestionnaires vides et ne parcourt les
  Journals, Macros, RollTables, Users et Tokens que lorsqu'une migration
  correspondante existe.
- Le filtre **Class** de l'onglet Features est ouvert par défaut afin de rendre
  les classes `[UDT]` immédiatement visibles.
- Le tri par classe groupe désormais chaque classe avec ses Features et place
  le document de classe avant ses Features.
- `Passing Waltz [UDT]` et `Graceful Stance` sont reliés respectivement à
  `Dancer [UDT]` et `Tactician [UDT]`.
- La validation des modules requis attend jusqu'à cinq secondes les API
  initialisées tardivement avant d'afficher une erreur permanente.
- Le système passe à la version `4.4.3.37-fg.6`.

#### Retiré

- Aucun contenu ni module n'est retiré. Seules les copies redondantes et les
  sources de développement inutiles à l'exécution sont retirées du ZIP.

### 4.4.3.37-fg.5 — Status Afflictions

#### Ajouté

- `ptr1e-status-afflictions` 0.3.14 comme quatrième module obligatoire.
- Prise en charge des 19 afflictions du module et de leurs variantes de Boss.
- Temporary Injuries, Nonlethal Hit, Double/Five/Ten Strike et le Rule Element
  `StageCounter`.
- Contrôle de l'API `game.ptrStatus`, du réglage principal `enabled`, de la
  version et de l'activation du module.
- Validation croisée du dépôt et guide complet de tests Foundry.

#### Modifié

- Le flux natif de création et de traitement des afflictions gérées est
  remplacé à l'exécution par celui du module.
- Le système passe à la version `4.4.3.37-fg.5`.

#### Retiré

- Aucun statut natif n'est supprimé. L'infrastructure PTR reste disponible pour
  les statuts non couverts et comme solution de repli.

### 4.4.3.37-fg.4 — Runic et AP Charges

#### Ajouté

- `ptr1e-runic-tab` 0.2.0 et `ptr1e-ap-charges` 0.4.4 comme modules obligatoires.
- Contrôle commun de l'activation, de la version et de l'API des modules requis.
- État de compatibilité public dans `game.ptu.integrations`.
- Tests automatisés, validation croisée et checklist Foundry.

#### Modifié

- Les fonctions Runic et AP/charges sont déléguées aux modules Pokemon FG.
- Le système passe à la version `4.4.3.37-fg.4`.

#### Retiré

- Aucun contenu de personnage n'est retiré. La logique n'est pas dupliquée dans
  le système afin d'éviter les doubles dépenses d'AP ou de charges.

### 4.4.3.37-fg.3 — Weather & Atmosphere

#### Ajouté

- `ptr1e-weather-atmosphere` 0.1.6 comme module obligatoire.
- Alerte permanente pour le MJ si le module est absent, inactif, trop ancien ou
  incompatible.
- Sauvegarde des anciennes données dans `ptu.legacyWeatherEffectsBackup`.
- Tests du remplacement et procédure de vérification Foundry.

#### Modifié

- Le moteur Weather intégré est remplacé par le moteur de scènes, familles,
  Tiers et effets gérés par le module.
- Le réglage historique `ptu.weatherEffects` est conservé temporairement pour
  sauvegarder puis vider les anciennes données.
- Le système passe à la version `4.4.3.37-fg.3`.

#### Retiré

- Bouton et application « Weather & Global Effects » de l'ancien système.
- Injection synthétique des Rule Elements de l'ancien moteur Weather.
- Conversion automatique incertaine des anciens effets vers les nouvelles
  familles et nouveaux Tiers.

### 4.4.3.37-fg.2 — Compendiums et sprites Pokemon FG

#### Ajouté

- Six exports « Year of Monster » intégrés aux compendiums système.
- 2 369 documents ajoutés ou mis à jour dans 11 compendiums.
- 319 sprites Prestige Custom et Delta au format WebP.
- Inventaire explicite de 14 références absentes des exports fournis.

#### Modifié

- Routage du pack mixte vers Abilities, Capabilities, Edges, Effects, Poke Edges
  et Species.
- Conservation des IDs système et déplacement des documents concernés vers
  les dossiers UDT.
- Réparation de 66 anciens IDs de références.
- Liaison de 59 sprites aux Species importées; les 260 autres sont conservés
  pour de futurs imports.
- Numéro d'Undead Kabutops corrigé de `6005` vers `6006`.

#### Retiré

- Trois entrées strictement identiques supprimées de l'export des Moves.
- Aucun export original fourni par l'utilisateur n'a été modifié.

### 4.4.3.37-fg.1 — Création du projet

#### Ajouté

- Projet indépendant « PTR - Pokemon FG Systeme ».
- Base synchronisée sur la release amont `4.4.3.37`.
- Liens Pokemon FG prévus pour le manifeste, les téléchargements et les futures
  releases.

#### Modifié

- Politique de maintenance indépendante : les changements amont sont comparés
  et sélectionnés avant intégration.
- L'identifiant Foundry `ptu` est conservé pour la compatibilité des mondes.

#### Retiré

- Aucun changement mécanique et aucun contenu retiré dans ce premier patch.

## Provenance

Ce projet conserve l'historique et les auteurs du système d'origine. Le dépôt
`upstream` suivi pour les nouveaux correctifs est
[`righthandofvecna/fvtt-ptr`](https://github.com/righthandofvecna/fvtt-ptr), lui-même
issu de
[`pokemon-tabletop-reunited/ptr1e`](https://github.com/pokemon-tabletop-reunited/ptr1e).

---

## Documentation amont

The Pokemon Tabletop Reunited system for FoundryVTT is a continuation of the Pokemon Tabletop United system, with balance changes, and new content, created with FoundryVTT in mind.

Feel free to open an issue or join our [Discord Server](https://discord.gg/ptrfvtt) for any questions & feedback.

## Contributing Content
To contribute content, please message @dylan.is.super.ok on Discord for contributor access to this repository. You can contribute either directly via Git (with a branch + pull request), or with the Content Sync system in this dev build.

## How to Install
#### Dev Build (V13)
If you would like to use this fast-releasing dev build with Content Sync features, import the following manifest into foundry:
```
https://github.com/righthandofvecna/fvtt-ptr/releases/latest/download/system.json
```

#### Release Build (V13)
If you would like to use the latest stable build, just import the following manifest into foundry: 
```
https://github.com/pokemon-tabletop-reunited/ptr1e/releases/latest/download/system.json
```

#### Legacy Build (V12)
If you would like to use the latest build for Foundry v12, just import the following manifest into foundry: 
```
https://github.com/righthandofvecna/fvtt-ptr/releases/download/4.3.7/system.json
```

#### PTU 1.05 (V10 - Not Recommended)
If you're looking for the Non-PTR version you can install the [PTU Branch](https://github.com/pokemon-tabletop-reunited/ptr1e/tree/PTU-1.05)
Please note that this branch is no longer receiving updates and is only compatible with Foundry v10.


## 🚨 Changes From Stable 🚨
- [Don't show Granted Moves in Level Up Screen](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/978)
- [Fixed Pokeball Theme Styling](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/914)
- [NPC Quick Builder Improvements](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/805)
- Added a Rest button for natural healing and Pokemon centers
- Added Keyword description system and some automation
- Fix Shadow Condition
- Make hidden data on conditions visible and editable
- Add predicate field to token image rule element form
- [Improve logic for "Show In Token Panel"](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/965)
- Money and Item reward system post-combat
- [@CompSearch Enricher fixes](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/964)
- Initial Foundry v14 compatibility
- Add button for applying effects from non-roll or attack-roll-only items/moves
- Added Instant Change Rule Element (automated Potions with it)
- [Added Heal On Damage Dealt Rule](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/934)
- [Make Features Nest Without Requiring Update](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/960)
- [Make Dragging Pokemon into Folders Work To Update Flags](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/954)
- Add visible Slug field to Reference items
- [Fixed Inability to Import Pokemon](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/948)
- Added "Form" field to the species item header
- Added editable Dex entry field
- [Added "Tapped" indicator on stats](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/953)
- Don't auto-focus the token panel on update
- [Don't allow Pokemon to level up past their level cap without a warning](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/952)
- Don't fail to evolve if no image is found
- Display Maximum Controllable Level Range
- Fixed Exp Awarding Logic
- [Added "Reset Custom Frequency" button](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/944)
- Added (sluggified) keywords as item roll options
- [Added Reminder Rule Element type](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/867)
- [Added Modifications section to Grant Item rule](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/942)
- [Chat Messages: Show Domains/Selectors and Roll Options](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/941)
- [Automated Animations Integration Improvements](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/943)
- [Added a system for restricting items by "Content Set"](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/932)
- [Added fallback support for webm token images](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/933)
- [Added PokeDex updates to the token scan action](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/935)
- Updated the Rulebook Journal with WarforgedWordsmith's updates
- [Support Journals in the content-sync system](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/936)
- [Item Piles Compatibility Fix](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/443)
- Dev Option to allow Unlinked Tokens - NOT currently ready to test in a live world. Turn on at your own risk
- Add a system for showing content devs if a move has been automated in system (and searching by that in the compendium browser)
- Added new roll options (`self:spdef:stage:2`) for more automation (and automated Defensive Charm with them)
- Removed the range field for action points (so scrolling on the character sheet doesn't edit your action point total accidentally)
- [Fixed a bug that was turning features in the token panel back on automatically](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/899)
- Re-added the AP cost field for feats and edges
- Fixed a bug that meant that half the stage change effects were excluded from the compendium
- [Token panel improvements - Undock and resize, pokedex button](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/924)
- [Dragging moves directly off species sheets](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/893)
- [Improving the daily pokemon training sheet](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/920)
- Fixed overhealing due to clearing injuries bug
- [Fine tuned the advancement reminder settings - exclude NPCs and other people's pokemon](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/926)
- Finished adding the proper UI editors for all of the remaining Rule Element types
- Added a user setting to disable the Advancement Pending indicator in the sidebar
- [Improved the Frequency Tracking UI, added house rule settings](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/912)
- Added a GM Control panel (accessible via the little shield icon on the right, in the sidebar controls) for resetting move frequencies and healing all actors
- Added a new system for formulaic Damage Bases (work-in-progress)
- Display type effectiveness in the token panel
- [Added automatic Frequency tracking for moves, abilities, etc](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/878)
- [Boss multiple-initiatives now don't fail to roll](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/903)
- [On Level-Up, increase current HP by max HP difference](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/850)
- [Adds Advancement pending indicator](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/901)
- [Add Capabilities tab to the Compendium Browser](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/898) - you still need to enable it in the compendium browser settings
- [Dragging Items onto a Character Sheet now works the first time](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/892)
- [Temporary effects are now removed after combat ends](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/902)
- Made the Weather panel not have disabled controls
- Added a "minimize" button to the token panel, which persists per user
- [Make Type and Value of the "Effectiveness" rule element resolve injected properties](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/888)
- [Add XP awarding automation post-combat](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/881)
- [Let "Flat Modifier" rule elements access its own injected item properties](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/880)
- Redesigned Token Panel moved from Top Right to Bottom Right (near old position) beneath the sidebar
- Add `move:super-effective` and `move:not-very-effective` Roll Options
- Fix rolling a skill while targeting a pokemon
- Add mega sprites and mega stones
- Push To Chat On Left Click From Token Panel
- [Fixed Keywords in Species Compendium Browser Tab](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/875)
- [Add Capabilities and Edges Tab to Token Panel](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/871)
- [Optional Contest Tabs](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/869)
- [Tab Scroll Position Not Being Lost On Edit](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/859)
- [Drag Ruler Coloring Based On Move Speed](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/858)
- [Purchasing Item Increases Quantity By Current Quantity](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/854)
- [Throwing Pokeballs to Catch Should Reduce Quantity](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/848)
- [Save Button on Character Sheet Triggering On Submit](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/846)
- [Tagify Not Defined Error](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/844)
- [Flat Bonuses Adding Twice](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/840)
- [Habitat and Egg Group Search in Compendium](https://github.com/pokemon-tabletop-reunited/ptr1e/issues/841)
- The addition of a basic Github-Foundry Item Sync system ("Commit to Github")
- Building out the Github-Foundry Item Sync system a bit more (auto-stages linked items, enforces them being in the compendium)
- Grey-on-grey text in chat fixed
- Tagify Dropdown Text Color Black
- Compendium Browser "Moves" tab loading
- **Lots of content fixes**

## 🐛 Still-Active Bugs 🐛
[Open Issues Not Fixed In Dev](https://github.com/pokemon-tabletop-reunited/ptr1e/issues?q=is%3Aissue%20state%3Aopen%20-label%3A%22fixed%20in%20dev%22)

## Links & Recommendations
- [Quick Insert](https://gitlab.com/fvtt-modules-lab/quick-insert) is an amazing addon that allows you to drag & drop all over the place even more easily. We 1000% recommend using their module in conjuncture with our system!
- [Pokemon Assets](https://github.com/righthandofvecna/pokemon-assets) adds a bunch of Pokemon-specific automation and overworld sprites!
- [Wiki](https://1e.ptr.wiki)

## Special Thanks
* [cswendrowski](https://github.com/cswendrowski) for starting this project!
* https://www.theworldofpokemon.com/ for their amazing pokedex entries 
* The Amazing People and their amazing feedback, over at the [PTR Dev Server](https://discord.gg/ptrfvtt)

## Copyright
Pokémon © 2002-2023 Pokémon. © 1995-2023 Nintendo/Creatures Inc./GAME FREAK inc. TM, ® and Pokémon character names are trademarks of Nintendo.
No copyright or trademark infringement is intended in using Pokémon content for the PTU for FoundryVTT System.

[foundry-shield]: https://img.shields.io/badge/Foundry-v13.348-success
[foundry-url]: https://foundryvtt.com/
[forks-shield]: https://img.shields.io/github/forks/marcbenoitcote-star/PTR-Pokemon-FG-Systeme.svg
[forks-url]: https://github.com/marcbenoitcote-star/PTR-Pokemon-FG-Systeme/network/members
[stars-shield]: https://img.shields.io/github/stars/marcbenoitcote-star/PTR-Pokemon-FG-Systeme.svg
[stars-url]: https://github.com/marcbenoitcote-star/PTR-Pokemon-FG-Systeme/stargazers
[issues-shield]: https://img.shields.io/github/issues/marcbenoitcote-star/PTR-Pokemon-FG-Systeme.svg
[issues-url]: https://github.com/marcbenoitcote-star/PTR-Pokemon-FG-Systeme/issues
