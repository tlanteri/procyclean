# Produit mystère — Programme Pro-Cyclean, séance 2

Version distincte des activités autonomes, limitée à trois étapes :

1. Évaluer le besoin de Sami, avant de chercher un complément.
2. Examiner la composition, la provenance et les normes du produit, avec la publicité, l’étiquette et la loupe existantes.
3. Prendre une décision, puis consulter la correction des trois observations et les réflexes liés à la responsabilité objective.

Aucun classement ni autre indice à traiter. Les corrections de l’enquête ne sont affichées qu’après validation de la décision.

Le lanceur `../produit-mystere.html` propose le solo, la création éducateur et la saisie du code. Les séances utilisent l’identifiant propre `programme-produit-mystere` : elles ne sont pas confondues avec celles de l’activité autonome. Les participants rejoignent depuis ce lanceur du Programme.

Les pages de `../groupe/` reprennent le fonctionnement collaboratif existant : regroupement, confirmation de présence, téléphone commun, suivi des réponses, pause, reprise et mise en commun. Le catalogue et la route du parcours sont propres au Programme. Le pont de synchronisation, les règles de regroupement et les styles partagés sont utilisés en lecture seule. La reprise conserve la réponse au besoin et les trois observations.

## Vérification

- `tests/index.html` : 22 assertions sur les trois étapes, les trois thèmes, la décision obligatoire, la correction, la loupe, le mobile, les routes et la reprise.
- `tests/collective.html` : regroupement de deux participants, téléphone commun, lancement de la bonne version, pause, reprise, correction partagée et clôture (6 assertions et vérifications de transitions).

Tests exécutés dans Edge headless avec accès aux fichiers locaux. Le transport Firebase du test collectif est simulé : aucune donnée de production n’est écrite. Les règles Firebase déployées et une séance réelle sur plusieurs téléphones ne sont pas validées par ces tests.
