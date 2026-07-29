# Remplacement de Weather & Global Effects

## Résultat

À partir de `4.4.3.37-fg.3`, Pokemon FG utilise
`ptr1e-weather-atmosphere` comme moteur Weather officiel. Le panneau intégré
« Weather & Global Effects » ne prépare plus de Rule Elements sur les Actors et
n'apparaît plus dans les contrôles de scène.

Le module requis est installé depuis :

```text
https://github.com/marcbenoitcote-star/ptr1e-weather-atmosphere/releases/latest/download/module.json
```

La version minimale déclarée est `0.1.6`.

## Répartition des responsabilités

Le système Pokemon FG :

- déclare le module comme dépendance requise dans `system.json`;
- utilise le contrôle commun des modules Pokemon FG pour vérifier son
  activation, sa version et son API;
- neutralise complètement l'ancien moteur intégré;
- archive les anciennes données globales sans essayer de les interpréter.

Le module `ptr1e-weather-atmosphere` :

- stocke Weather, Weather secondaire et Atmospheres sur chaque scène;
- synchronise ses Effects gérés sur les Actors concernés;
- applique les automatisations fiables et produit des rappels pour les règles
  qui nécessitent une décision de table;
- gère les Blessings, Double Team, résumés de round et effets de début ou fin
  de tour.

## Migration des anciennes données

L'ancien réglage de monde reste enregistré sous :

```text
ptu.weatherEffects
```

Au premier chargement par le MJ après la mise à jour :

1. les anciennes entrées sont copiées dans
   `ptu.legacyWeatherEffectsBackup`;
2. la copie est horodatée et conserve la version du système;
3. `ptu.weatherEffects` est vidé;
4. une notification permanente indique combien d'effets ont été archivés.

La sauvegarde doit réussir avant que le réglage original soit vidé. En cas
d'erreur, les anciennes données sont laissées en place et une notification
permanente demande au MJ de consulter la console.

Les anciens Effects ne sont pas convertis automatiquement. Un Effect arbitraire
du panneau legacy n'a pas forcément d'équivalent certain parmi les familles,
Tiers, Atmospheres et Blessings du nouveau moteur.

## Vérifications dans Foundry

- Installer et activer `ptr1e-weather-atmosphere` 0.1.6 ou supérieur.
- Confirmer que l'ancien bouton « Weather & Global Effects » a disparu.
- Confirmer que le bouton « PTR Weather & Atmosphere » du module est visible
  pour le MJ dans les contrôles Token.
- Ouvrir un monde contenant d'anciens `ptu.weatherEffects` et vérifier la
  notification d'archivage.
- Vérifier que `ptu.weatherEffects` est vide et que
  `ptu.legacyWeatherEffectsBackup.archives` contient les données originales.
- Appliquer un Weather principal et secondaire, puis une Atmosphere.
- Tester séparément les scopes Everyone, Players and Allies, Neutral et
  Opposition.
- Confirmer la création et la suppression des Effects marqués
  `flags.ptr1e-weather-atmosphere.managedEffect`.
- Tester un changement de scène, l'ajout et la suppression d'un Token, ainsi
  qu'un début et une fin de tour.
- Désactiver temporairement le module dans un monde de test et confirmer que
  l'alerte commune Pokemon FG identifie précisément la dépendance Weather.

La validation structurelle ne remplace pas ces essais dans un monde Foundry.
