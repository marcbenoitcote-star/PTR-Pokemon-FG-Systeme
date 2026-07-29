# Intégration de PTR1e Status Afflictions

Pokemon FG requiert `ptr1e-status-afflictions` 0.3.14 ou supérieur. Le module
devient la couche de référence pour les afflictions qu'il gère ainsi que pour
ses outils complémentaires.

## Architecture du remplacement

Le système conserve ses classes et ses définitions Condition natives. Elles
restent nécessaires au modèle de document PTR, aux statuts non couverts et à la
compatibilité avec les mondes existants.

Au chargement du monde, le module :

1. remplace les entrées correspondantes dans `CONFIG.PTU.statusEffects`;
2. intercepte la création des Conditions gérées, notamment depuis le Token HUD;
3. applique ses durées, jets de sauvegarde, effets liés et règles de Boss;
4. expose l'API `game.ptrStatus`;
5. crée ou actualise le dossier mondial `PTR Status Afflictions` pour le MJ.

Cette superposition remplace le comportement des afflictions concernées sans
dupliquer ni supprimer l'infrastructure native. La désactivation du module est
signalée comme une incompatibilité de Pokemon FG, car elle rendrait ces
automatisations indisponibles.

## Afflictions gérées

Le module prend en charge exactement 19 afflictions :

- Burned
- Poisoned
- Badly Poisoned
- Sleep
- Frozen
- Paralysis
- Confused
- Infatuation
- Rage
- Flinch
- Suppressed
- Disabled
- Seeded
- Cursed
- Bleeding
- Weakened
- Provoked
- Drowsy
- Chilled

Les autres statuts PTR continuent d'utiliser le comportement natif.

## Fonctions conservées du module

L'intégration conserve le module complet :

- application et retrait des afflictions depuis le Token HUD;
- dossier mondial et résumé compact au début du tour;
- pertes de PV, drains, durées et Save Checks;
- conversions Sleep vers Drowsy et Frozen vers Chilled pour les Boss;
- limitation des dégâts persistants de Boss à une fois par round;
- immunités Ice à Frozen/Chilled et Ghost à Bleeding;
- compteur manuel Temporary Injuries de 0 à 5 et réduction des PV maximum;
- compteur manuel Nonlethal Hit et automatisation du mot-clé Nonlethal;
- automatisation Accuracy de Double Strike, Five Strike et Ten Strike;
- Rule Element `StageCounter` et contrôles manuels sur les Effects appliqués.

Les cinq réglages du module (`enabled`, `chat`, `bossCounts`, `turnSummary` et
`worldItems`) restent activés par défaut. Désactiver `enabled` désactive la
prise en charge principale; Pokemon FG signale donc ce réglage comme une
incompatibilité. Les quatre autres options peuvent être ajustées par le MJ.

## API et données

Pokemon FG exige les méthodes publiques suivantes :

```js
game.ptrStatus.apply(actor, slug, options);
game.ptrStatus.remove(actor, slug);
game.ptrStatus.markHeavyShift(actor);
game.ptrStatus.setTemporaryInjuries(actor, value);
game.ptrStatus.getTemporaryInjuries(actor);
game.ptrStatus.setNonlethalHits(actor, value);
game.ptrStatus.getNonlethalHits(actor);
game.ptrStatus.setStageCounter(effectItem, value);
game.ptrStatus.getStageCounter(effectItem);
game.ptrStatus.createConditionData(slug, overrides);
game.ptrStatus.createEffectData(name, rules, options);
```

Les compteurs restent stockés par le module dans les flags
`ptr1e-status-afflictions`. Le système ne copie pas ces valeurs dans son schéma,
ce qui évite les doubles écritures et les migrations concurrentes.

## Politique de mise à jour

Avant d'augmenter la version minimale du module :

1. comparer le tag proposé avec 0.3.14;
2. contrôler les changements de statuts, hooks, patches, flags et API;
3. lancer les validations croisées des deux dépôts;
4. tester sur une copie d'un monde Pokemon FG;
5. vérifier les droits d'un joueur propriétaire et les comportements de Boss;
6. intégrer uniquement la version retenue et mettre à jour cette documentation.

## Liste de tests Foundry

### Démarrage et interface

- Démarrer le monde avec le module absent, inactif puis trop ancien; le MJ doit
  recevoir une alerte permanente indiquant précisément le problème.
- Activer la bonne version et vérifier
  `game.ptu.integrations["ptr1e-status-afflictions"].active === true`.
- Vérifier que le dossier `PTR Status Afflictions` contient les 19 Items.
- Ouvrir le Token HUD et confirmer la présence de Bleeding, Weakened, Provoked,
  Drowsy et Chilled, sans doublon.
- Commencer un tour avec plusieurs afflictions et vérifier qu'une seule carte
  de résumé extensible apparaît.

### Afflictions normales et Boss

- Tester les pertes de fin de tour de Burned, Poisoned, Badly Poisoned,
  Bleeding et Seeded.
- Vérifier la source liée et le soin de Seeded.
- Tester les Save Checks de Sleep, Frozen, Confused, Infatuation et Rage.
- Vérifier Paralysis au début du tour et le choix d'action après un échec.
- Vérifier les effets liés puis leur nettoyage pour Frozen et Flinch.
- Tester l'immunité d'un type Ice à Frozen/Chilled et d'un type Ghost à
  Bleeding.
- Sur un Boss, vérifier Sleep vers Drowsy et Frozen vers Chilled.
- Sur un Boss à plusieurs tours, vérifier qu'un dommage persistant ne se
  déclenche qu'une fois par round.
- Tester la durée et le cooldown de Weakened sur une cible normale puis un Boss.
- Vérifier les pénalités de Provoked et Infatuation avec leur cible liée.

### Compteurs et Rule Elements

- Sur une fiche Trainer et Pokémon, modifier Temporary Injuries de 0 à 5,
  fermer puis rouvrir la fiche et contrôler les PV maximum.
- Modifier Nonlethal Hit comme MJ puis comme joueur propriétaire et vérifier sa
  persistance.
- Utiliser un Move Nonlethal et vérifier que les PV ne diminuent pas, que le
  compteur augmente du dommage final et que Fainted est appliqué au seuil prévu.
- Créer un Effect avec `StageCounter`, l'appliquer à un Actor et tester les
  boutons moins, saisie et plus.
- Vérifier les bornes personnalisées, la persistance sur l'Effect possédé et la
  lecture de `{item|flags.ptr1e-status-afflictions.stageCounter.value}`.

### Double, Five et Ten Strike

- Tester chaque mot-clé avec zéro modificateur Accuracy.
- Refaire les trois tests avec un bonus, puis un malus Accuracy.
- Vérifier que chaque jet supplémentaire affiche le naturel, le modificateur et
  le total réellement comparé à l'Evasion.
- Vérifier l'arrêt au premier échec de Five/Ten Strike et les plafonds de DB.
- Vérifier que seul le premier jet peut produire un critique.
- Contrôler qu'un seul flux Strike s'exécute et que le calcul natif PTR n'ajoute
  pas une seconde fois ses dés ou son bonus.

### Permissions et stabilité

- Répéter application, retrait et compteurs avec le MJ puis un joueur
  propriétaire.
- Vérifier qu'un joueur non propriétaire ne peut pas modifier un Actor.
- Recharger Foundry et vérifier la persistance des flags et l'absence de
  doublons de hooks, boutons, dossiers ou messages.
- Désactiver le module uniquement pour confirmer l'alerte Pokemon FG, puis le
  réactiver avant de poursuivre une partie.
