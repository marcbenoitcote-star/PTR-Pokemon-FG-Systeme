# PTR - Pokemon FG Systeme

Ce journal décrit uniquement les changements propres à Pokemon FG. Les changements
hérités du projet amont restent documentés dans son historique Git et ses releases.

## 4.4.3.37-fg.5 - 2026-07-29

- Ajout de `ptr1e-status-afflictions` 0.3.14 comme module obligatoire.
- Remplacement à l'exécution du flux natif de création et de traitement des
  19 afflictions gérées, y compris les variantes de Boss.
- Conservation des mécanismes natifs PTR comme infrastructure et solution de
  repli pour les statuts qui ne sont pas gérés par le module.
- Intégration des blessures temporaires, Nonlethal Hit, Double/Five/Ten Strike
  et du Rule Element `StageCounter`.
- Validation de l'API complète du module au chargement du monde.
- Ajout d'une validation croisée du dépôt et d'une liste de tests Foundry
  couvrant les statuts, compteurs, permissions et automatisations.

## 4.4.3.37-fg.4 - 2026-07-29

- Ajout de `ptr1e-runic-tab` 0.2.0 et `ptr1e-ap-charges` 0.4.4 comme modules
  requis par Pokemon FG.
- Conservation de la logique Runic et AP/charges dans les modules afin d'éviter
  les doublons avec le système.
- Ajout d'un contrôle commun de l'activation, de la version et de l'API des
  trois modules Pokemon FG requis.
- Exposition de leur état de compatibilité dans `game.ptu.integrations`.
- Ajout de tests automatisés, d'une validation croisée des dépôts locaux et
  d'une liste de vérifications à effectuer dans Foundry.

## 4.4.3.37-fg.3 - 2026-07-29

- Remplacement du moteur intégré « Weather & Global Effects » par le module
  requis `ptr1e-weather-atmosphere` 0.1.6 ou supérieur.
- Suppression du bouton, de l'application et de l'injection synthétique des
  Rule Elements de l'ancien moteur.
- Conservation temporaire du réglage `ptu.weatherEffects` uniquement pour
  archiver les anciennes données avant de le vider.
- Sauvegarde des anciens effets dans
  `ptu.legacyWeatherEffectsBackup`; aucune conversion mécanique incertaine
  vers les familles et Tiers du nouveau moteur n'est effectuée.
- Ajout d'une alerte permanente pour le MJ lorsque le module requis est absent,
  inactif ou incompatible.

## 4.4.3.37-fg.2 - 2026-07-29

- Intégration des six exports de compendium Pokemon FG « Year of Monster ».
- Ajout ou mise à jour de 2 369 documents dans 11 compendiums système.
- Routage du pack mixte vers Abilities, Capabilities, Edges, Effects, Poke Edges et Species.
- Conservation des IDs système lors des mises à jour et des déplacements vers les dossiers UDT.
- Réparation de 66 anciens IDs de références, dont les journaux Crafting Recipes, Weather Playtest et PTR Rulebook.
- Déduplication de trois entrées strictement identiques dans l'export des Moves.
- Recensement explicite de 14 dépendances absentes des exports fournis.
- Ajout de 319 sprites Prestige Custom et Delta au format WebP réel.
- Liaison immédiate de 59 sprites aux Species importées grâce à leur numéro de
  Pokédex ; conservation des 260 autres sprites pour les prochains imports.
- Correction du numéro d'Undead Kabutops de `6005` à `6006`, afin de le
  distinguer d'Undead Aerodactyl et d'utiliser son propre sprite.

## 4.4.3.37-fg.1 - 2026-07-29

- Création du projet indépendant Pokemon FG.
- Base synchronisée sur la release amont `4.4.3.37`.
- Conservation de l'identifiant Foundry `ptu` pour la compatibilité des mondes.
- Configuration des futurs liens de manifeste et de téléchargement Pokemon FG.
- Aucun changement de mécanique de jeu dans cette version initiale.
