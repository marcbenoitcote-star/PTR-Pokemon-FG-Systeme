# Modules requis par Pokemon FG

Pokemon FG délègue quatre fonctions à des modules séparés et maintenus dans les
dépôts Pokemon FG. Ils sont déclarés comme dépendances obligatoires dans
`system.json`.

| Module | Version minimale | Responsabilité |
| --- | ---: | --- |
| `ptr1e-weather-atmosphere` | `0.1.6` | Weather, atmosphère et effets de scène |
| `ptr1e-runic-tab` | `0.2.0` | Onglet Runic et équipement enchanté des Trainers |
| `ptr1e-ap-charges` | `0.4.4` | Affichage AP, Bind/Drain/Temp AP et charges Scene/Daily |
| `ptr1e-status-afflictions` | `0.3.14` | Afflictions, Boss, blessures temporaires, Nonlethal Hit, Strikes et Stage Counter |

## Installation

Foundry utilise les relations `requires` du manifeste système pour signaler et
installer les dépendances manquantes. Les manifestes peuvent aussi être
installés manuellement :

- `https://github.com/marcbenoitcote-star/ptr1e-weather-atmosphere/releases/latest/download/module.json`
- `https://github.com/marcbenoitcote-star/ptr1e-runic-tab/releases/latest/download/module.json`
- `https://github.com/marcbenoitcote-star/ptr1e-ap-charges/releases/latest/download/module.json`
- `https://github.com/marcbenoitcote-star/ptr1e-status-afflictions/releases/latest/download/module.json`

Après l'installation, les quatre modules doivent être activés dans le monde.
Pokemon FG contrôle leur version et leur API au chargement. Le MJ reçoit une
alerte permanente si un module est absent, inactif, trop ancien ou incompatible.
Le résultat détaillé est aussi disponible dans :

```js
game.ptu.integrations
```

## Intégration Runic

Runic ajoute un onglet à la fiche Trainer et des champs aux Items de catégorie
Rune. Aucune donnée Runic n'est ajoutée au schéma natif PTR1e :

```text
flags.ptr1e-runic-tab.runic
flags.ptr1e-runic-tab.*
```

Cette isolation évite les collisions avec les migrations du système. Le module
reste responsable du rendu de l'onglet, du calcul des RE Slots, de l'affectation
des Runes et du nettoyage des références supprimées.

## Intégration AP Charges

AP Charges conserve `system.ap.value`, `system.ap.max`, `system.ap.bound` et
`system.ap.drained` comme ressources PTR1e de référence. Il ajoute son état
manuel et ses charges dans :

```text
flags.ptr1e-ap-charges.actorApState
flags.ptr1e-ap-charges.actorItemApStates
flags.ptr1e-ap-charges.chargeState
```

Le module reconnaît les Rule Elements `ActionPoint` natifs et ajoute les clés
`PTUCharge` et `TemporaryAPBonus`. Il enveloppe aussi l'utilisation des Items et
Moves pour consommer leurs charges. Le système ne reproduit pas cette logique,
afin d'éviter une double dépense d'AP ou de charge.

## Intégration Status Afflictions

Status Afflictions remplace à l'exécution le flux de création et de traitement
des 19 afflictions qu'il gère. Les fichiers natifs PTR restent présents : ils
servent encore aux autres statuts, au modèle de document Condition et de filet
de sécurité si le module ne peut pas démarrer. Il ne faut donc pas supprimer
les définitions natives du système.

Le module conserve ses données dans ses propres flags et expose son API sous
`game.ptrStatus`. Pokemon FG vérifie l'ensemble de cette API au chargement,
y compris les blessures temporaires, Nonlethal Hit et Stage Counter. La
répartition exacte et les essais propres aux statuts sont documentés dans
[`FG-STATUS-AFFLICTIONS-INTEGRATION.md`](FG-STATUS-AFFLICTIONS-INTEGRATION.md).

## Politique de mise à jour

Une nouvelle release d'un module n'augmente pas automatiquement la version
minimale acceptée par Pokemon FG. Avant de modifier cette version :

1. comparer le nouveau tag à la version actuellement validée;
2. vérifier les changements d'API, de hooks, de flags et de schéma;
3. tester la nouvelle release dans une copie du monde;
4. retenir les corrections utiles et refuser ou adapter les régressions;
5. mettre à jour `system.json`, les tests et ce document dans le même commit.

Cette règle permet de profiter des corrections des modules sans rendre une
mise à jour non vérifiée obligatoire.

## Vérifications dans Foundry

- Installer Pokemon FG dans un environnement où les quatre modules sont absents
  et vérifier que Foundry signale les dépendances.
- Activer les quatre modules, recharger le monde et vérifier l'absence d'alerte
  Pokemon FG.
- Vérifier que `game.ptu.integrations` marque les quatre modules `active: true`.
- Ouvrir une fiche Trainer compacte et vérifier que l'onglet Runic apparaît une
  seule fois entre Moves et Contests.
- Ajouter plusieurs armes Runic, changer leur orientation et vérifier que les
  RE Slots et les quantités de Runes restent indépendants.
- Supprimer une Rune ou un équipement et vérifier le nettoyage des références.
- Vérifier que la jauge AP native est remplacée par la jauge segmentée, sans
  modifier arbitrairement `system.ap.value`.
- Tester un bonus puis un malus `TemporaryAPBonus`.
- Tester `Bind 2 AP`, `Drain 1 AP` et un Rule Element natif `ActionPoint`.
- Utiliser une Feature `Scene x2` et vérifier une seule consommation par usage.
- Utiliser un Move Pokémon chargé depuis la fiche et depuis le chat.
- Vérifier les remises à zéro Scene, Daily et New Day.
- Refaire les tests AP avec un joueur propriétaire et avec le MJ.
- Vérifier que le dossier `PTR Status Afflictions` est créé et que le Token HUD
  utilise les afflictions du module.
- Tester une affliction normale et sa variante de Boss, puis les compteurs
  Temporary Injuries, Nonlethal Hit et Stage Counter.
- Désactiver chaque module séparément et vérifier que l'alerte indique
  précisément la dépendance concernée.
