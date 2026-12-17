window.mockDatabase={sessions:{TEST01:{activity:'programme-produit-mystere',groupVersion:'solo-group-v1',facilitatorId:'teacher',status:'waiting'}}};
window.mockListeners=new Set();window.mockTransactions=0;
const frames=[];let assertions=0;
const assert=(ok,text)=>{assertions++;if(!ok)throw Error(text);};
const wait=async(fn,label)=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error(label);};
const db=()=>window.mockDatabase.sessions.TEST01;
async function open(role,uid){
 const f=document.createElement('iframe');frames.push(f);document.body.append(f);
 const base=new URL('../../groupe/',import.meta.url).href;
 const source=await(await fetch(base+role+'.html')).text();
 const script=(await(await fetch(base+'session.js')).text()).replace('new URLSearchParams(location.search)',`new URLSearchParams('session=TEST01&activity=programme-produit-mystere')`);
 const mock=new URL('./firebase-mock.js',import.meta.url).href;
 const imports=Object.fromEntries(['app','auth','database'].map(x=>[`https://www.gstatic.com/firebasejs/12.16.0/firebase-${x}.js`,mock]));
 f.srcdoc=source.replace('<head>',`<head><base href="${base}"><script type="importmap">${JSON.stringify({imports})}</script>`).replace(`data-role="${role}"`,`data-role="${role}" data-test-uid="${uid}"`).replace(/<script type="module" src="session.js[^\"]*"><\/script>/,`<script type="module">${script}<\/script>`);
 await wait(()=>f.contentDocument.querySelector('#session')&&!f.contentDocument.querySelector('#session').hidden,'Connexion '+uid);
 return f;
}
try{
 const t=await open('educateur','teacher'),a=await open('participant','u1'),b=await open('participant','u2');
 const td=()=>t.contentDocument;
 assert(td().querySelector('#start').disabled,'Pas de lancement avant regroupement');
 td().querySelector('#auto-groups').click();
 await wait(()=>a.contentDocument.querySelector('#confirm-together'),'Groupes répartis');
 a.contentDocument.querySelector('#confirm-together').click();
 await wait(()=>db().participants.u1.gatheredWith,'Confirmation 1');
 b.contentDocument.querySelector('#confirm-together').click();
 await wait(()=>a.contentDocument.querySelector('#choose-group-device'),'Tous réunis');
 a.contentDocument.querySelector('#choose-group-device').click();
 await wait(()=>db().groupDevices?.['group-1']?.uid==='u1','Téléphone choisi');
 await wait(()=>!td().querySelector('#start').disabled,'Lancement disponible');
 td().querySelector('#start').click();
 await wait(()=>db().status==='activity','Séance lancée');
 const inner=a.contentDocument.querySelector('#activity-frame');
 assert(inner.src.includes('/programme-procyclean/produit-mystere/index.html'),'Charge exclusivement la version Programme');
 assert(!b.contentDocument.querySelector('#participant-group').hidden,'Autre téléphone rejoint le groupe');
 td().querySelector('#pause').click();await wait(()=>db().status==='paused','Pause');
 assert(a.contentDocument.querySelector('#exercise').hidden,'Pause collective conservée');
 td().querySelector('#resume').click();await wait(()=>db().status==='activity','Reprise');
 db().participants.u1.groupReport={complete:true,progress:100,records:[{id:'1-besoin',prompt:'Besoin de Sami',answer:'Évaluer le besoin',expected:'Évaluer le besoin',correct:true}]};window.mockListeners.forEach(fn=>fn());
 td().querySelector('#review').click();await wait(()=>db().status==='review','Mise en commun');
 assert(a.contentDocument.querySelector('#review-prompt').textContent==='Besoin de Sami','Réponses partagées');
 td().querySelector('#reveal').click();await wait(()=>db().reviewRevealed,'Correction');
 assert(!a.contentDocument.querySelector('#correction').hidden,'Correction synchronisée');
 td().querySelector('#finish').click();await wait(()=>db().status==='final','Bilan');
 td().querySelector('#close').click();await wait(()=>db().status==='closed','Clôture');
 document.querySelector('#result').textContent='PASS '+JSON.stringify({assertions,grouping:true,device:true,pause:true,review:true});
}catch(e){document.querySelector('#result').textContent='FAIL '+e.stack+'\n'+frames.map(f=>f.contentDocument.body.textContent).join('\n');}finally{frames.forEach(f=>f.remove());}
