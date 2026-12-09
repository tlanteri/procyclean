# Mes choix et leurs conséquences — six situations

Cette activité de la séance 2 du Programme pro-Cyclean possède un moteur commun
au solo et au collectif. Aucun autre parcours pédagogique n'est modifié.

## Fichiers

- `config.js` : six situations, 24 réponses identifiées, conditions, conséquences
  immédiates et différées, variables modifiées, justifications et seuils.
- `engine.js` : état indépendant, validation, rejeu déterministe, classement des
  décisions, sensations et résultats.
- `view.js` : quatre réponses colorées et exports de la restitution.
- `restitution.js` : bilan personnalisé (performance, quatre repères simples,
  décisions aidantes et pénalisantes), comparaison synthétique et conclusion commune.
- `solo.html`, `solo.js` : progression autonome, sauvegarde locale versionnée,
  reprise et recommencement.
- `participant.html`, `educateur.html`, `collaborative.js` : écrans collectifs,
  authentification, synchronisation Firebase et pilotage.
- `session-engine.js` : transitions transactionnelles pures, testables sans réseau.
- `firebase-config.js` : configuration publique du projet Firebase existant.
- `style.css` : identité graphique existante, états verrouillés, bilans adaptés
  aux petits écrans et animations respectant la réduction des mouvements.
- `app.js` : point d'entrée de compatibilité historique.

## Conventions de calcul

Les données de chaque profil sont reconstruites à partir de ses décisions :
aucun état calculé n'est partagé entre profils. Une réponse sans objet ne
constitue pas une contrainte. Une réponse verrouillée demeure visible.

Au matin, les obligations sont réalisées avant le temps disponible, même pour
la réponse A ou B. La révision B utilise dix minutes, le repos C quinze minutes.
La pression temporelle compte les obligations reportées (devoir et affaires),
sans compter les dix minutes de préparation personnelle communes à tous.
Le temps pris sur les activités personnelles et les comportements de santé
correspond à ces obligations reportées, sans les compter deux fois.

Le compteur alimentaire suit les deux prises qui font l'objet d'une décision :
collation et petit-déjeuner. Un petit-déjeuner écourté compte comme une prise
réalisée, avec son statut distinct. Le dîner au self est commun à tous et exclu.
Le repos matinal n'est pas ajouté à la durée disponible pour dormir.

Les vidéos des concurrents ne sont pas un moment de détente dédié. Les seuils
de fatigue, d'énergie, de lassitude et de performance sont des conventions
pédagogiques, pas des mesures de santé ni des prédictions physiologiques.
L'indice sportif numérique n'est jamais présenté dans l'interface.

## Collectif

Créer une **nouvelle séance** depuis l'accès éducateur puis ouvrir son tableau
de bord. La version `decisionVersion: 2` est initialisée uniquement par son
propriétaire. Les séances anciennes déjà engagées ne sont pas converties.

Quatre profils, une identité Firebase anonyme par profil, un seul profil par
identité. Les réservations et validations utilisent des transactions sur la
séance. Web Locks empêche l'ouverture simultanée de la même connexion dans
plusieurs onglets sur les navigateurs qui le prennent en charge.

L'animateur présente les situations sur son PowerPoint (aucun PowerPoint n'est
généré par cette activité). Les quatre profils doivent être réservés pour
commencer. Chaque situation attend un lancement manuel. L'échéance commune
est calculée sur l'heure corrigée par `.info/serverTimeOffset`.

Une décision n'est enregistrée qu'après validation, avant l'échéance, et si elle
est accessible. À expiration, aucune décision n'est inventée ou déduite d'un
simple choix non validé. L'animateur peut rouvrir 90 secondes pour les profils
sans réponse ; les réponses déjà enregistrées restent verrouillées. La suite
est impossible tant qu'un profil n'a pas répondu.

Les participants n'ont aucun compteur pendant la sélection. Après six décisions,
les profils affichent leur bilan, l'animateur dispose du tableau comparatif et
peut explorer chaque profil, situation ou conséquence.

## Validation automatique

Les tests explorent tous les parcours autorisés, avec un oracle indépendant
recalculant les durées, l'alimentation, les moments personnels et les indicateurs
à partir des lettres choisies.

Résultats des règles v2 :

| Niveau de contrainte sportive | Parcours complets |
|---|---:|
| 0–1 : bonnes dispositions | 582 |
| 2–3 : difficultés modérées | 158 |
| 4–5 : difficultés importantes | 52 |
| 6 : interruption imposée | 1 |
| **Total** | **793** |

53 parcours contiennent au moins une décision imposée, soit 54 décisions
imposées au total. Les trois parcours demandés sont testés explicitement.

Pages de test :

- `tests/index.html` : parcours exhaustifs, oracle, invariants, transactions,
  horloges corrigées, réponses indisponibles, classification et composants du bilan.
- `tests/solo.test.html` : six situations, reprise après rechargement, bilan,
  recommencement et absence de débordement à 390 px.
- `tests/collaborative.test.html` : animateur et quatre participants dans des
  iframes, cinquième connexion refusée, six lancements, expiration, réouverture,
  conservation des réponses, bilans et sélection d'un profil.

Lancer `tests/run.ps1` sous Windows avec Edge installé. Le transport Firebase et
les verrous sont simulés dans le test collectif ; aucun appel n'est envoyé à la
base réelle. Les règles Firebase déployées et une séance réelle sur plusieurs
téléphones restent à vérifier séparément. Les tests ne valident pas ces règles.

Dernière exécution locale : 16 791 assertions moteur/composants, 24 assertions
solo et 47 assertions collectives (44 transactions simulées), toutes réussies.
Si PowerShell interdit les fichiers de script, le lanceur peut être exécuté
sans modifier sa politique :

```powershell
$testDirectory = Join-Path $PWD 'programme-procyclean/mes-choix/tests'
& ([scriptblock]::Create((Get-Content -Raw -Encoding utf8 (Join-Path $testDirectory 'run.ps1')))) -TestDirectory $testDirectory
```

## Restitution en deux pages

« Mon bilan » montre la performance, l’alimentation, le sommeil, le temps personnel
et la liberté de décision, sans score technique ni graphique. Chaque décision
pénalisante présente le choix, sa conséquence et une alternative disponible.
Une décision imposée n’est jamais présentée comme une erreur supplémentaire.

En solo, « Continuer » ouvre « Ce que je dois retenir ». En collectif, seul
l’animateur déclenche ce passage après le débriefing : le champ partagé
`conclusionShown` est enregistré par une transaction vérifiant le propriétaire
et l’état final de la séance. Les participants retrouvent la conclusion après
reconnexion. La conclusion est identique pour tous les parcours. Aucun changement
n’est apporté au moteur décisionnel ni à ses règles de calcul.
