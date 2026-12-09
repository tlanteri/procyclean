import { RULES, INITIAL_STATE, SITUATIONS, STATUS, LEVELS, indicators } from "./config.js";
export const initialState = () => ({ ...INITIAL_STATE });
export const options = (state, index) => SITUATIONS[index].answers.map(answer => ({ ...answer, availability: answer.status(state) }));
export function classification(answers) {
  const count = answers.filter(a => a.availability === STATUS.OPEN).length;
  const locked = answers.some(a => a.availability === STATUS.LOCKED);
  return locked && count === 1 ? "imposée" : locked ? "contrainte" : "libre";
}
export function decide(state, index, answerId) {
  const answers = options(state, index);
  const answer = answers.find(a => a.id === answerId);
  if (!answer || answer.availability !== STATUS.OPEN) throw new Error("Cette réponse n’est pas accessible.");
  const next = { ...state };
  answer.apply(next);
  if (index === 3) {
    next.bagsPreparedEvening = next.bagsPrepared;
    next.homeworkReported = next.homeworkRemaining;
    next.obligationsReported = next.homeworkRemaining + (next.bagsPrepared ? 0 : RULES.bags);
  }
  if (index >= 4) Object.assign(next, indicators(next));
  const changes = Object.fromEntries(Object.keys(next).filter(key => state[key] !== next[key]).map(key => [key, { before: state[key], after: next[key] }]));
  return { state: next, record: {
    situation: SITUATIONS[index].id, answerId, letter: answer.letter,
    text: answer.text, available: answers.filter(a => a.availability === STATUS.OPEN).length,
    classification: classification(answers), statuses: Object.fromEntries(answers.map(a => [a.id, a.availability])),
    changes, justification: answer.justification
  } };
}
export function replay(decisions = {}) {
  let state = initialState();
  const history = [];
  for (const [index, situation] of SITUATIONS.entries()) {
    const saved = decisions[situation.id];
    if (!saved) break;
    const result = decide(state, index, typeof saved === "string" ? saved : saved.answerId);
    state = result.state; history.push(result.record);
  }
  return { state, history };
}
export function level(state) { return RULES.levelBounds.findIndex(bound => state.sportsConstraint <= bound); }
export function sensations(state) {
  const parts = [
    ["Tu te sens reposé.", "Tu ressens un peu de fatigue.", "Tu ressens une fatigue marquée."][state.fatigue],
    ["Tu disposes d’énergie pour commencer.", "Tu ressens un manque d’énergie modéré.", "Tu ressens un manque d’énergie important."][state.energy],
    ["Tu abordes la séance avec de l’entrain.", "Tu ressens une certaine lassitude.", "Tu ressens une lassitude marquée."][state.weariness],
    ["Les premiers efforts se déroulent dans de bonnes dispositions.", "Tu éprouves des difficultés à maintenir les premières intensités.", "Les premiers efforts sont difficiles et les intensités demandées ne sont pas maintenues.", "Ton entraîneur constate que tu ne parviens plus à réaliser le travail demandé."][level(state)]
  ];
  return "Dans ce scénario : " + parts.join(" ");
}
export function performance(state) {
  const result = LEVELS[level(state)];
  const action = state.finalChoice === "B" ? "Tu as réalisé la séance et le travail technique complémentaire."
    : state.finalChoice === "C" ? "Tu as choisi d’adapter la séance avec ton entraîneur ; cette décision n’est pas un échec."
    : state.finalChoice === "A" ? "Tu as poursuivi et terminé la séance prévue."
    : "La séance a été interrompue avec ton entraîneur. L’interruption est une décision responsable.";
  return { ...result, text: result.text + " " + action };
}
export function summary(state, history) {
  return {
    foodIntakes: (state.snack === "prise" ? 1 : 0) + (state.breakfast !== "manqué" ? 1 : 0),
    personalMoments: state.relaxation + state.social,
    free: history.filter(x => x.classification === "libre").length,
    constrained: history.filter(x => x.classification === "contrainte").length,
    imposed: history.filter(x => x.classification === "imposée").length,
    possibilities: history.map(x => x.available), performance: performance(state)
  };
}
export function duration(minutes) {
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}
