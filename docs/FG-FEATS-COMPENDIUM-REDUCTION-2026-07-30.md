# Réduction du compendium PTR Feats — 2026-07-30

## Objectif

Réduire le contenu chargé par le système Pokemon FG en conservant exactement
les dossiers validés dans le compendium réel, ainsi que tous leurs descendants.

## Périmètre conservé

Les six dossiers réels suivants sont conservés avec tous leurs sous-dossiers :

- `1. Class League Battle [UDT]` : 344 Feats;
- `1. Elementalist Class [UDT]` : 342 Feats;
- `1. Fighter Class [UDT]` : 149 Feats;
- `1. General Feature` : 26 Feats avant ajout de la dépendance technique;
- `1. Professional Class [UDT]` : 128 Feats;
- `1. Supernatural Class [UDT]` : 129 Feats.

Les dossiers virtuels de classe suivants sont également conservés :

- Glitch Bender : 7 Feats;
- Heartless : 6 Feats;
- Mentor : 8 Feats, dont deux sont déjà rangés dans `1. General Feature`;
- Messiah : 5 Feats;
- Redeemer : 7 Feats;
- Signer : 5 Feats;
- Touched : 2 Feats;
- Tyrant : 7 Feats;
- Usurper : 5 Feats.

`Shield Proficiency` est conservé comme 1 169e Feat et déplacé dans
`1. General Feature`. Il est directement accordé par
`Stalwart Bastion [UDT]`; son retrait aurait cassé cette automatisation.

## Résultat

- Avant : 2 419 Feats et 192 dossiers source.
- Après : 1 169 Feats et 114 dossiers source.
- Retirés : 1 250 Feats et 78 dossiers.
- Réduction du nombre de Feats : 51,7 %.
- Réduction des données JSON des Feats : 3 398 545 octets, soit 51,4 %.
- Liens textuels nettoyés : 85 dans 17 documents.
- Références restantes vers les identifiants archivés : 0.

Le pack LevelDB Foundry reconstruit contient lui aussi exactement 1 169 Items,
114 Folders et aucun dossier manquant.

## Archive de récupération

L'archive locale est conservée sur le Crucial X9 :

```text
G:\Projet\Pokemon PTU\PTR - Pokemon FG Systeme\.fg-imports\feat-pruning\2026-07-30\fvtt-Item-pack-pokemon-another-world-remove-item-feats-archive.json
```

Elle contient 1 250 Items uniques et 78 dossiers valides.

SHA-256 :

```text
F3ACBC0D43D3D6A82583FDCA015782C5BBB2EEC6C22E96C5EE3B11538F1EF924
```

L'archive peut être importée temporairement dans `Remove item`. Elle ne doit
pas rester chargée dans le monde principal si le but est de réduire la phase
`Package data`, car Foundry chargerait et migrerait encore son contenu.

## Outils

```text
npm run fg:prepare-feat-archive
npm run fg:prune-feats
npm run fg:clean-archived-feat-references
npm run fg:list-removed-feats
```

La sélection est fondée sur les noms exacts des six dossiers réels et sur le
contenu exact des neuf dossiers virtuels observés dans le monde Foundry.

## Validations exécutées

- unicité des 1 250 identifiants de l'archive;
- validité des dossiers et parents de l'archive;
- comptage du pack source après nettoyage;
- absence de dossier manquant dans le pack source;
- absence de référence vers les 1 250 identifiants archivés;
- `npm run fg:validate-compendia`;
- `npm run fg:test-compendium-browser`;
- `npm run build:packs`;
- lecture directe du LevelDB `packs/feats`;
- `npm run fg:validate-release-layout`;
- `git diff --check`.
