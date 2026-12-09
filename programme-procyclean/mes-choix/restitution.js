import { summary, duration } from './engine.js';
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
const icon = value => { const n = el('span', value, 'bilan-icon'); n.setAttribute('aria-hidden', 'true'); return n; };

// Analyse de présentation uniquement : les règles et les décisions restent inchangées.
export function decisionFeedback(state, history) {
  const positives = [], penalties = [];
  const add = (record, consequence, alternative) => {
    if (record.classification === 'imposée') return;
    (alternative ? penalties : positives).push({ record, consequence, alternative });
  };
  history.forEach(r => {
    const id = r.answerId;
    if (id === 's2-C') add(r, 'Le goûter manqué a entraîné de la faim et des difficultés pendant le premier entraînement.', 'Prendre ton goûter et avancer sur ton devoir, puis le terminer après l’entraînement.');
    else if (id === 's4-B') add(r, `Le coucher tardif laisse 7 h 30 pour dormir. Les obligations reportées réduisent le temps du matin${state.breakfast !== 'pris' ? ' et écourtent ou empêchent le petit-déjeuner' : ''}.`, r.statuses['s4-D'] === 'accessible' ? 'Préparer tes affaires et te coucher à 21 h 15.' : 'Terminer ton devoir, préparer tes affaires et te coucher.');
    else if ((id === 's1-D' || id === 's3-D') && state.weariness > 0) add(r, 'Dans ce parcours, peu de temps reste pour la détente et les relations ; tu arrives à l’entraînement avec de la lassitude.', id === 's1-D' ? 'Garder ce créneau pour discuter avec tes amis ou écouter de la musique.' : 'Passer un moment avec tes coéquipiers ou appeler ta famille.');
    else if (id === 's1-A' || id === 's3-A') add(r, 'Tu as terminé ton devoir avant le coucher et conservé des possibilités pour la suite.');
    else if (id === 's4-A') add(r, 'Tu as terminé tes obligations le soir, ce qui préserve le temps du lendemain matin.');
    else if (id === 's4-D') add(r, 'Tes affaires sont prêtes et tu disposes de 9 h 15 pour dormir.');
    else if (id === 's4-C') add(r, 'Tu as préparé tes affaires et gardé un moment de détente, avec 8 h 30 disponibles pour dormir.');
    else if (id === 's2-A') add(r, 'Tu as préservé ton goûter et un moment avec tes coéquipiers.');
    else if (id === 's2-B' || id === 's2-D') add(r, 'Tu as pris ton goûter avant l’entraînement.');
    else if (['s1-B','s1-C','s3-B','s3-C'].includes(id)) add(r, 'Tu as préservé un moment personnel pour te détendre ou entretenir tes relations.');
    else if (id === 's6-C' || id === 's6-D') add(r, 'Tu as tenu compte de tes sensations avec ton entraîneur : adapter ou arrêter la séance est une décision responsable.');
  });
  return { positives, penalties };
}

