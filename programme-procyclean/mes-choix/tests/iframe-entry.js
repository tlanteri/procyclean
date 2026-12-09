// Code de test uniquement : les pages de production lisent le code dans leur URL.
const OriginalParams=URLSearchParams;
// Le verrou système n'est pas piloté par l'horloge virtuelle de Chromium.
// Le double garde sa sémantique exclusive entre les fenêtres de ce test.
parent.testLocks ||= new Set();
Object.defineProperty(navigator, "locks", { value: {
  async request(name, options, callback) {
    if(parent.testLocks.has(name)) return callback(null);
    parent.testLocks.add(name);
    try { return await callback({name}); } finally { parent.testLocks.delete(name); }
  }
} });
globalThis.URLSearchParams=class extends OriginalParams {
  constructor(value){super(value);this.set("session","TEST01");}
};
await import("../collaborative.js");
