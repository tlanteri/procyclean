import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { getDatabase, ref, get, onValue, update, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-database.js";
import { ACTIVITIES, GROUP_VERSION, canJoin, reviewItems } from "./catalogue.js";
import { groupState, groupsReady } from "../../activites/groupe/regroupement.js";

const config = { apiKey: "AIzaSyCX6Y_ImG1YNEMY19pSSl4FxaHKqo72B3s", authDomain: "activites-procyclean.firebaseapp.com", databaseURL: "https://activites-procyclean-default-rtdb.europe-west1.firebasedatabase.app/", projectId: "activites-procyclean", storageBucket: "activites-procyclean.firebasestorage.app", messagingSenderId: "900663423725", appId: "1:900663423725:web:bc51501dcf653bfd1052e4" };
const app = initializeApp(config);
const auth = getAuth(app), database = getDatabase(app);
const $ = selector => document.querySelector(selector);
const educator = document.body.dataset.role === "educateur";
const params = new URLSearchParams(location.search);
const code = (params.get("session") || "").toUpperCase();
const activity = params.get("activity");
const EMAIL = "prevention.dopage@ffc.fr";
const frame = $("#activity-frame");
let session, user, stopSession, connected = false, frameLoaded = false, ready = false;
let pendingReport = null, saving = false, busy = false, generation = 0;
const statusLabels = { waiting: "Accueil des participants", activity: "Parcours en cours", paused: "Pause collective", review: "Mise en commun", final: "Bilan", closed: "Séance terminée" };
$("#title").textContent = ACTIVITIES[activity] || "Séance en groupe";
$("#code").textContent = code;

function fail(message) { $("#error").textContent = message; $("#error").hidden = false; }
function clearError() { $("#error").hidden = true; }
function send(type, extra = {}) { frame.contentWindow?.postMessage({ channel: "procyclean-group", type, ...extra }, location.origin); }
function localKey() { return `procyclean-group:${code}:${user.uid}`; }
function cachedReport() { try { return JSON.parse(localStorage.getItem(localKey()) || "null"); } catch { return null; } }
function latestReport() {
  const remote = session.participants?.[user.uid]?.groupReport;
  const local = cachedReport();
  return local && (!remote || local.clientUpdatedAt > remote.clientUpdatedAt) ? local : remote;
}

const groupStyles = [
  { color: "#1769aa", icon: "🔵" }, { color: "#18845b", icon: "🟢" },
  { color: "#b74456", icon: "🔴" }, { color: "#8055a5", icon: "🟣" },
  { color: "#bc7417", icon: "🟠" }, { color: "#16828b", icon: "🔷" },
  { color: "#9b526d", icon: "🌸" }, { color: "#596b7d", icon: "⭐" }
];
function renderPeople() {
  const people = Object.entries(session.participants || {}).map(([uid, person]) => ({ uid, ...person }));
  const completed = people.filter(person => person.groupReport?.complete).length;
  $("#counts").textContent = `${people.length} appareil${people.length > 1 ? "s" : ""} · ${completed} parcours terminé${completed > 1 ? "s" : ""}`;
  $("#empty").hidden = people.length > 0;
  $("#participants").replaceChildren(...people.map(person => {
    const card = document.createElement("article"), title = document.createElement("strong"), info = document.createElement("p"), progress = document.createElement("progress");
    card.className = "participant";
    title.textContent = `Participant ${person.participantNumber || "—"}`;
    const grouping = document.createElement("label");
    grouping.textContent = "Groupe ";
    const select = document.createElement("select");
    select.setAttribute("aria-label", `Groupe de ${title.textContent}`);
    select.innerHTML = `<option value="">À répartir</option>${[1,2,3,4,5,6,7,8].map((n) => `<option value="group-${n}">${groupStyles[n-1].icon} Groupe ${n}</option>`).join("")}`;
    select.value = person.groupId || "";
    select.disabled = session.status !== "waiting" || busy || !connected;
    select.onchange = async () => {
      const updates = {};
      updates[`sessions/${code}/participants/${person.uid}/groupId`] = select.value || null;
      updates[`sessions/${code}/participants/${person.uid}/playerNumber`] = null;
      for (const [uid, member] of Object.entries(session.participants || {})) {
        if (uid === person.uid || member.groupId === person.groupId || member.groupId === select.value)
          updates[`sessions/${code}/participants/${uid}/gatheredWith`] = null;
      }
      for (const id of [person.groupId, select.value].filter(Boolean))
        updates[`sessions/${code}/groupDevices/${id}`] = null;
      try { await update(ref(database), updates); }
      catch (error) { select.value = person.groupId || ""; fail("Le groupe n’a pas pu être enregistré."); console.error(error); }
    };
    grouping.append(select);
    if (person.groupId) {
      const badge = document.createElement("span");
      const groupNumber = Number(person.groupId.replace("group-", ""));
      const style = groupStyles[groupNumber - 1] || groupStyles[0];
      badge.textContent = `${style.icon} Groupe ${groupNumber}`;
      badge.style.cssText = `display:inline-block;margin:8px;padding:5px 10px;border-radius:20px;color:white;background:${style.color};font-weight:700`;
      card.append(badge);
    }
    const report = person.groupReport;
    info.textContent = report?.complete ? "Parcours terminé" : `${Math.round(report?.progress || 0)} % du parcours`;
    if (session.status === "waiting") {
      const state = groupState(session, person.uid);
      info.textContent = state.id ? `${state.confirmed}/${state.members.length} réunis · ${state.device ? "Téléphone choisi" : "En préparation"}` : "En attente de groupe";
    }
    progress.max = 100; progress.value = report?.progress || 0;
    progress.setAttribute("aria-label", `Progression de ${title.textContent}`);
    card.append(title, grouping, info, progress); return card;
  }));
}

function renderDiscussion() {
  const items = reviewItems(session.participants);
  const index = Math.min(Math.max(0, Number(session.reviewIndex) || 0), Math.max(0, items.length - 1));
  const item = items[index];
  $("#review-count").textContent = item ? `Échange ${index + 1} sur ${items.length}` : "Mise en commun";
  $("#review-prompt").textContent = item?.prompt || "Aucune réponse enregistrée pour le moment.";
  $("#distribution").replaceChildren();
  if (item) {
    const distribution = new Map();
    item.responses.forEach(response => {
      const key = response.answer || "Sans réponse";
      distribution.set(key, (distribution.get(key) || 0) + 1);
    });
    for (const [answer, count] of distribution) {
      const row = document.createElement("article"), total = document.createElement("strong"), wording = document.createElement("span");
      total.textContent = `${count} appareil${count > 1 ? "s" : ""} · ${Math.round(count / item.responses.length * 100)} %`;
      wording.textContent = answer; row.append(total, wording); $("#distribution").append(row);
    }
  }
  $("#review-controls").hidden = !educator || !item;
  $("#previous").disabled = index === 0 || busy;
  $("#next").disabled = index >= items.length - 1 || busy;
  $("#reveal").hidden = !!session.reviewRevealed;
  $("#correction").hidden = !item || !session.reviewRevealed;
  $("#expected").textContent = item?.expected || "Plusieurs choix peuvent se défendre : expliquez votre raisonnement.";
  $("#explanation").textContent = item?.explanation || "Comparez vos réponses et choisissez ensemble un réflexe à retenir.";
}

function render(value) {
  session = value;
  $("#session").hidden = false; $("#login").hidden = true;
  $("#status").textContent = statusLabels[value.status] || value.status;
  $("#coach").hidden = !educator;
  $("#discussion").hidden = value.status !== "review";
  $("#final").hidden = !["final", "closed"].includes(value.status);
  $("#exercise").hidden = true; $("#waiting").hidden = true;
  if (educator) {
    renderPeople();
    const visibility = { start: ["waiting"], pause: ["activity"], resume: ["paused", "review"], review: ["activity", "paused"], finish: ["review"], close: ["waiting", "activity", "paused", "review", "final"] };
    for (const [id, statuses] of Object.entries(visibility)) { $("#" + id).hidden = !statuses.includes(value.status); $("#" + id).disabled = busy || !connected; }
    $("#start").disabled ||= !groupsReady(value);
    const groupButton = $("#auto-groups");
    if (groupButton) groupButton.disabled = busy || !connected || value.status !== "waiting" || !Object.keys(value.participants || {}).length;
  } else {
    const participant = value.participants?.[user.uid];
    const registered = !!participant;

    if (registered) {
      let groupPanel = document.querySelector("#participant-group");
      if (!groupPanel) {
        groupPanel = document.createElement("section"); groupPanel.id = "participant-group"; groupPanel.className = "panel";
        $("#waiting").before(groupPanel);
      }
      const groupNumber = participant.groupId ? Number(participant.groupId.replace("group-", "")) : 0;
      const style = groupStyles[groupNumber - 1] || groupStyles[0];
      const groupName = groupNumber ? `${style.icon} Groupe ${groupNumber}` : "En attente de la composition des groupes";
      const state = groupState(value, user.uid);
      const selectedDevice = state.device;
      groupPanel.innerHTML = `<h2>${groupName}</h2><p>Retrouve les autres membres portant ce numéro de groupe.</p><p>Membres : ${state.members.map(([, p]) => `Participant ${Number(p.participantNumber) || "—"}`).join(" · ")}</p><p role="status">${state.confirmed} / ${state.members.length} membres ont confirmé être ensemble.</p>${selectedDevice ? (selectedDevice.uid === user.uid ? "<p><strong>Ce téléphone servira au groupe. Attendez le lancement de l’éducateur.</strong></p>" : "<p><strong>Rejoins le téléphone choisi par ton groupe pour jouer ensemble.</strong></p>") : !state.mineConfirmed ? '<button id="confirm-together">J’ai retrouvé mon groupe</button>' : state.together ? '<p>Tout le monde est réuni ! Choisissez ensemble votre téléphone.</p><button id="choose-group-device">Jouer avec ce téléphone</button>' : "<p>Ta présence est confirmée. Attends que les autres confirment à leur tour.</p>"}`;
      groupPanel.style.borderTop = `6px solid ${style.color}`;
      groupPanel.hidden = !participant.groupId || !["waiting", "activity"].includes(value.status) || (value.status === "activity" && selectedDevice?.uid === user.uid);
      groupPanel.querySelectorAll("button").forEach(button => button.disabled = !connected || value.status !== "waiting");
      groupPanel.querySelector("#confirm-together")?.addEventListener("click", async event => {
        if (!connected || session.status !== "waiting") return;
        event.currentTarget.disabled = true;
        try {
          await update(ref(database, `sessions/${code}/participants/${user.uid}`), { gatheredWith: state.signature });
        } catch { fail("La confirmation n’a pas pu être enregistrée. Réessaie."); render(session); }
      });
      groupPanel.querySelector("#choose-group-device")?.addEventListener("click", async () => {
        if (!connected || !groupState(session, user.uid).together || session.status !== "waiting") return;
        try {
          const result = await runTransaction(ref(database, `sessions/${code}/groupDevices/${participant.groupId}`), current => current || { uid: user.uid, participantNumber: participant.participantNumber || null, selectedAt: Date.now() });
          if (!result.committed || result.snapshot.val()?.uid !== user.uid) fail("Un autre téléphone a déjà été choisi pour ce groupe.");
        } catch (error) { fail("Le choix de l’appareil n’a pas pu être enregistré."); console.error(error); }
      });
    }
    if (registered && value.status === "activity" && connected && groupState(value, user.uid).device?.uid === user.uid) {
      $("#exercise").hidden = false;
      if (!frameLoaded) {
        frameLoaded = true;
        frame.src = "../produit-mystere/index.html?group=1";
        $("#save-status").textContent = "Chargement du parcours…";
      }
    } else if (registered && ["waiting", "paused", "activity"].includes(value.status)) {
      $("#waiting").hidden = connected && !!participant.groupId && value.status !== "paused";
      $("#waiting-title").textContent = !connected ? "Connexion interrompue" : value.status === "paused" ? "Un temps d’échange ensemble" : "En attente de ton groupe";
      $("#waiting-message").textContent = !connected ? "Vos réponses sont conservées sur cet appareil. Le parcours reprendra après reconnexion." : value.status === "paused" ? "Écoutez les consignes de l’éducateur. Votre progression est conservée." : "Tu es connecté. Ton groupe apparaîtra ici dès que l’éducateur aura réparti les participants.";
    }
  }
  if (value.status === "review") renderDiscussion();
  if (["final", "closed"].includes(value.status)) {
    $("#final-title").textContent = value.status === "closed" ? "La séance est terminée" : "Le bilan de la séance";
    const people = Object.values(value.participants || {}), complete = people.filter(p => p.groupReport?.complete).length;
    $("#final-summary").textContent = `${complete} parcours terminé${complete > 1 ? "s" : ""} sur ${people.length} appareil${people.length > 1 ? "s" : ""}.`;
  }
}

async function change(values) {
  if (busy || !connected) return;
  busy = true; render(session); $("#action-message").textContent = "";
  try { await update(ref(database, `sessions/${code}`), values); }
  catch (error) { $("#action-message").textContent = /permission/i.test(error.code || error.message || "") ? "Le lancement ou la modification de la séance a été refusé par Firebase. Vérifiez les autorisations de cette séance." : "L’action n’a pas été enregistrée. Réessayez."; console.error(error); }
  finally { busy = false; render(session); }
}
$("#auto-groups")?.addEventListener("click", async () => {
  if (!connected || !educator || session?.status !== "waiting" || busy) return;
  const participants = Object.keys(session.participants || {});
  if (!participants.length) { $("#group-status").textContent = "Aucun participant connecté."; return; }
  busy = true;
  $("#auto-groups").disabled = true;
  $("#group-status").textContent = "Répartition en cours…";
  try {
    for (let i = participants.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [participants[i], participants[j]] = [participants[j], participants[i]];
    }
    const groupCount = Math.ceil(participants.length / 4);
    const updates = {};
    participants.forEach((uid, index) => {
      const groupNumber = (index % groupCount) + 1;
      updates[`participants/${uid}/groupId`] = `group-${groupNumber}`;
      updates[`participants/${uid}/playerNumber`] = null;
      updates[`participants/${uid}/gatheredWith`] = null;
    });
    updates.groupDevices = null;
    await update(ref(database, `sessions/${code}`), updates);
    $("#group-status").textContent = `${participants.length} participant${participants.length === 1 ? "" : "s"} réparti${participants.length === 1 ? "" : "s"} en ${groupCount} groupe${groupCount === 1 ? "" : "s"}.`;
  } catch (error) {
    $("#group-status").textContent = "La répartition n’a pas pu être enregistrée dans Firebase.";
    console.error(error);
  } finally { busy = false; render(session); }
});

$("#start").onclick = () => groupsReady(session) && change({ status: "activity", activityStartedAt: serverTimestamp() });
$("#pause").onclick = () => change({ status: "paused" });
$("#resume").onclick = () => change({ status: "activity" });
$("#review").onclick = () => change({ status: "review", reviewIndex: 0, reviewRevealed: false });
$("#previous").onclick = () => change({ reviewIndex: Math.max(0, (session.reviewIndex || 0) - 1), reviewRevealed: false });
$("#next").onclick = () => change({ reviewIndex: Math.min(reviewItems(session.participants).length - 1, (session.reviewIndex || 0) + 1), reviewRevealed: false });
$("#reveal").onclick = () => change({ reviewRevealed: true });
$("#finish").onclick = () => change({ status: "final" });
$("#close").onclick = () => change({ status: "closed", closedAt: serverTimestamp() });

async function savePending() {
  if (saving || !pendingReport || !connected || groupState(session, user.uid).device?.uid !== user.uid) return;
  saving = true;
  const report = pendingReport; pendingReport = null;
  $("#save-status").textContent = "Enregistrement des réponses…";
  try {
    await update(ref(database, `sessions/${code}/participants/${user.uid}`), { groupReport: report, status: report.complete ? "completed" : "in-progress" });
    $("#save-status").textContent = report.complete ? "Parcours terminé. Vos réponses sont transmises à l’éducateur." : "Réponses enregistrées";
  } catch (error) {
    pendingReport ||= report;
    $("#save-status").textContent = "Enregistrement en attente. Vos réponses sont conservées sur cet appareil.";
    console.error(error);
    saving = false; return;
  }
  saving = false; if (pendingReport) savePending();
}

addEventListener("message", event => {
  if (educator || event.origin !== location.origin || event.source !== frame.contentWindow || event.data?.channel !== "procyclean-group") return;
  const data = event.data;
  if (data.type === "ready") { send("init", { snapshot: latestReport()?.snapshot || null }); }
  if (data.type === "initialized") { ready = true; frame.hidden = false; }
  if (data.type === "error") fail(data.message);
  if (data.type === "leave") location.href = "../produit-mystere.html";
  if (data.type === "report" && ready && data.report && session && groupState(session, user.uid).device?.uid === user.uid) {
    const report = { ...data.report, clientUpdatedAt: Date.now() };
    try { localStorage.setItem(localKey(), JSON.stringify(report)); } catch { fail("La sauvegarde locale est indisponible. Gardez cette page ouverte jusqu’à la confirmation d’enregistrement."); }
    pendingReport = report; savePending();
  }
});

async function open(current) {
  const ownGeneration = ++generation;
  stopSession?.(); user = current;
  const sessionRef = ref(database, `sessions/${code}`), snapshot = await get(sessionRef);
  if (ownGeneration !== generation) return;
  const value = snapshot.val();
  if (!value || value.activity !== activity || value.groupVersion !== GROUP_VERSION) throw new Error("Cette séance n’est pas disponible.");
  if (educator) {
    if (value.facilitatorId !== current.uid) throw new Error("Cette séance appartient à un autre éducateur.");
  } else {
    if (!canJoin(value, current.uid) && value.status !== "closed") throw new Error("Cette séance n’accepte plus de nouveaux participants.");
    if (value.status !== "closed") {
      const participantsRef = ref(database, `sessions/${code}/participants`);
      const currentParticipants = (await get(participantsRef)).val() || {};
      const existing = currentParticipants[current.uid];
      const participantNumber = existing?.participantNumber ||
        Math.max(0, ...Object.values(currentParticipants).map(person => Number(person.participantNumber) || 0)) + 1;
      const registration = await runTransaction(ref(database, `sessions/${code}/participants/${current.uid}`), person => {
        if (!person && Object.keys(currentParticipants).length >= 30) return;
        const record = person || {};
        return { ...record, participantNumber: record.participantNumber || participantNumber, joinedAt: record.joinedAt || serverTimestamp(), status: record.status || "connected" };
      });
      if (!registration.committed) throw new Error("La séance est complète ou l’inscription n’a pas abouti.");
    }
  }
  clearError();
  stopSession = onValue(sessionRef, snap => {
    if (!snap.exists()) { $("#session").hidden = true; fail("Cette séance n’existe plus."); return; }
    render(snap.val());
  }, error => { $("#session").hidden = true; fail("La synchronisation a été interrompue. Rechargez la page pour vous reconnecter."); console.error(error); });
}

$("#login-form").onsubmit = async event => {
  event.preventDefault();
  try { await signInWithEmailAndPassword(auth, EMAIL, $("#secret").value.trim()); $("#secret").value = ""; clearError(); }
  catch { fail("Le code confidentiel est incorrect ou la connexion est indisponible."); }
};

if (!/^[A-Z0-9]{6}$/.test(code) || !Object.hasOwn(ACTIVITIES, activity)) {
  fail("Le lien de séance est incomplet. Revenez aux activités et saisissez votre code.");
} else {
  onValue(ref(database, ".info/connected"), snapshot => {
    connected = snapshot.val() === true;
    $("#connection").textContent = connected ? "Connecté à la séance" : "Connexion en cours…";
    if (session) render(session);
    if (connected) savePending();
  });
  onAuthStateChanged(auth, current => {
    if (educator && (!current || current.isAnonymous)) { generation++; stopSession?.(); $("#login").hidden = false; $("#session").hidden = true; return; }
    if (!educator && (!current || !current.isAnonymous)) { signInAnonymously(auth).catch(() => fail("La connexion participant a échoué.")); return; }
    open(current).catch(error => fail(error.message || "Chargement impossible."));
  });
}
addEventListener("online", savePending);
const retryTimer = setInterval(savePending, 5000);
addEventListener("pagehide", () => { stopSession?.(); clearInterval(retryTimer); });
