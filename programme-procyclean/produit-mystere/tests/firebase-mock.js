// Double local de Firebase partagé entre les iframes : aucune requête réseau.
const root = parent;
let currentUser;
export const initializeApp = () => ({});
export const getAuth = () => ({});
export const getDatabase = () => ({});
export const ref = (_, path) => path;
const clone = v => v == null ? v : structuredClone(v);
const read = path => path.split("/").reduce((v,k)=>v?.[k],root.mockDatabase);
const snapshot = value => ({exists:()=>value!=null,val:()=>clone(value)});
function write(path,value) {
  const keys=path.split("/");let node=root.mockDatabase;
  for(const key of keys.slice(0,-1))node=node[key] ||= {};
  node[keys.at(-1)]=clone(value);
  root.mockListeners.forEach(fn=>queueMicrotask(fn));
}
export async function get(path) { return snapshot(read(path)); }
export async function runTransaction(path, transform) {
  root.mockTransactions++;
  const result=transform(clone(read(path)));
  if(result===undefined)return{committed:false,snapshot:snapshot(read(path))};
  write(path,result);return{committed:true,snapshot:snapshot(result)};
}
export function onValue(path, callback) {
  let active=true;
  const send=()=>{
    if(!active)return;
    callback(snapshot(path===".info/connected"?true:path===".info/serverTimeOffset"?0:read(path)));
  };
  root.mockListeners.add(send);queueMicrotask(send);
  return()=>{active=false;root.mockListeners.delete(send);};
}
export function onAuthStateChanged(_, callback) {
  currentUser={uid:document.body.dataset.testUid,isAnonymous:document.body.dataset.role!=="educateur"};
  queueMicrotask(()=>callback(currentUser));return()=>{};
}
export async function signInAnonymously() { return {user:currentUser}; }
export const serverTimestamp=()=>Date.now();
export async function signInWithEmailAndPassword(){return {user:currentUser};}
export async function update(path,values){for(const [key,value] of Object.entries(values))write(path+'/'+key,value);}
