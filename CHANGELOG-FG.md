# PTR - Pokemon FG Systeme

Ce journal décrit uniquement les changements propres à Pokemon FG. Les changements
hérités du projet amont restent documentés dans son historique Git et ses releases.

## 4.4.3.37-fg.2 - 2026-07-29

- Intégration des six exports de compendium Pokemon FG « Year of Monster ».
- Ajout ou mise à jour de 2 369 documents dans 11 compendiums système.
- Routage du pack mixte vers Abilities, Capabilities, Edges, Effects, Poke Edges et Species.
- Conservation des IDs système lors des mises à jour et des déplacements vers les dossiers UDT.
- Réparation de 66 anciens IDs de références, dont les journaux Crafting Recipes, Weather Playtest et PTR Rulebook.
- Déduplication de trois entrées strictement identiques dans l'export des Moves.
- Recensement explicite de 14 dépendances absentes des exports fournis.
- Ajout de 313 sprites Prestige Custom et Delta au format WebP réel.
- Liaison immédiate de 53 sprites aux Species importées grâce à leur numéro de
  Pokédex ; conservation des 260 autres sprites pour les prochains imports.

## 4.4.3.37-fg.1 - 2026-07-29

- Création du projet indépendant Pokemon FG.
- Base synchronisée sur la release amont `4.4.3.37`.
- Conservation de l'identifiant Foundry `ptu` pour la compatibilité des mondes.
- Configuration des futurs liens de manifeste et de téléchargement Pokemon FG.
- Aucun changement de mécanique de jeu dans cette version initiale.
