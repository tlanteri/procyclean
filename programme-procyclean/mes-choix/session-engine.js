import { RULES, SITUATIONS } from "./config.js";
import { replay, decide } from "./engine.js";
export const profileIds = Array.from({ length: RULES.profileCount }, (_, i) => `profile-${i + 1}`);
export const remainingSeconds = (deadline, now) => Math.max(0, Math.ceil((deadline - now) / 1000));
export function allAnswered(session) {
  return profileIds.every(id => session.profiles?.[id]?.decisions?.[SITUATIONS[session.situation]?.id]);
}
// Transformations pures : les transactions Firebase les exécutent sur la dernière version.
export function reserveProfile(session, id, uid) {
  if (!session || session.decisionVersion !== RULES.version || session.status !== "waiting" || !profileIds.includes(id)) return;
  if (Object.values(session.profiles || {}).some(p => p.uid === uid) || session.profiles?.[id]?.uid) return;
  return { ...session, profiles: { ...session.profiles, [id]: { uid, decisions: {} } } };
}
export function startRound(session, now) {
  if (!session || !["waiting", "between"].includes(session.status) || !profileIds.every(id => session.profiles?.[id]?.uid)) return;
  if (session.status === "between" && session.situation > 0 && !profileIds.every(id => session.profiles[id].decisions?.[SITUATIONS[session.situation - 1].id])) return;
  return { ...session, status: "running", startedAt: now, deadline: now + RULES.seconds * 1000 };
}
export function recordDecision(session, uid, answerId, now) {
  if (!session || session.status !== "running" || now >= session.deadline) return;
  const entry = Object.entries(session.profiles || {}).find(([, p]) => p.uid === uid);
  if (!entry) return;
  const [id, profile] = entry, key = SITUATIONS[session.situation]?.id;
  if (!key || profile.decisions?.[key]) return;
  const { state, history } = replay(profile.decisions);
  if (history.length !== session.situation) return;
  try { decide(state, session.situation, answerId); } catch { return; }
  return { ...session, profiles: { ...session.profiles, [id]: { ...profile, decisions: { ...profile.decisions, [key]: { answerId, submittedAt: now } } } } };
}
export function expireRound(session, now) {
  if (!session || session.status !== "running" || now < session.deadline) return;
  return { ...session, status: "locked" };
}
export function reopenRound(session, now) {
  if (!session || session.status !== "locked" || allAnswered(session)) return;
  return { ...session, status: "running", startedAt: now, deadline: now + RULES.seconds * 1000 };
}
export function nextRound(session, now) {
  if (!session || !["running", "locked"].includes(session.status) || !allAnswered(session)) return;
  return session.situation === SITUATIONS.length - 1
    ? { ...session, status: "final", completedAt: now }
    : { ...session, status: "between", situation: session.situation + 1, deadline: null };
}
