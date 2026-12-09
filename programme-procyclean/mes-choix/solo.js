import { RULES, SITUATIONS } from './config.js';
import { replay, decide } from './engine.js';
import { renderSituation, renderDashboard, renderConclusion } from './view.js';
const key = `procyclean:mes-choix:solo:v${RULES.version}`;
let decisions = {};
const content = document.querySelector('#content'), notice = document.querySelector('#notice');
try {
  const saved = JSON.parse(localStorage.getItem(key) || '{}');
  const result = replay(saved);
  if (result.history.length !== Object.keys(saved).length) throw new Error('Parcours incomplet');
  decisions = saved;
} catch { notice.textContent = 'La sauvegarde précédente ne peut pas être restaurée. Un nouveau parcours commence.'; }
function render() {
  const { state, history } = replay(decisions);
  document.querySelector('#progress').textContent = history.length === 6 ? 'Parcours terminé' : `Situation ${history.length + 1} sur 6`;
  if (history.length === SITUATIONS.length) {
    renderDashboard(content, state, history, 'Mon bilan', { onContinue: () => {
      renderConclusion(content, { onFinish: () => {
        localStorage.removeItem(key); decisions = {};
        location.replace('../mes-choix.html');
      } }); content.scrollIntoView({ block: 'start' });
    } }); return;
  }
  renderSituation(content, history.length, state, { solo: true, onSubmit: async answerId => {
    decide(state, history.length, answerId);
    decisions[SITUATIONS[history.length].id] = { answerId };
    try { localStorage.setItem(key, JSON.stringify(decisions)); } catch { notice.textContent = 'La sauvegarde est indisponible. Garde cette page ouverte pour terminer.'; }
    render(); const title = content.querySelector('h2'); title.tabIndex = -1; title.focus();
  } });
}
document.querySelector('#restart').onclick = () => {
  if (Object.keys(decisions).length && !confirm('Recommencer et effacer les décisions de ce parcours ?')) return;
  decisions = {}; try { localStorage.removeItem(key); } catch { }
  notice.textContent = ''; render();
};
render();
