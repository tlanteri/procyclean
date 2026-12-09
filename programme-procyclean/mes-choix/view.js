import { SITUATIONS, STATUS } from "./config.js";
import { options, sensations } from "./engine.js";
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
export function renderSituation(container, index, state, { solo = false, onSubmit, disabled = false } = {}) {
  const situation = SITUATIONS[index]; container.replaceChildren();
  container.append(el("p", `Situation ${index + 1} / 6 · ${situation.time}`, "eyebrow"), el("h2", situation.title));
  if (solo) container.append(el("p", situation.context, "context"));
  if (index === 5) container.append(el("p", sensations(state), "sensations"));
  container.append(el("h3", situation.question));
  const form = el("form"), fieldset = el("fieldset"), grid = el("div", undefined, "answers");
  fieldset.append(el("legend", "Choisis une réponse"));
  options(state, index).forEach((a, i) => {
    const accessible = a.availability === STATUS.OPEN;
    const label = el("label", undefined, `answer answer-${i + 1}${accessible ? "" : " unavailable"}`);
    const input = el("input"); input.type = "radio"; input.name = "choice"; input.value = a.id; input.required = true; input.disabled = disabled || !accessible;
    const content = el("span"), copy = el("span"); copy.append(el("span", a.text));
    if (!accessible) copy.append(el("small", a.availability === STATUS.NA ? "Sans objet" : "Verrouillée", "availability"));
    content.append(el("strong", a.letter), copy); label.append(input, content); grid.append(label);
  });
  fieldset.append(grid); form.append(fieldset);
  const button = el("button", "Valider ma décision"); button.type = "submit"; button.disabled = true;
  const notice = el("p"); notice.setAttribute("role", "status"); form.append(button, notice);
  form.onchange = () => { button.disabled = disabled || !form.querySelector("input:checked"); };
  form.onsubmit = async event => {
    event.preventDefault(); const input = form.querySelector("input:checked"); if (!input || input.disabled) return;
    button.disabled = true;
    try { await onSubmit(input.value); } catch (error) { notice.textContent = error.message || "Réessaie : décision non enregistrée."; button.disabled = false; }
  };
  container.append(form);
}
export { renderDashboard, renderComparison, renderConclusion } from "./restitution.js";
