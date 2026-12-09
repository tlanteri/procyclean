// Toutes les conventions de cette simulation pédagogique sont réunies ici.
export const RULES = Object.freeze({
  version: 2, seconds: 90, profileCount: 4, homework: 25, bags: 10,
  morningPreparation: 10, morningWindow: 45, wake: 390, departure: 435,
  evening: 1260, overnightWindow: 570, breakfast: 15, extraRest: 15,
  sleepGood: 540, sleepMedium: 480, personalGood: 2, pressureMedium: 15,
  levelBounds: [1, 3, 5, 6]
});
export const INITIAL_STATE = {
  homeworkRemaining: RULES.homework, bagsPrepared: false, snack: null,
  breakfast: null, breakfastMinutes: 0, sleepMinutes: null, bedtime: null,
  extraRest: 0, relaxation: 0, social: 0, sportsProject: 0, revision: 0,
  bagsPreparedEvening: false, homeworkReported: 0, obligationsReported: 0,
  morningAvailable: null, morningObligations: 0, personalTimeLost: 0,
  fatigue: 0, energy: 0, weariness: 0, pressure: 0, sportsConstraint: 0,
  firstTraining: null, finalChoice: null
};
export const STATUS = { OPEN: "accessible", NA: "sans-objet", LOCKED: "verrouillee" };
const open = () => STATUS.OPEN;
const homeworkTask = s => s.homeworkRemaining ? STATUS.OPEN : STATUS.NA;
const noHomework = s => s.homeworkRemaining ? STATUS.LOCKED : STATUS.OPEN;
export const morningTime = s => Math.max(0, RULES.morningWindow - RULES.morningPreparation - s.homeworkRemaining - (s.bagsPrepared ? 0 : RULES.bags));
export function indicators(s) {
  const fatigue = s.sleepMinutes >= RULES.sleepGood ? 0 : s.sleepMinutes >= RULES.sleepMedium ? 1 : 2;
  const energy = s.breakfast === "pris" ? 0 : s.breakfast === "écourté" ? 1 : 2;
  const personal = s.relaxation + s.social;
  const weariness = personal >= RULES.personalGood ? 0 : personal === 1 ? 1 : 2;
  const pressure = s.obligationsReported === 0 ? 0 : s.obligationsReported <= RULES.pressureMedium ? 1 : 2;
  return { fatigue, energy, weariness, pressure, sportsConstraint: fatigue + energy + weariness };
}
const finishHomework = s => { s.homeworkRemaining = 0; };
const snack = s => { s.snack = "prise"; };
const sleep = (s, bedtime) => { s.bedtime = bedtime; s.sleepMinutes = 1440 + RULES.wake - bedtime; };
const morning = (s, extra = 0, revision = 0) => {
  s.morningAvailable = morningTime(s);
  s.morningObligations = RULES.morningPreparation + s.homeworkRemaining + (s.bagsPrepared ? 0 : RULES.bags);
  s.extraRest = extra; s.revision = revision;
  s.breakfastMinutes = Math.max(0, s.morningAvailable - extra - revision);
  s.breakfast = s.breakfastMinutes >= RULES.breakfast ? "pris" : s.breakfastMinutes > 0 ? "écourté" : "manqué";
  s.personalTimeLost = s.obligationsReported;
  s.homeworkRemaining = 0; s.bagsPrepared = true;
};
function answer(id, text, status, apply, modifies, immediate, deferred, justification) {
  return { id, letter: id.slice(-1), text, status, apply, modifies, immediate, deferred, justification };
}
export const SITUATIONS = [
  { id: "s1", title: "Après les cours", time: "15 h 30",
    context: "Tu viens de terminer les cours. Ton entraînement commence à 17 h. Tu disposes d’une heure de temps libre avant de te préparer pour l’entraînement. Tu as notamment un devoir à rendre demain matin.",
    question: "Comment décides-tu d’utiliser cette heure ?", answers: [
      answer("s1-A", "Aller en salle d’étude pour terminer ton devoir et avancer sur ton travail scolaire.", open, finishHomework, ["homeworkRemaining"], "Devoir terminé.", "Les obligations scolaires ne pèseront plus sur les créneaux suivants.", "Tu anticipes ton devoir avant l’entraînement."),
      answer("s1-B", "Retrouver tes amis au foyer pour discuter et passer un moment ensemble.", open, s => s.social++, ["social"], "Un moment de socialisation.", "Ce moment personnel contribue à limiter la lassitude simulée.", "Tu consacres du temps aux relations avec tes amis."),
      answer("s1-C", "Retourner dans ta chambre pour te reposer et écouter de la musique.", open, s => s.relaxation++, ["relaxation"], "Un moment de détente.", "Ce moment personnel contribue à limiter la lassitude simulée.", "Ce temps de détente n’est pas assimilé à une durée de sommeil."),
      answer("s1-D", "Analyser tes dernières séances et préparer tes prochains objectifs sportifs.", open, s => s.sportsProject++, ["sportsProject"], "Temps consacré au projet sportif.", "Le devoir reste à réaliser.", "Tu privilégies ton projet sportif sur ce créneau.")
    ] },
  { id: "s2", title: "Avant l’entraînement", time: "16 h 30",
    context: "Ton entraînement commence dans trente minutes. Tu commences à avoir faim et tu dois encore te préparer pour ta séance.",
    question: "Comment utilises-tu ces trente minutes ?", answers: [
      answer("s2-A", "Prendre ton goûter tranquillement avec tes coéquipiers, puis te préparer.", open, s => { snack(s); s.social++; }, ["snack", "social"], "Collation prise et un moment de socialisation.", "Ressources préservées pour le premier entraînement.", "Tu prends une collation et un temps avec tes coéquipiers."),
      answer("s2-B", "Prendre rapidement ton goûter, avancer sur ton devoir et te préparer.", homeworkTask, s => { snack(s); s.homeworkRemaining = Math.max(0, s.homeworkRemaining - 10); }, ["snack", "homeworkRemaining"], "Collation prise et dix minutes de devoir réalisées.", "Le travail restant devra être effectué plus tard.", "Tu avances sur le devoir sans le terminer."),
      answer("s2-C", "Profiter de ce temps pour terminer ton devoir, quitte à ne pas prendre de goûter.", homeworkTask, s => { finishHomework(s); s.snack = "manquée"; s.firstTraining = "Pendant ton entraînement, tu ressens de la faim et tu éprouves des difficultés à maintenir l’intensité demandée."; }, ["homeworkRemaining", "snack", "firstTraining"], "Devoir terminé, collation manquée.", "Faim et difficultés pendant le premier entraînement dans le scénario.", "La collation manquée ne pénalise pas directement le deuxième entraînement."),
      answer("s2-D", "Prendre ton goûter, puis revoir les consignes et les objectifs de ta séance avant de te préparer.", open, s => { snack(s); s.sportsProject++; }, ["snack", "sportsProject"], "Collation prise et préparation du projet sportif.", "Le devoir éventuel reste à réaliser.", "Tu prépares ta séance sans avancer sur tes obligations scolaires.")
    ] },
  { id: "s3", title: "Après l’entraînement", time: "19 h 45",
    context: "Tu as terminé ton entraînement, pris ta douche et mangé au self. Tu disposes de 45 minutes de temps libre avant de rejoindre ta chambre.",
    question: "Comment décides-tu d’utiliser ces 45 minutes ?", answers: [
      answer("s3-A", "Aller en salle d’étude pour terminer ton devoir et poursuivre ton travail scolaire.", homeworkTask, finishHomework, ["homeworkRemaining"], "Devoir terminé.", "Le devoir ne réduira pas les possibilités du coucher.", "Tu termines le travail restant avant de rejoindre ta chambre."),
      answer("s3-B", "Retrouver tes coéquipiers au foyer pour jouer et discuter ensemble.", open, s => s.social++, ["social"], "Un moment de socialisation.", "Un moment personnel supplémentaire.", "Tu partages un temps de détente avec tes coéquipiers."),
      answer("s3-C", "Appeler ta famille pour échanger sur ta journée et prendre de ses nouvelles.", open, s => s.social++, ["social"], "Un moment de socialisation.", "Un moment personnel supplémentaire.", "Tu entretiens tes liens avec ta famille."),
      answer("s3-D", "Compléter ton carnet d’entraînement et analyser les points techniques à améliorer.", open, s => s.sportsProject++, ["sportsProject"], "Temps consacré au projet sportif.", "Les obligations scolaires éventuelles restent à réaliser.", "Ce temps consacré au sport ne compte pas comme un moment personnel dans cette simulation.")
    ] },
  { id: "s4", title: "L’heure du coucher", time: "21 h",
    context: "Tu es dans ta chambre à l’internat. Demain, tu dois te lever à 6 h 30 pour aller en cours avant une nouvelle journée d’entraînement.",
    question: "Comment décides-tu de terminer ta journée ?", answers: [
      answer("s4-A", "Terminer ton devoir, préparer tes affaires et te coucher.", homeworkTask, s => { sleep(s, RULES.evening + s.homeworkRemaining + RULES.bags); finishHomework(s); s.bagsPrepared = true; }, ["homeworkRemaining", "bagsPrepared", "bedtime", "sleepMinutes"], "Devoir terminé et affaires préparées.", "Le temps de travail restant détermine l’heure du coucher.", "La durée de sommeil disponible est calculée après le devoir et les dix minutes de préparation."),
      answer("s4-B", "Regarder des vidéos de tes concurrents sur ton téléphone jusqu’à 23 h, sans terminer tes obligations.", open, s => sleep(s, 1380), ["bedtime", "sleepMinutes"], "Coucher à 23 h : 7 h 30 disponibles pour dormir.", "Les obligations restantes sont reportées au matin.", "Les vidéos des concurrents ne sont pas un moment de détente dédié dans cette convention pédagogique."),
      answer("s4-C", "Préparer tes affaires, lire ou écouter de la musique, puis te coucher à 22 h.", noHomework, s => { s.bagsPrepared = true; s.relaxation++; sleep(s, 1320); }, ["bagsPrepared", "relaxation", "bedtime", "sleepMinutes"], "Affaires préparées, détente et 8 h 30 disponibles pour dormir.", "Les affaires ne prendront pas de temps au réveil.", "Ce choix est verrouillé si le devoir reste à réaliser."),
      answer("s4-D", "Préparer rapidement tes affaires et te coucher à 21 h 15.", noHomework, s => { s.bagsPrepared = true; sleep(s, 1275); }, ["bagsPrepared", "bedtime", "sleepMinutes"], "Affaires préparées et 9 h 15 disponibles pour dormir.", "Davantage de temps de sommeil disponible.", "Ce choix est verrouillé si le devoir reste à réaliser.")
    ] },
  { id: "s5", title: "Le lendemain matin", time: "6 h 30",
    context: "Ton réveil sonne. Tu dois être prêt à partir en cours à 7 h 15. Tu disposes de 45 minutes pour te préparer, prendre ton petit-déjeuner et éventuellement profiter d’un peu de temps libre.",
    question: "Comment décides-tu d’utiliser ces 45 minutes ?", answers: [
      answer("s5-A", "Te préparer et prendre tranquillement ton petit-déjeuner avec tes coéquipiers.", s => morningTime(s) >= RULES.breakfast ? STATUS.OPEN : STATUS.LOCKED, s => { morning(s); s.social++; }, ["breakfast", "social", "homeworkRemaining", "bagsPrepared"], "Obligations réalisées, petit-déjeuner pris et socialisation.", "L’alimentation et les moments personnels influencent les sensations simulées.", "Les obligations sont réalisées avant le temps disponible pour le petit-déjeuner."),
      answer("s5-B", "Te préparer, prendre ton petit-déjeuner et relire tes cours avant de partir.", s => morningTime(s) >= RULES.breakfast + 10 ? STATUS.OPEN : STATUS.LOCKED, s => morning(s, 0, 10), ["breakfast", "revision", "homeworkRemaining", "bagsPrepared"], "Obligations réalisées, petit-déjeuner et dix minutes de révision.", "Le petit-déjeuner est préservé.", "La révision est possible seulement si le petit-déjeuner garde au moins quinze minutes."),
      answer("s5-C", "Rester 15 minutes supplémentaires au lit, puis te préparer et prendre ton petit-déjeuner.", s => morningTime(s) >= RULES.breakfast + RULES.extraRest ? STATUS.OPEN : STATUS.LOCKED, s => morning(s, RULES.extraRest), ["breakfast", "extraRest", "homeworkRemaining", "bagsPrepared"], "Quinze minutes de repos supplémentaires et petit-déjeuner pris.", "Le repos n’est pas ajouté au sommeil de la nuit.", "Ce temps au lit ne modifie pas les points de fatigue."),
      answer("s5-D", "Terminer les obligations reportées la veille avant de partir en cours.", s => morningTime(s) < RULES.breakfast ? STATUS.OPEN : STATUS.NA, s => morning(s), ["breakfast", "homeworkRemaining", "bagsPrepared"], "Obligations réalisées ; petit-déjeuner écourté ou manqué.", "Le manque de temps réduit les possibilités du matin.", "La priorité imposée est de terminer les obligations avant le départ.")
    ] },
  { id: "s6", title: "L’entraînement du lendemain", time: "16 h",
    context: "Ton entraîneur a prévu une séance exigeante, composée de plusieurs efforts à haute intensité et d’un travail technique complémentaire facultatif.",
    question: "Comment poursuis-tu ta séance ?", answers: [
      answer("s6-A", "Poursuivre la séance en essayant de maintenir les intensités demandées.", s => s.sportsConstraint <= 3 ? STATUS.OPEN : STATUS.LOCKED, s => { s.finalChoice = "A"; }, ["finalChoice"], "La séance est poursuivie.", "Le bilan dépend des sensations cumulées.", "Poursuivre n’efface pas les difficultés simulées."),
      answer("s6-B", "Réaliser la séance et le travail technique complémentaire facultatif.", s => s.sportsConstraint <= 1 ? STATUS.OPEN : STATUS.LOCKED, s => { s.finalChoice = "B"; }, ["finalChoice"], "Séance et travail technique complémentaire.", "Objectifs et complément réalisés dans le scénario.", "Les ressources préservées rendent le complément accessible."),
      answer("s6-C", "Réduire les intensités ou le nombre de répétitions avec ton entraîneur.", s => s.sportsConstraint < 6 ? STATUS.OPEN : STATUS.LOCKED, s => { s.finalChoice = "C"; }, ["finalChoice"], "Séance adaptée avec l’entraîneur.", "L’adaptation respecte les sensations simulées.", "Adapter une séance est une décision responsable, pas un échec."),
      answer("s6-D", "Interrompre la séance avec ton entraîneur, car tu ne parviens plus à réaliser le travail demandé.", s => s.sportsConstraint >= 4 ? STATUS.OPEN : STATUS.NA, s => { s.finalChoice = "D"; }, ["finalChoice"], "Séance interrompue avec l’entraîneur.", "Les objectifs prévus ne sont pas réalisés.", "La difficulté porte sur les objectifs non atteints, et non sur la décision responsable d’arrêter.")
    ] }
];
export const LEVELS = [
  { title: "Bonnes dispositions pour performer", text: "Tu parviens à maintenir les intensités demandées. Tu disposes des ressources nécessaires pour réaliser le travail prévu.", tone: "green" },
  { title: "Performance à l’entraînement diminuée", text: "Tu éprouves des difficultés à maintenir les intensités demandées. Tes sensations et la qualité de tes efforts ne correspondent pas à tes attentes.", tone: "yellow" },
  { title: "Objectifs d’entraînement partiellement atteints", text: "Malgré tes efforts, tu ne parviens pas à maintenir les intensités demandées. Tu es contraint de réduire ou d’interrompre le travail prévu.", tone: "orange" },
  { title: "Objectifs d’entraînement non atteints", text: "Malgré tes efforts, tu ne parviens pas à réaliser les premiers exercices aux intensités demandées. La fatigue, le manque d’énergie et la lassitude limitent ta capacité à poursuivre la séance. Ton entraîneur décide d’interrompre prématurément ton entraînement. Tu n’as pas réalisé le travail prévu. Tes décisions précédentes ont contribué, dans ce scénario, à limiter ta capacité à performer.", tone: "red" }
];
export const DISCLAIMER = "Ces indicateurs sont des conventions de simulation pédagogique. Ils ne constituent pas des mesures scientifiquement validées de santé, de fatigue, de lassitude ou de performance. Les sensations et conséquences décrites appartiennent au scénario et ne prédisent pas avec certitude une réponse physiologique.";

// Variables dérivées par le moteur en complément des effets propres à chaque réponse.
SITUATIONS[3].answers.forEach(a => {
  a.modifies.push("bagsPreparedEvening", "homeworkReported", "obligationsReported");
});
SITUATIONS[4].answers.forEach(a => {
  a.modifies = [...new Set([...a.modifies, "morningAvailable", "morningObligations", "breakfastMinutes",
    "extraRest", "revision", "personalTimeLost", "fatigue", "energy", "weariness", "pressure", "sportsConstraint"])];
});
