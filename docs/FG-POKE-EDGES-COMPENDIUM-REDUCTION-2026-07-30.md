# Réduction du compendium PTR Poke Edges — 2026-07-30

## Objectif

Réduire le contenu obsolète chargé par Foundry en ne conservant que les Poke
Edges rangés dans les dossiers `Playtests`, `UDT` et leurs descendants.

L'observation du monde Foundry dans Chrome et la source actuelle du système
utilisent le dossier `Playtests` au pluriel. L'outil reconnaît également la
variante `Playtest` afin de préserver le bon arbre lors de futures
synchronisations.

## Périmètre conservé

- `Playtests` : 6 Poke Edges, incluant ses sous-dossiers;
- `UDT` : 38 Poke Edges.

## Résultat

- Avant : 76 Poke Edges et 4 dossiers source.
- Après : 44 Poke Edges et 4 dossiers source.
- Retirés : 32 Poke Edges situés à la racine.
- Réduction du nombre de Poke Edges : 42,1 %.
- Références textuelles nettoyées : 21 dans le Rulebook.
- Références restantes vers les 32 identifiants archivés : 0.

## Poke Edges archivés

- Ability Mastery
- Accuracy Training
- Advanced Connection
- Advanced Mobility
- Aura Pulse
- Basic Ranged Attacks
- Basic Ranged Attacks (Firestarter)
- Basic Ranged Attacks (Fountain)
- Basic Ranged Attacks (Freezer)
- Basic Ranged Attacks (Guster)
- Basic Ranged Attacks (Materializer)
- Basic Ranged Attacks (Zapper)
- Blended Resilience (Obsolete)
- Capability Training
- Digital Avatar
- Enticing Bait
- Expand Horizons
- Extended Invisibility
- Far Reading
- Gravity Training
- Mixed Power (Obsolete)
- Precise Threadings
- Psychic Navigator
- Realized Potential
- Seismometer
- Skill Improvement
- TK Mastery
- Trail Sniffer
- Type Ace
- Underdog's Lessons
- Underdog's Strength
- Vehicle Training

## Archive de récupération

```text
G:\Projet\Pokemon PTU\PTR - Pokemon FG Systeme\.fg-imports\poke-edge-pruning\2026-07-30\fvtt-Item-pack-pokemon-another-world-remove-item-poke-edges-archive.json
```

Elle contient 32 Items uniques sans dossier requis.

SHA-256 :

```text
A8D854A2A4CE96A0A18495E3EFEA6AB062052B3B0920D04577628A6CD33A37A9
```

L'archive peut être importée temporairement dans le compendium mondial
`Remove item`. Elle ne doit pas rester importée dans un monde si le but est de
réduire le chargement et la migration de `Package data`.

## Outils

```text
npm run fg:prepare-poke-edge-archive
npm run fg:prune-poke-edges
npm run fg:clean-archived-poke-edge-references
```

## Validations

- unicité des 32 identifiants archivés;
- conservation exclusive des 44 Poke Edges sous `Playtests` et `UDT`;
- absence de dossier ou de parent manquant;
- absence de référence vers les 32 identifiants archivés;
- reconstruction du LevelDB `packs/edges`;
- lecture directe du LevelDB reconstruit;
- `npm run fg:validate-compendia`;
- `npm run fg:test-compendium-browser`;
- `npm run fg:validate-release-layout`;
- `git diff --check`.
