import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { getDatabase, ref, get, onValue, runTransaction } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";
import { RULES, SITUATIONS } from "./config.js";
import { replay } from "./engine.js";
import { profileIds, allAnswered, remainingSeconds, reserveProfile, startRound, recordDecision, expireRound, reopenRound, nextRound } from "./session-engine.js";
import { renderSituation, renderDashboard, renderComparison, renderConclusion } from "./view.js";
const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getDatabase(app);
const $ = s => document.querySelector(s), educator = document.body.dataset.role === "educateur";
const code = (new URLSearchParams(location.search).get("session") || "").toUpperCase();
let user, session, connected = false, offset = 0, offsetReady = false, busy = false, renderKey = "", selectedProfile = profileIds[0], releaseTab;
const sessionRef = ref(db, `sessions/${code}`), now = () => Date.now() + offset;
const message = text => { $("#notice").textContent = text; };
const stops = [];
$("#session-code").textContent = code;
function ownProfile() { return Object.entries(session?.profiles || {}).find(([, p]) => p.uid === user?.uid); }
async function transaction(transform) {
  if (!connected || !offsetReady || busy) throw new Error("Attends la connexion à la séance, puis réessaie.");
  busy = true;
  try {
    const result = await runTransaction(sessionRef, current => current === null ? null : transform(current));
    if (!result.committed || !result.snapshot.exists()) throw new Error("La séance a changé ou cette action n’est plus disponible.");
    session = result.snapshot.val(); message(""); renderKey = ""; render();
    return session;
  } finally { busy = false; if (session) render(); }
}
async function teacherAction(transform) {
  try { await transaction(s => s.facilitatorId === user.uid && s.decisionVersion === RULES.version ? transform(s) : undefined); }
  catch (error) { message(error.message); }
}
function button(text, action) {
  const b = document.createElement("button"); b.textContent = text; b.type = "button"; b.onclick = action; return b;
}
function conclusion(container) {
  renderConclusion(container, {
    confirmation: educator
      ? 'Terminer l’activité pour tous ? Toutes les informations de cette séance seront effacées et les participants reviendront à « Que souhaitez-vous faire ? ». Cette action est définitive.'
      : 'Terminer l’activité ? Toutes les informations du parcours de ton groupe seront effacées. Tu reviendras à « Que souhaitez-vous faire ? ». Cette action est définitive.',
    onFinish: async () => {
      if (!connected || busy) throw new Error('Connexion indisponible');
      const result = await runTransaction(sessionRef, s => {
        if (!s || s.status !== 'final' || !s.conclusionShown) return;
        if (educator) return s.facilitatorId === user.uid ? null : undefined;
        const profiles = { ...s.profiles };
        const own = Object.keys(profiles).find(id => profiles[id].uid === user.uid);
        if (!own) return;
        delete profiles[own];
        const participants = { ...s.participants }; delete participants[user.uid];
        return { ...s, profiles, participants };
      });
      if (!result.committed) throw new Error('Suppression non confirmée');
      location.replace('../mes-choix.html');
    }
  });
}
function renderTeacher() {
  const index = session.situation || 0, situation = SITUATIONS[index];
  $("#round-title").textContent = `Situation ${index + 1} / 6 · ${situation.title}`;
  $("#round-context").textContent = situation.context;
  $("#round-question").textContent = situation.question;
  const ready = connected && offsetReady && !busy;
  $("#launch").hidden = !["waiting", "between"].includes(session.status);
  $("#launch").disabled = !ready || !profileIds.every(id => session.profiles?.[id]?.uid);
  $("#next").hidden = !["running", "locked"].includes(session.status);
  $("#next").disabled = !ready || !allAnswered(session);
  $("#next").textContent = index === 5 ? "Afficher les bilans" : "Préparer la situation suivante";
  $("#reopen").hidden = session.status !== "locked" || allAnswered(session);
  $("#reopen").disabled = !ready;
  $("#round-panel").hidden = session.status === "final";
  $("#teacher-progress").textContent = session.status === "locked" && !allAnswered(session)
    ? "Des décisions manquent. Rouvrez 90 secondes pour les profils concernés : les décisions déjà validées sont conservées."
    : session.status === "between" ? "Présentez la situation sur le PowerPoint, puis déclenchez le chronomètre."
    : session.status === "waiting" ? "Chaque groupe choisit un profil sur son téléphone. Les quatre profils doivent être occupés avant le lancement."
    : session.status === "running" ? "Les réponses sont ouvertes. Vous pouvez avancer lorsque les quatre décisions sont validées." : "";
  const cards = profileIds.map((id, i) => {
    const card = document.createElement("article"); card.className = "group-card";
    const title = document.createElement("h3"); title.textContent = `Profil ${i + 1}`;
    const status = document.createElement("p"), p = session.profiles?.[id];
    const decision = p?.decisions?.[situation.id];
    status.textContent = !p ? "Disponible" : decision ? "Décision validée" : session.status === "locked" ? "Sans réponse — à résoudre" : "Connecté · en attente de décision";
    card.append(title, status);
    if (p && session.status === "waiting") {
      const release = button("Libérer ce profil", () => teacherAction(s => {
        if (s.status !== "waiting" || !s.profiles?.[id]) return;
        const profiles = { ...s.profiles }; delete profiles[id]; return { ...s, profiles };
      })); release.disabled = !ready; card.append(release);
    }
    return card;
  });
  $("#groups").replaceChildren(...cards);
  $("#groups").hidden = session.status === "final";
  $("#comparison-panel").hidden = session.status !== "final";
  if (session.status === "final") {
    if (session.conclusionShown) {
      conclusion($("#comparison-panel")); return;
    }
    const profiles = profileIds.map((id, i) => ({ id, name: `Profil ${i + 1}`, ...replay(session.profiles[id].decisions) }));
    renderComparison($("#comparison"), profiles);
    const picker = $("#profile-picker"); picker.replaceChildren(...profiles.map(p => new Option(p.name, p.id))); picker.value = selectedProfile;
    const show = () => { selectedProfile = picker.value; const p = profiles.find(p => p.id === selectedProfile); renderDashboard($("#dashboard"), p.state, p.history, `Mon bilan · ${p.name}`, { onContinue: () => teacherAction(s => s.status === "final" && !s.conclusionShown ? { ...s, conclusionShown: true } : undefined) });
      const next = $("#dashboard .bilan-continue"); next.disabled = !ready;
      next.textContent = "Continuer · Afficher la conclusion pour tous";
    };
    picker.onchange = show; show();
  }
}
function renderParticipant() {
  const own = ownProfile();
  const key = JSON.stringify([own, session.status, session.conclusionShown, session.situation, session.deadline, connected, offsetReady, session.profiles && Object.keys(session.profiles)]);
  if (renderKey === key) return; renderKey = key;
  const container = $("#content"); container.replaceChildren();
  if (session.status === 'final' && session.conclusionShown) { conclusion(container); return; }
  if (!own) {
    const heading = document.createElement("h2"); heading.textContent = "Choisis le profil de ton groupe"; container.append(heading);
    if (session.status !== "waiting") { container.append(document.createTextNode("Les profils sont verrouillés. Retrouve le téléphone déjà connecté de ton groupe.")); return; }
    const grid = document.createElement("div"); grid.id = "profiles";
    profileIds.forEach((id, i) => {
      const reserved = !!session.profiles?.[id];
      const b = button(`Profil ${i + 1} · ${reserved ? "déjà choisi" : "disponible"}`, async () => {
        b.disabled = true;
        try { await transaction(s => reserveProfile(s, id, user.uid)); } catch (e) { message(e.message); renderKey = ""; render(); }
      });
      b.className = "profile-card"; b.disabled = reserved || !connected || !offsetReady; grid.append(b);
    }); container.append(grid); return;
  }
  const [id, profile] = own, name = `Profil ${profileIds.indexOf(id) + 1}`, { state, history } = replay(profile.decisions);
  $("#profile-label").textContent = name;
  if (session.status === "final") {
    if (session.conclusionShown) renderConclusion(container);
    else renderDashboard(container, state, history, 'Mon bilan', { waiting: true });
    return;
  }
  if (profile.decisions?.[SITUATIONS[session.situation].id]) {
    container.append(document.createTextNode("Décision enregistrée. Écoutez l’animateur pour la suite.")); return;
  }
  if (session.status !== "running" || remainingSeconds(session.deadline, now()) === 0 || !connected || !offsetReady) {
    const heading = document.createElement("h2");
    heading.textContent = !connected ? "Connexion interrompue" : session.status === "locked" || (session.status === "running" && now() >= session.deadline) ? "Temps écoulé" : "Écoutez la situation présentée par l’animateur";
    const text = document.createElement("p");
    text.textContent = session.status === "locked" || (session.status === "running" && now() >= session.deadline)
      ? "Aucune décision n’a été inventée. L’animateur doit rouvrir le choix pour vous permettre de répondre."
      : "Les réponses apparaîtront lorsque l’animateur lancera le chronomètre.";
    container.append(heading, text); return;
  }
  renderSituation(container, session.situation, state, { onSubmit: async answerId => {
    await transaction(s => recordDecision(s, user.uid, answerId, now()));
  } });
}
function render() {
  if (!session) return;
  $("#connection").textContent = connected && offsetReady ? "Connecté · horloge synchronisée" : "Synchronisation en cours…";
  try { educator ? renderTeacher() : renderParticipant(); } catch (e) { message("Le parcours enregistré est incompatible. Demandez à l’animateur de créer une nouvelle séance."); console.error(e); }
  tick();
}
function tick() {
  if (!session) return;
  $("#timer").hidden = session.status !== "running";
  if (session.status !== "running") return;
  const remaining = remainingSeconds(session.deadline, now());
  $("#timer").textContent = `${remaining} s`;
  if (remaining === 0) {
    if (!educator && $("#content form")) { renderKey = ""; renderParticipant(); }
    if (educator && connected && offsetReady && !busy) teacherAction(s => expireRound(s, now()));
  }
}
if (educator) {
  $("#launch").onclick = () => teacherAction(s => startRound(s, now()));
  $("#next").onclick = () => teacherAction(s => nextRound(s, now()));
  $("#reopen").onclick = () => teacherAction(s => reopenRound(s, now()));
}
async function open(userValue) {
  user = userValue;
  const snapshot = await get(sessionRef);
  if (!snapshot.exists() || snapshot.val().activity !== "mes-choix-consequences") throw new Error("Cette séance est introuvable ou correspond à une autre activité.");
  let value = snapshot.val();
  if (educator && (user.isAnonymous || value.facilitatorId !== user.uid)) throw new Error("Connectez-vous avec le compte éducateur ayant créé cette séance.");
  if (value.decisionVersion !== RULES.version) {
    if (!educator) {
      message("En attente de l’ouverture de la séance par l’animateur…");
      const stop = onValue(sessionRef, snap => {
        if (snap.val()?.decisionVersion === RULES.version) {
          stop(); message(""); open(userValue).catch(e => message(e.message));
        }
      });
      stops.push(stop); return;
    }
    if (value.status !== "waiting" || Object.keys(value.profiles || {}).length || Object.keys(value.participants || {}).length) throw new Error("Cette séance utilise l’ancien scénario. Créez une nouvelle séance pour les six situations.");
    const result = await runTransaction(sessionRef, s => s === null ? null : s.facilitatorId === user.uid && s.status === "waiting" && !s.decisionVersion && !Object.keys(s.profiles || {}).length && !Object.keys(s.participants || {}).length
      ? { ...s, decisionVersion: RULES.version, situation: 0 } : undefined);
    if (!result.committed) throw new Error("La préparation a échoué. Rechargez la page.");
    value = result.snapshot.val();
  }
  session = value;
  stops.push(onValue(sessionRef, snap => {
    if (!snap.exists()) {
      const finished = session?.conclusionShown;
      session = null; $("#content")?.replaceChildren();
      if (finished) location.replace('../mes-choix.html');
      else message("La séance a été supprimée.");
      return;
    }
    session = snap.val(); render();
  }, () => message("La synchronisation a été interrompue. Vérifiez la connexion puis rechargez.")));
}
async function authenticate(current) {
  if (!current || (!educator && !current.isAnonymous)) {
    if (educator) { message("Ouvrez cette séance depuis l’accès éducateur pour vous connecter."); return; }
    await signInAnonymously(auth); return;
  }
  // Un seul onglet actif par connexion participant ; le profil demeure réservé après une reconnexion.
  if (!educator && navigator.locks) {
    return navigator.locks.request(`mes-choix:${code}:${current.uid}`, { ifAvailable: true }, async lock => {
      if (!lock) { message("Cette séance est déjà ouverte dans un autre onglet. Utilise cet onglet ou ferme-le puis recharge."); return; }
      try { await open(current); } catch (e) { message(e.message); }
      await new Promise(resolve => { releaseTab = resolve; });
    });
  } else await open(current);
}
if (!/^[A-Z0-9]{6}$/.test(code)) message("Le code de séance est absent ou incorrect.");
else {
  stops.push(onValue(ref(db, ".info/serverTimeOffset"), snap => { offset = Number(snap.val()) || 0; offsetReady = true; render(); }));
  stops.push(onValue(ref(db, ".info/connected"), snap => { connected = snap.val() === true; render(); }));
  stops.push(onAuthStateChanged(auth, current => authenticate(current).catch(e => message(e.message))));
}
const timer = setInterval(tick, 250);
addEventListener("pagehide", () => { clearInterval(timer); stops.forEach(stop => stop()); releaseTab?.(); });
