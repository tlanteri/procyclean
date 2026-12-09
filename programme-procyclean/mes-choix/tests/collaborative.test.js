const result=document.querySelector("#result");
window.mockDatabase={sessions:{TEST01:{activity:"mes-choix-consequences",facilitatorId:"teacher",status:"waiting"}}};
window.mockListeners=new Set();window.mockTransactions=0;
const frames=[];let assertions=0;
const assert=(v,m)=>{assertions++;if(!v)throw Error(m);};
const wait=async(fn,label)=>{
  for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}
  throw Error("Délai : "+label);
};
const db=()=>window.mockDatabase.sessions.TEST01;
async function frame(role,uid){
  const f=document.createElement("iframe");f.width="500";f.height="500";document.querySelector("#frames").append(f);frames.push(f);
  const source=await(await fetch(new URL(`../${role}.html`,import.meta.url))).text();
  const base=new URL("../",import.meta.url).href;
  const mock=new URL("./firebase-mock.js",import.meta.url).href;
  const imports=Object.fromEntries(["app","auth","database"].map(x=>[`https://www.gstatic.com/firebasejs/12.16.0/firebase-${x}.js`,mock]));
  // srcdoc hérite du code TEST01 de la page parent via history.
  f.srcdoc=source.replace("<head>",`<head><base href="${base}"><script>addEventListener("error",e=>{document.body.dataset.error=e.message});addEventListener("unhandledrejection",e=>{document.body.dataset.error=String(e.reason)});</script><script type="importmap">${JSON.stringify({imports})}</script>`)
    .replace(`data-role="${role}"`,`data-role="${role}" data-test-uid="${uid}"`)
    .replace('src="collaborative.js?v=6"',`src="${new URL("./iframe-entry.js",import.meta.url).href}"`);
  await wait(()=>f.contentDocument?.querySelector("#connection")?.textContent.includes("synchronisée"),"Connexion "+uid);
  return f;
}
try{
  const teacher=await frame("educateur","teacher"),td=()=>teacher.contentDocument;
  await wait(()=>db().decisionVersion===2,"Préparation version 2");
  const devices=[];
  for(let i=0;i<4;i++){const f=await frame("participant","u"+i);devices.push(f);await wait(()=>f.contentDocument.querySelectorAll("#profiles button").length===4,"Profils affichés");f.contentDocument.querySelectorAll("#profiles button")[i].click();await wait(()=>db().profiles?.["profile-"+(i+1)],"Réservation profil");}
  assert(Object.keys(db().profiles).length===4,"Quatre profils");
  assert(devices.every(f=>!f.contentDocument.querySelector(".answers")),"Réponses masquées avant lancement");
  const extra=await frame("participant","extra");
  await wait(()=>extra.contentDocument.querySelectorAll("#profiles button:disabled").length===4,"Cinquième connexion refusée");
  const routes=[["A","A","B","D","A","B"],["D","C","B","B","A","A"],["D","D","D","B","D","D"],["D","B","D","A","C","A"]];
  for(let round=0;round<6;round++){
    await wait(()=>!td().querySelector("#launch").disabled,"Lancement disponible");td().querySelector("#launch").click();
    for(const f of devices)await wait(()=>f.contentDocument.querySelector(".answers"),"Réponses ouvertes");
    const timerValues=devices.map(f=>f.contentDocument.querySelector("#timer").textContent);
    assert(new Set(timerValues).size===1,"Chronomètres affichent la même échéance");
    const submit=async(i)=>{
      const doc=devices[i].contentDocument,input=doc.querySelector(`input[value="s${round+1}-${routes[i][round]}"]`);
      assert(input&&!input.disabled,"Réponse attendue accessible");
      input.checked=true;input.dispatchEvent(new Event("change",{bubbles:true}));doc.querySelector("form").requestSubmit();
      await wait(()=>db().profiles["profile-"+(i+1)].decisions?.["s"+(round+1)],"Décision enregistrée");
    };
    if(round===0){
      await submit(0);
      db().deadline=Date.now()-1;window.mockListeners.forEach(fn=>fn());
      await wait(()=>db().status==="locked","Expiration automatique");
      assert(!Object.keys(db().profiles["profile-2"].decisions || {}).length,"Pas de décision inventée");
      assert(td().querySelector("#next").disabled,"Suite bloquée sans réponse");
      td().querySelector("#reopen").click();
      await wait(()=>db().status==="running","Réouverture");
      await wait(()=>devices[1].contentDocument.querySelector(".answers"),"Choix rouvert");
      assert(!devices[0].contentDocument.querySelector(".answers"),"Décision validée reste verrouillée");
      for(let i=1;i<4;i++)await submit(i);
    }else for(let i=0;i<4;i++)await submit(i);
    await wait(()=>!td().querySelector("#next").disabled,"Suite disponible");td().querySelector("#next").click();
    await wait(()=>db().status===(round===5?"final":"between"),"Changement situation");
    if(round<5)assert(devices.every(f=>!f.contentDocument.querySelector(".answers")),"Pas de lancement automatique");
  }
  await wait(()=>td().querySelectorAll(".bilan-indicator").length===4,"Bilan animateur");
  assert(td().querySelectorAll("#comparison .bilan-comparison article").length===4,"Comparatif quatre profils");
  for(const f of devices){await wait(()=>f.contentDocument.querySelectorAll(".bilan-indicator").length===4,"Bilan participant");}
  const select=td().querySelector("#profile-picker");select.value="profile-3";select.dispatchEvent(new Event("change"));
  assert(td().querySelector("#dashboard").textContent.includes("Objectifs d’entraînement non atteints"),"Exploration du profil défavorable");
  assert(devices.every(f=>!f.contentDocument.querySelector('.bilan-continue, .conclusion-page')),'Participants attendent le débriefing');
  const savedDecisions=JSON.stringify(db().profiles);
  td().querySelector('.bilan-continue').click();
  await wait(()=>devices.every(f=>f.contentDocument.querySelector('.conclusion-page')),'Conclusion synchronisée');
  assert(td().querySelector('.conclusion-page'),'Conclusion animateur');
  assert(new Set(devices.map(f=>f.contentDocument.querySelector('.conclusion-page').textContent)).size===1,'Conclusion identique pour tous');
  assert(JSON.stringify(db().profiles)===savedDecisions,'Passage à la conclusion sans modifier les décisions');
  window.mockListeners.forEach(fn=>fn());
  assert(devices.every(f=>!f.contentDocument.querySelector('.dashboard-grid')),'Conclusion conservée à la resynchronisation');
  devices[0].contentWindow.confirm=()=>false;
  devices[0].contentDocument.querySelector('.finish-activity').click();
  assert(JSON.stringify(db().profiles)===savedDecisions,'Annulation conserve les données');
  devices[0].contentWindow.confirm=()=>true;
  devices[0].contentDocument.querySelector('.finish-activity').click();
  await wait(()=>!db().profiles['profile-1'],'Parcours du groupe supprimé');
  assert(Object.keys(db().profiles).length===3,'Autres groupes conservés');
  await wait(()=>devices[0].contentWindow.location.pathname.endsWith('/programme-procyclean/mes-choix.html'),'Retour participant');
  teacher.contentWindow.confirm=()=>true;
  td().querySelector('.finish-activity').click();
  await wait(()=>!db(),'Séance effacée par animateur');
  await wait(()=>devices.slice(1).every(f=>f.contentWindow.location.pathname.endsWith('/programme-procyclean/mes-choix.html')),'Retour des autres participants');
  result.textContent="PASS "+JSON.stringify({assertions,transactions:window.mockTransactions,situations:6,profiles:4});
}catch(error){result.textContent="FAIL "+error.stack+"\n"+frames.map(f=>f.contentDocument?.body?.dataset.error+"\n"+f.contentDocument?.body?.innerText).join("\n---\n");}
finally{frames.forEach(f=>f.remove());window.testResults={done:true,result:result.textContent};}
