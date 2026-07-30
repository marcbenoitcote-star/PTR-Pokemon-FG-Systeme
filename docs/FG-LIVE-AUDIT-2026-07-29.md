# Audit Foundry du 29 juillet 2026

## Environnement observé

- Foundry VTT 13 Stable, build 351.
- Système `PTR - Pokemon FG Systeme` 4.4.3.37-fg.5.
- Monde Forge léger ouvert avec succès.
- 47 modules actifs.

Modules Pokemon FG visibles pendant l'audit :

| Module | Version observée | Résultat |
| --- | ---: | --- |
| PTR1e Weather & Atmosphere Engine | 0.1.6 | Panneau ouvert correctement |
| PTR1e Runic Tab | 0.2.0 | Onglet Trainer ouvert et contenu rendu |
| PTR1e AP Charges | 0.4.4 | Contrôles Scene, Daily, New Day et Selected rendus |
| PTR1e Status Afflictions | 0.3.14 | Champs de blessures rendus, mais alerte API au démarrage |

## Compendium Browser

Les classes UDT ne sont pas absentes du pack. Elles apparaissent dans le filtre
**Class**, dans la recherche texte et dans les résultats.

Vérification fonctionnelle effectuée avec `Ace Trainer [UDT]` :

- le filtre exact retourne sept entrées cohérentes;
- le document de classe s'ouvre;
- les prérequis, Keywords et le texte d'effet sont présents;
- aucune référence `Unknown` n'a été observée sur la fiche ouverte.

Deux causes expliquaient l'impression de contenu manquant :

1. le filtre **Class** était replié par défaut;
2. le navigateur ne rend que 100 résultats au départ et n'indiquait ni le total
   ni la nécessité de faire défiler la liste.

Les onglets Moves et Species ont aussi demandé plusieurs secondes lors de leur
première initialisation. Ils ont ensuite affiché leurs résultats normalement.

La catégorie Effects était réellement vide dans ce monde parce que ses deux
packs étaient décochés dans les réglages du Compendium Browser. La catégorie
Capabilities ne montrait que huit références parce que `PTR Capabilities` était
également décoché. Aucun réglage du monde n'a été modifié pendant l'audit.

## Fiches et fonctions testées sans mutation

- Ouverture d'une fiche Trainer.
- Présence et ouverture de l'onglet Runic.
- Rendu des emplacements Weapon, Torso / Body, Head et Feet.
- Présence des contrôles AP de remise à zéro.
- Présence de Nonlethal Hit, Temporary Injuries et Effective Injuries.
- Ouverture du panneau Weather & Atmosphere et lecture de ses familles,
  Tiers, portées et états de scène.
- Ouverture d'une classe UDT depuis le Compendium Browser.

Aucune valeur d'Actor, aucun effet, aucune météo et aucun réglage de monde n'a
été enregistré ou modifié pendant ces essais.

## Anomalies observées

### Status Afflictions

Foundry a affiché une alerte permanente indiquant que les méthodes de
`game.ptrStatus` étaient absentes au moment du contrôle du système. Le ZIP
GitHub 0.3.14 a été téléchargé et comparé au dépôt local : son fichier
`scripts/main.js` est identique, avec le même SHA-256. L'artefact publié n'est
donc pas incomplet.

Le système 4.4.3.37-fg.6 réessaie désormais la validation pendant un maximum de
cinq secondes. Cela élimine une fausse alerte si l'API arrive légèrement après
le hook `ready`. Si l'alerte revient après cette fenêtre, il faudra considérer
qu'une exception réelle interrompt l'initialisation du module et relever la
première erreur rouge de la console Foundry.

### Settings Extender

Foundry a aussi signalé `Settings Extender` 2.0.0 comme probablement non mis à
jour pour Foundry 13. Ce module n'est pas une dépendance Pokemon FG. Il doit être
testé désactivé si une erreur de console persiste.

## Vérifications à refaire avec la release fg.6

1. Recharger le monde et confirmer que l'alerte `game.ptrStatus` ne revient pas.
2. Ouvrir Features et confirmer que le filtre **Class** est déjà visible.
3. Chercher `Ace Trainer [UDT]` et confirmer que la classe apparaît avant ses
   six Features.
4. Sélectionner `Dancer [UDT]` et confirmer que `Passing Waltz [UDT]` apparaît.
5. Sélectionner `Tactician [UDT]` et confirmer que `Graceful Stance` apparaît.
6. Ouvrir Moves ou Species et confirmer que l'écran de chargement est visible
   avant les résultats.
7. Dans Settings, activer volontairement `PTR Capabilities` et `PTR Effects`
   seulement si ces catégories doivent être utilisées dans ce monde.
8. Si l'alerte Status revient, désactiver temporairement `Settings Extender`,
   recharger et conserver la première erreur rouge de la console.
