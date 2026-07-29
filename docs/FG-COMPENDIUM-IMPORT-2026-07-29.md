# Import des compendiums Pokemon FG — 2026-07-29

## Résultat

Les six exports « Year of Monster » ont été intégrés dans les sources des
compendiums du système `ptu`. Les fichiers originaux situés sur `E:` n'ont pas
été modifiés. Une copie de travail vérifiée par SHA-256 a été utilisée sous
`.fg-imports/` sur le Crucial X9 (`G:`); ce répertoire est volontairement ignoré
par Git.

- 2 369 documents traités dans 11 compendiums.
- 2 159 nouveaux documents et 210 documents mis à jour ou déplacés.
- 192 nouveaux dossiers et 6 dossiers mis à jour.
- 2 159 IDs de document et 192 IDs de dossier ajoutés.
- 125 documents d'origine déplacés en conservant leur ID Foundry.
- Aucun ID présent dans la branche `release` n'a été supprimé.
- Trois doublons strictement identiques ont été dédupliqués.
- 66 anciens IDs de référence ont été remappés.
- La compilation des 15 packs LevelDB a réussi.

## Sources vérifiées

| Export | Taille | SHA-256 |
|---|---:|---|
| `fvtt-RollTable-pack-ptu-compendium-ptr-rolltables.json` | 979 038 | `2578D73A0EEC3687778FA6BBBADDFE984AFF178F67D8706EABFF0AC7A049C12C` |
| `fvtt-Item-pack-ptu-compendium-ptr-moves.json` | 990 584 | `0C19237553EC2BAC1A26E0D00A886DB942762329DF10DCD24464E91B2946CED8` |
| `fvtt-JournalEntry-pack-ptu-compendium-ptr-journals.json` | 256 217 | `1E6409D53BE7BFB4B60C6FE5739B741702E05D7A169E2A9C11CC2D4C57561687` |
| `fvtt-Item-pack-ptu-compendium-ptr-items.json` | 933 237 | `845CC19D92B4606A0132B9E484158299F9FB677306E5A9DAD31D0C90DDA212F0` |
| `fvtt-Item-pack-ptu-compendium-ptr-feats.json` | 3 458 433 | `C64BBB75B3FC5316171A97F85EE52B1C240B038E68E3985EEFEEA2CEBF1E243A` |
| `fvtt-Item-pack-ptu-compendium-a-mettre-en-place.json` | 1 785 701 | `FDA0058C57FD059DC8CB8032DF8D71AA663FE45BFF9C1EB19C43DB05D6674640` |

## Routage appliqué

| Source ou type | Compendium cible | Documents |
|---|---|---:|
| RollTables | `rolltables` | 31 |
| Moves | `moves` | 436 après déduplication |
| Journals | `journals` | 4 |
| Items | `items` | 411 |
| Feats | `feats` | 1 118 |
| `ability` | `abilities` | 45 |
| `capability` | `capabilities` | 30 |
| `edge` | `edges` | 90 |
| `condition` et `effect` | `effects` | 107 |
| `pokeedge` | `poke-edges` | 38 |
| `species` | `species` | 59 |

Les dossiers enveloppes du pack mixte (`PTR Ability`, `PTR Capabilities`,
`PTR Edge`, `PTR Effects`, `PTR Poke Edges` et `PTR Species`) ont été retirés
pendant le routage. Leurs sous-dossiers utiles ont été conservés.

## Décisions de fusion

- Un ID déjà présent dans le système représente une mise à jour du même
  document. Son ID est conservé, même lorsque le document est déplacé dans un
  dossier UDT.
- Une identité unique hors UDT (type et slug) met à jour le document système
  existant. Cette règle a notamment conservé les IDs des 67 Berries.
- Une entrée située dans un dossier UDT ou Playtest reste une variante distincte
  lorsqu'elle ne partage pas l'ID du document original.
- Les collisions de noms de fichiers sont désambiguïsées sans modifier le nom,
  le slug ou l'ID Foundry du document.
- `Dark Waves`, `Force Dash` et `Secret Force [Adept Weapon]` avaient chacun une
  copie strictement identique dans l'export des Moves. Une seule copie a été
  conservée.

## Références réparées

Les anciens IDs copiés depuis le monde Foundry ont été remappés vers les IDs des
compendiums système. Trois alias de journal ont été vérifiés manuellement :

- `s1YUfOQAthLIQcyB` → `J4Ck0PpnMEnuX6Ri`,
  `PTR Weathers V2.5 (Playtest)`; les 25 pages citées existent.
- `klJMCQbOAWq5CJ9r` → `1kvfJueuwEyYK6Wd`,
  `Crafting Recipes [UDT]`.
- `cP772AChmDjr486z` → `NuifZmyV41EwsMns`, `PTR Rulebook`; la page
  `rzEXd4hoGRL4V2AS` existe sous le nom `Dark Caves`.

Les autres remappages sont fondés sur un nom ou un slug unique. Lorsqu'un nom
existait à la fois en version originale et UDT, une référence provenant d'un
document UDT a été reliée à la variante UDT.

## Dépendances encore absentes

Les six exports ne contiennent pas les 14 documents suivants. Leurs 16
occurrences ont été conservées et sont autorisées explicitement par le
validateur; aucune mécanique de remplacement n'a été inventée.

