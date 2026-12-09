export function groupState(session, uid) {
  const person = session.participants?.[uid];
  const id = person?.groupId;
  const members = id ? Object.entries(session.participants || {}).filter(([, p]) => p.groupId === id) : [];
  const signature = members.map(([key]) => key).sort().join('|');
  const confirmed = members.filter(([, p]) => p.gatheredWith === signature).length;
  const together = members.length > 0 && confirmed === members.length;
  const device = session.groupDevices?.[id];
  return { id, members, signature, confirmed, together,
    mineConfirmed: !!id && person.gatheredWith === signature,
    device: together && members.some(([key]) => key === device?.uid) ? device : null };
}

export function groupsReady(session) {
  const ids = Object.keys(session.participants || {});
  return ids.length > 0 && ids.every(uid => !!groupState(session, uid).device);
}