export function renderDashboard(container, state, history, title = 'Mon bilan', { onContinue, waiting = false } = {}) {
  const data = summary(state, history), feedback = decisionFeedback(state, history);
  container.replaceChildren();
  container.append(el('p', '1 / 2 · Mon parcours', 'eyebrow'), el('h2', title));
  const performance = el('section', undefined, `bilan-performance ${data.performance.tone}`);
  performance.append(icon('🚴'), el('h3', data.performance.title), el('p', data.performance.text));
  if (state.firstTraining) performance.append(el('p', `Au premier entraînement : ${state.firstTraining}`));
  container.append(performance);
  const cards = [
    ['🍎', 'Alimentation', state.snack === 'prise' && state.breakfast === 'pris' ? 'Repas préservés' : 'Des besoins moins bien couverts', `Goûter ${state.snack} · Petit-déjeuner ${state.breakfast}.`],
    ['🌙', 'Sommeil', duration(state.sleepMinutes), ['Tu arrives reposé à l’entraînement.', 'Tu ressens un peu de fatigue.', 'Tu ressens une fatigue marquée.'][state.fatigue]],
    ['💬', 'Temps personnel', ['Équilibre préservé', 'Peu de temps pour toi', 'Pas de pause personnelle'][state.weariness], ['Tu as gardé des moments de détente ou de partage.', 'Un seul moment de détente ou de partage dans ton parcours.', 'Ton parcours ne réserve pas de moment à la détente ou aux relations.'][state.weariness]],
    ['🔓', 'Liberté de décision', data.imposed ? 'Des choix imposés' : data.constrained ? 'Des possibilités réduites' : 'Des possibilités préservées', data.imposed ? 'À certains moments, les décisions précédentes ne te laissaient plus d’alternative. Ce n’est pas une erreur supplémentaire.' : data.constrained ? 'Tes décisions précédentes ont limité certaines possibilités.' : 'Tu as conservé tes possibilités tout au long du parcours.']
  ];
  const grid = el('div', undefined, 'dashboard-grid bilan-indicators');
  cards.forEach(([symbol, label, value, detail]) => { const card = el('article', undefined, 'bilan-indicator'); card.append(icon(symbol), el('h3', label), el('strong', value), el('p', detail)); grid.append(card); });
  container.append(grid);
  if (feedback.positives.length) {
    const section = el('section', undefined, 'bilan-positive'); section.append(el('h3', 'Les décisions qui t’ont aidé'));
    const list = el('ul');
    // Trois exemples couvrant le début, le milieu et la fin du parcours.
    const items = feedback.positives.length <= 3 ? feedback.positives : [feedback.positives[0], feedback.positives[Math.floor(feedback.positives.length / 2)], feedback.positives.at(-1)];
    items.forEach(item => { const li = el('li'); li.append(el('strong', item.record.text), el('p', item.consequence)); list.append(li); }); section.append(list); container.append(section);
  }
  const section = el('section', undefined, 'bilan-lessons'); section.append(el('h3', 'Les décisions à reconsidérer'));
  feedback.penalties.forEach(({ record, consequence, alternative }) => {
    const card = el('article', undefined, 'decision-lesson'); card.dataset.situation = record.situation;
    [['Mon choix', record.text], ['Sa conséquence', consequence], ["Ce que j'aurais pu faire différemment", alternative]].forEach(([label, text]) => card.append(el('h4', label), el('p', text)));
    section.append(card);
  });
  if (!feedback.penalties.length) section.append(el('p', 'Pas de décision pénalisante majeure à relever dans ce parcours. Observe les habitudes qui ont préservé tes ressources.'));
  container.append(section, el('p', 'Ces conséquences appartiennent à une simulation pédagogique ; elles ne prédisent pas tes performances réelles.', 'simulation-note'));
  if (onContinue) { const button = el('button', 'Continuer', 'bilan-continue'); button.type = 'button'; button.onclick = onContinue; container.append(button); }
  if (waiting) container.append(el('p', 'Échangez sur vos bilans. L’animateur affichera la conclusion après le débriefing collectif.', 'bilan-waiting'));
}

export function renderConclusion(container, { onFinish, confirmation = 'Terminer l’activité ? Toutes les informations de ton parcours seront effacées. Tu reviendras à la page « Que souhaitez-vous faire ? ». Cette action est définitive.' } = {}) {
  container.replaceChildren();
  const page = el('section', undefined, 'conclusion-page');
  page.append(el('p', '2 / 2 · L’essentiel', 'eyebrow'), el('h2', 'Ce que je dois retenir'), el('p', 'Ta performance se construit aussi en dehors de l’entraînement.', 'conclusion-message'));
  const grid = el('div', undefined, 'conclusion-grid');
  [['📅', 'Anticiper ses obligations.', 'Préparer aujourd’hui pour garder des choix demain.'], ['🍎', 'Prendre en compte ses besoins alimentaires.', 'Garder du temps pour manger.'], ['🌙', 'Préserver son sommeil et sa récupération.', 'Préparer sa nuit autant que sa séance.'], ['💬', 'Préserver son équilibre psychologique et social.', 'Se détendre et garder du temps pour les autres.']].forEach(([symbol, title, text]) => { const card = el('article'); card.append(icon(symbol), el('h3', title), el('p', text)); grid.append(card); });
  page.append(grid, el('p', "Être responsable, c'est aussi anticiper les conséquences de ses décisions.", 'conclusion-message conclusion-responsibility'));
  if (onFinish) {
    const finish = el('button', 'Terminer l’activité', 'finish-activity'); finish.type = 'button';
    const notice = el('p'); notice.setAttribute('role', 'alert');
    finish.onclick = async () => {
      if (!confirm(confirmation)) return;
      finish.disabled = true; notice.textContent = '';
      try { await onFinish(); }
      catch { notice.textContent = 'Les données n’ont pas pu être effacées. Vérifie ta connexion et réessaie.'; finish.disabled = false; }
    };
    page.append(finish, notice);
  }
  container.append(page); const title = page.querySelector('h2'); title.tabIndex = -1; title.focus({ preventScroll: true });
}

export function renderComparison(container, profiles) {
  container.replaceChildren(); const grid = el('div', undefined, 'bilan-comparison');
  profiles.forEach(({ name, state, history }) => { const card = el('article'); card.append(el('h3', name), el('p', summary(state, history).performance.title)); grid.append(card); }); container.append(grid);
}