| Pack | ID attendu | Nom ou contexte attendu |
|---|---|---|
| `abilities` | `1mMBmncywOEakBEy` | Skirmisher [UDT] |
| `abilities` | `aYAQn0kEw3HYv6Di` | Aura Reader |
| `abilities` | `BhmXv3i1BPtAynFv` | Clay Creations |
| `abilities` | `iYJf2zf0hH8wA6oh` | Aura of the Ancients |
| `capabilities` | `XLC3GiG90uGbuvNg` | Berserker [UDT] |
| `effects` | `8hrggS6uF7Yw2ZSA` | Grassy Surge [Weather Playtest] |
| `effects` | `a7IKyns1PcLLxFAT` | Medic |
| `effects` | `CxZ1EhXWMxv5LNsE` | Subzero Veil |
| `effects` | `Fo1R9XuhY86iNDS3` | Blessing of the Veil [Weather Playtest] |
| `effects` | `H0B45wcIdt4sqhx7` | Effet partagé par Insect Cleave, Geode Beam et Gash |
| `effects` | `zLTR70jozSjQ0rEQ` | Dynamo Conduction [Weather Playtest] |
| `items` | `e5yHOYhPrWQb7TuJ` | TM103 - Confide, déjà orphelin dans la table système originale |
| `moves` | `DRbgw0eV6F1Dwt8s` | Mystic Veil |
| `moves` | `gnbUY2mjZTAWNKH0` | Choix de Path of the Celestial |

Pour terminer ces liens, fournir un export contenant les 13 documents
personnalisés manquants. `TM103 - Confide` devra faire l'objet d'une décision
séparée, car le système contient déjà `TM100 - Confide` mais pas `TM103`.

## Sprites Prestige Custom et Delta

Les 313 images ajoutées sous `static/images/sprites/` ont été contrôlées avant
leur intégration. Parmi elles, 298 étaient des fichiers PNG portant seulement
l'extension `.webp`; elles ont été converties en WebP lossless. La comparaison
des pixels RGBA avec les sources a confirmé 298 correspondances exactes. Les 15
autres images étaient déjà de vrais fichiers WebP.

- 35 sprites `1700` à `1735`, sauf `1708`, correspondent aux Species Delta
  importées.
- 15 sprites `1863` à `1877` correspondent aux autres Species Delta importées.
- Les sprites `3996`, `3997` et `3998` correspondent respectivement à Ironbax,
  Steelbax et Baxtyrant.
- Les 260 sprites `1708`, `1856` à `1861`, `1878` à `1889` et `5000` à `5240`
  sont conservés pour des Species qui ne figurent pas encore dans les sources
  du compendium.

Le système génère le chemin d'image à partir de `system.number` et du répertoire
par défaut `systems/ptu/static/images/sprites/`; les 53 correspondances
existantes ne nécessitent donc aucune URL externe.

Six fiches Prestige Fangame Custom importées n'ont pas encore de sprite portant
leur numéro : Phantasmo (`6000`), Activa (`6001`), Spectro (`6002`),
Substitudate (`6004`), Undead Aerodactyl (`6005`) et Undead Kabutops (`6005`).
Les deux dernières partagent actuellement le même numéro; il faudra confirmer
le numéro et l'image attendus avant de les corriger.

## Validation reproductible

Audit structurel des fichiers modifiés depuis `release` :

```powershell
node .\scripts\fg\validate-compendium-sources.mjs `
  --changed-since=release `
  --allow-missing=.\scripts\fg\year-of-monster-known-missing-references.json
```

Comparaison des IDs avec une copie des sources de la branche `release` :

```powershell
node .\scripts\fg\compare-compendium-source-ids.mjs `
  <copie-release>\packs\_source `
  .\packs\_source
```

Compilation réelle des compendiums :

```powershell
npm ci --no-audit --no-fund
npm run build:packs
```

## Vérifications à effectuer dans Foundry

- Ouvrir chacun des 11 compendiums modifiés et vérifier les nouveaux dossiers
  UDT.
- Ouvrir un échantillon de Moves, Feats, Items, Abilities, Effects et Species.
- Tester les liens des journaux Weather, Crafting Recipes et PTR Rulebook.
- Tester les évolutions de Delta Popplio, Delta Brionne et Delta Primarina.
- Générer un Pokémon pour les numéros `1700`, `1877` et `3996`, puis confirmer
  que l'image et la texture de token utilisent le sprite local attendu.
- Confirmer l'identité du sprite `1708` et fournir la fiche Species
  correspondante s'il s'agit bien de Delta Swampert.
- Fournir ou confirmer les sprites et numéros des six Species Custom `6000` à
  `6005` encore sans correspondance.
- Vérifier les résultats des RollTables Foraging, Pickup et TMs.
- Confirmer que les 67 Berries apparaissent une seule fois avec leur contenu mis
  à jour.
- Vérifier `Dark Waves`, `Force Dash` et `Secret Force [Adept Weapon]` pour
  confirmer qu'une seule copie UDT est visible.
- Exporter les 13 dépendances personnalisées manquantes afin de terminer leurs
  liens lors du prochain import.
