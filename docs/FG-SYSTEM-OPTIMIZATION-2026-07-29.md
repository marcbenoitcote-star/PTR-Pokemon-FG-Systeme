# Optimisation du système Pokemon FG

Date : 2026-07-29
Version visée : `4.4.3.37-fg.6`

## Résultat principal

La release GitHub publiée avant cette passe mesurait :

- 168 169 916 octets;
- 160,38 Mio.

La construction locale optimisée et complète mesure :

- environ 92,19 millions d'octets;
- 87,92 Mio;
- 72,46 Mio économisés;
- réduction de 45,2 %.

Le fichier local de validation est :

`G:\Projet\Pokemon PTU\Diagnostic Forge\system-fg6-optimized-build-2026-07-29\system-optimized-final.zip`

Cette archive sert à mesurer et vérifier la construction. La release officielle
doit toujours être produite par le workflow GitHub après validation.

## Paquet de publication

L'ancien workflow copiait les 73,82 Mio de `static/images` au complet dans un
second dossier `images`. La nouvelle disposition :

- conserve la bibliothèque complète sous `static/images`;
- conserve uniquement 1,68 Mio de `item_icons` sous `images/item_icons` pour
  les anciens Journals et mondes;
- évite 72,14 Mio de duplication;
- exclut `packs/_source`, `node_modules`, les scripts de construction et les
  dépendances du ZIP;
- applique la même construction aux releases stables et aux préreleases.

Le validateur `npm run fg:validate-release-layout` bloque une publication si la
bibliothèque complète est de nouveau copiée ou si une exclusion essentielle
disparaît.

## Compendium Browser

Les optimisations appliquées sont :

- initialisation d'un onglet uniquement à sa première ouverture;
- cache des résultats filtrés et triés pendant le défilement;
- invalidation automatique du cache lorsque les filtres changent;
- rendu parallèle des 100 résultats visibles tout en conservant leur ordre;
- cache de la liste des sources tant que les packs sélectionnés ne changent;
- écran de chargement et compteur de résultats.

Ces changements réduisent le travail répété lorsque des compendiums comme
`feats` et `species` contiennent plusieurs milliers de documents.

## Migrations

`MigrationBase` fournit des gestionnaires asynchrones vides à toutes les
migrations. Auparavant, ces fonctions vides étaient tout de même exécutées pour
chaque Actor, Item embarqué, Journal, Macro, RollTable, User et Token.

Le moteur :

- détecte maintenant uniquement les gestionnaires réellement remplacés;
- évite les parcours de collections qui ne sont pas concernés;
- continue de migrer les Actors, Items embarqués et acteurs synthétiques
  lorsqu'une migration l'exige;
- ne parcourt les tokens que pour une migration de Token ou de données
  synthétiques;
- affiche une progression calculée sur le nombre réel de tokens;
- écrit dans la console un bilan incluant versions, documents traités,
  opérations rejetées et durée.

La migration reste séquentielle pour les écritures de Scene et de Token afin de
préserver l'ordre et la sécurité des données.

## Validations exécutées

- `npm run fg:validate-compendia`
- `npm run fg:test-required-modules`
- `npm run fg:validate-required-modules`
- `npm run fg:test-weather-replacement`
- `npm run fg:validate-weather-replacement`
- `npm run fg:validate-status-afflictions`
- `npm run fg:test-compendium-browser`
- `npm run fg:test-migrations`
- `npm run fg:validate-release-layout`
- vérification syntaxique Node des fichiers JavaScript modifiés
- compilation complète des 15 compendiums
- création et lecture de l'archive locale optimisée

Toutes ces validations se terminent sans erreur.

## Tests Foundry encore nécessaires

Avant publication :

1. Installer l'archive dans un monde de test léger.
2. Désactiver dans Forge l'option qui préfère le paquet Bazaar lorsqu'un
   système du même identifiant est trouvé.
3. Ouvrir successivement Features, Species, Moves et Items.
4. Vérifier recherche, filtres, tri et défilement jusqu'aux derniers résultats.
5. Ouvrir plusieurs documents depuis les résultats.
6. Tester un monde ne nécessitant aucune migration.
7. Tester une copie de monde nécessitant une migration et confirmer la
   progression des Actors, Items et Tokens.
8. Vérifier dans la console le bilan `PTU System | Migration phase completed`.
9. Confirmer que les images `static/images` et les anciens
   `images/item_icons` sont accessibles.

Le monde principal ne doit pas servir au premier essai de cette release.
