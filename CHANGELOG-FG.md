# PTR - Pokemon FG Systeme

Ce journal décrit uniquement les changements propres à Pokemon FG. Les changements
hérités du projet amont restent documentés dans son historique Git et ses releases.

## 4.4.3.37-fg.7 - 2026-07-30

- Réduction du compendium `PTR Poke Edges` de 76 à 44 entrées.
- Conservation exclusive des dossiers `Playtests`, `UDT` et de leurs
  descendants.
- Archivage puis retrait des 32 Poke Edges présents à la racine.
- Nettoyage de 21 références vers 9 Poke Edges archivés dans le Rulebook.
- Ajout d'outils reproductibles pour archiver, retirer et auditer les Poke
  Edges obsolètes.
- Réduction du compendium `PTR Feats` de 2 419 à 1 169 Feats.
- Conservation des six arbres `[UDT]`, de `1. General Feature` et des dossiers
  virtuels Glitch Bender, Heartless, Mentor, Messiah, Redeemer, Signer,
  Touched, Tyrant et Usurper.
- Conservation de `Shield Proficiency` dans `1. General Feature`, car
  `Stalwart Bastion [UDT]` l'accorde directement.
- Archivage des 1 250 Feats retirés dans un export Foundry réimportable.
- Retrait de 78 dossiers devenus inutiles et nettoyage de 85 références
  textuelles vers les Feats archivés.
- Ajout d'outils reproductibles de préparation, de nettoyage, d'audit et de
  génération de la liste de contrôle complète des Feats retirés.

## 4.4.3.37-fg.6 - 2026-07-29

- Réduction de l'archive système publiée de 160,38 Mio à 87,92 Mio lors de la
  construction locale de validation, soit une réduction mesurée de 45,2 %.
- Suppression de 72,14 Mio d'images dupliquées dans le paquet tout en
  conservant les anciens `item_icons` nécessaires aux mondes existants.
- Harmonisation des workflows de release stable et de prérelease afin
  d'exclure les sources de compendium, outils de développement et dépendances.
- Ajout d'une validation automatique de la disposition de l'archive avant
  publication.
- Mise en cache des résultats filtrés et triés du Compendium Browser pendant le
  défilement et rendu parallèle des résultats visibles.
- Mise en cache de la liste des sources de compendium tant que la sélection des
  packs ne change pas.
- Optimisation du moteur de migration : les gestionnaires vides hérités ne sont
  plus exécutés des milliers de fois et les Journals, Macros, RollTables, Users
  ou Tokens ne sont parcourus que lorsqu'une migration les concerne.
- Ajout d'une progression dédiée aux tokens de scène et d'un bilan chronométré
  de chaque phase de migration dans la console.
- Ajout de tests de régression pour le cache du Compendium Browser, le rendu
  parallèle, le moteur de migration et la structure de la release.
- Ouverture par défaut du filtre **Class** dans le Compendium Browser afin de
  rendre les classes UDT immédiatement accessibles.
- Correction du tri par classe : chaque document de classe précède maintenant
  ses propres Features sans séparer les classes de leurs groupes.
- Ajout d'un écran de chargement, d'un compteur `affichés/total` et d'un message
  explicite lorsque les filtres ou packs actifs ne donnent aucun résultat.
- Ajout des métadonnées de classe manquantes pour `Passing Waltz [UDT]` et
  `Graceful Stance`.
- Ajout d'une fenêtre de cinq secondes à la validation des modules requis pour
  éviter une fausse incompatibilité lorsqu'une API termine son initialisation
  juste après le hook `ready`.
- Ajout de tests de régression pour le Compendium Browser et l'initialisation
  différée des API de modules.
- Documentation de l'audit réel effectué dans un monde Foundry léger.
- Documentation des mesures d'optimisation dans
  `docs/FG-SYSTEM-OPTIMIZATION-2026-07-29.md`.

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
