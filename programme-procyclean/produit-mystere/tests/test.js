import { canJoin, groupRoute } from '../../groupe/catalogue.js';
let frame, count=0;
const assert=(ok,text)=>{count++;if(!ok)throw Error(text);};
const wait=async fn=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error('Délai dépassé');};
async function load(){
 frame?.remove();frame=document.createElement('iframe');frame.width=390;frame.height=850;document.body.append(frame);
 let html=await(await fetch(new URL('../index.html',import.meta.url))).text();
 html=html.replace(/<script src="[^\"]*bridge.js[^\"]*"><\/script>/,'');
 const stub=`<script>window.records={};window.ProcycleanGroup={record:(id,...values)=>window.records[id]=values,formAnswers:()=>'',register:a=>window.adapter=a};<\/script>`;
 frame.srcdoc=html.replace('<head>',`<head><base href="${new URL('../',import.meta.url).href}">${stub}`);
 await wait(()=>frame.contentWindow.adapter);
 return frame.contentDocument;
}
try {
 let doc=await load();
 assert(!doc.querySelector('#need-screen').hidden,'Commence par le besoin de Sami');
 assert(!doc.querySelector('#ranking-screen, #mission-screen'),'Pas de classement ni étape supplémentaire');
 doc.querySelector('#need-form').requestSubmit();
 assert(doc.querySelector('#need-feedback').hidden,'Réponse obligatoire');
 doc.querySelector('[value="need"]').checked=true;doc.querySelector('#need-form').requestSubmit();
 const needSave=structuredClone(frame.contentWindow.adapter.snapshot().state);
 doc=await load();frame.contentWindow.adapter.restore(needSave);
 assert(doc.querySelector('[value="need"]').checked&&!doc.querySelector('#need-feedback').hidden,'Besoin restauré');
 doc.querySelector('#continue-to-inspection').click();
 assert(doc.querySelectorAll('.clue-zone').length===3,'Trois thèmes seulement');
 assert(doc.querySelector('#open-decision-button').disabled,'Enquête obligatoire avant décision');
 doc.querySelector('#show-back-view').click();doc.querySelector('#toggle-magnifier').click();
 assert(doc.querySelector('#show-back-view').getAttribute('aria-selected')==='true','Étiquette accessible');
 assert(doc.querySelector('#toggle-magnifier').getAttribute('aria-pressed')==='true','Loupe active');
 doc.querySelector('#increase-magnification').click();
 assert(doc.querySelector('#magnification-level').textContent.includes('2.5'),'Zoom fonctionne');
 const answers={'incomplete-composition':'composition-not-fully-known','purchase-channel':'seller-traceability-insufficient','certification-standard':'risk-control-insufficiently-documented'};
 for(const [id,answer] of Object.entries(answers)){
 doc.querySelector(`[data-clue-id="${id}"]`).click();doc.querySelector(`[value="${answer}"]`).checked=true;doc.querySelector('#clue-form').requestSubmit();
 }
 assert(!doc.querySelector('#open-decision-button').disabled,'Décision accessible après trois réponses');
 assert(!doc.querySelector('#investigation-correction-list').children.length,'Correction masquée avant décision');
 doc.querySelector('#open-decision-button').click();
 assert(!doc.querySelector('#final-decision-screen').hidden,'Passage direct à la décision');
 doc.querySelector('[data-decision-id="assess-need-and-guarantees"]').click();doc.querySelector('#submit-final-decision-button').click();
 assert(doc.querySelectorAll('.investigation-correction-card').length===3,'Correction des trois thèmes');
 assert(doc.querySelector('#final-guidance-main').textContent.includes('correspond'),'Correction personnalisée');
 assert(doc.querySelector('#final-guidance-responsibility').textContent.includes('responsable'),'Responsabilité objective');
 assert(frame.contentWindow.adapter.snapshot().complete,'Parcours collectif terminé');
 assert(Object.keys(frame.contentWindow.records).length===4,'Trois observations et décision transmises après reprise');
 const saved=structuredClone(frame.contentWindow.adapter.snapshot().state);
 doc=await load();frame.contentWindow.adapter.restore(saved);
 assert(!doc.querySelector('#final-guidance-screen').hidden,'Bilan restauré');
 assert(doc.documentElement.scrollWidth<=frame.clientWidth,'Affichage mobile sans débordement');
 assert(groupRoute('participant','programme-produit-mystere').includes('programme-procyclean'),'Route collective dédiée');
 assert(!canJoin({activity:'produit-mystere',groupVersion:'solo-group-v1',status:'waiting'},'u'),'Version autonome refusée dans ce lanceur');
 doc.querySelector('#restart-activity').click();
 assert(!doc.querySelector('#need-screen').hidden&&!doc.querySelector('[value="need"]').disabled,'Recommencement');
 document.querySelector('#result').textContent='PASS '+JSON.stringify({assertions:count,steps:3,clues:3});
}catch(e){document.querySelector('#result').textContent='FAIL '+e.stack;}finally{frame?.remove();}
