import { GROUP_VERSION } from '../../activites/groupe/catalogue.js';
export { GROUP_VERSION, reviewItems } from '../../activites/groupe/catalogue.js';
export const ACTIVITIES = { 'programme-produit-mystere': 'Le produit mystère — Programme Pro-Cyclean' };
export function groupRoute(role, activity) {
  if (!Object.hasOwn(ACTIVITIES, activity)) return null;
  return `../programme-procyclean/groupe/${role}.html?activity=${encodeURIComponent(activity)}`;
}
export function canJoin(session, uid) {
  return session.groupVersion === GROUP_VERSION && Object.hasOwn(ACTIVITIES, session.activity) &&
    ['waiting', 'activity', 'paused', 'review', 'final'].includes(session.status) &&
    (!!session.participants?.[uid] || (session.status === 'waiting' && Object.keys(session.participants || {}).length < 30));
}
