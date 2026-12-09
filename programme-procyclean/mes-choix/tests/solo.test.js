let frame, assertions=0;
const assert=(ok,message)=>{assertions++;if(!ok)throw Error(message);};
const wait=async(fn,label)=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error("Délai : "+label);};
async function load(){
  frame?.remove();frame=document.createElement("iframe");frame.width="390";frame.height="850";document.body.append(frame);
  const html=await(await fetch(new URL("../solo.html",import.meta.url))).text();
  frame.srcdoc=html.replace("<head>",`<head><base href="${new URL("../",import.meta.url).href}">`);
  await wait(()=>frame.contentDocument?.querySelector("#content form")||frame.contentDocument?.querySelector(".dashboard-grid"),"Solo chargé");
}
try{
  localStorage.removeItem("procyclean:mes-choix:solo:v2");localStorage.setItem("other-activity-test","preserved");
  await load();
  assert(!frame.contentDocument.querySelector("#profiles"),"Aucun profil en solo");
  const letters=["D","D","D","B","D","D"];
  for(let i=0;i<6;i++){
    const doc=frame.contentDocument;
    assert(!doc.querySelector(".bilan-indicator")&&!doc.querySelector("meter"),"Aucun compteur pendant le choix");
    const input=doc.querySelector(`input[value="s${i+1}-${letters[i]}"]`);
    assert(input&&!input.disabled,"Réponse solo accessible");
    input.checked=true;input.dispatchEvent(new Event("change",{bubbles:true}));doc.querySelector("form").requestSubmit();
    await wait(()=>i===5?doc.querySelector(".dashboard-grid"):doc.querySelector(`input[value^="s${i+2}-"]`),"Situation suivante");
    if(i===2){await load();assert(frame.contentDocument.querySelector('input[value="s4-B"]'),"Reprise à la quatrième situation");}
  }
  const doc=frame.contentDocument;
  assert(doc.querySelectorAll(".bilan-indicator").length===4,"Six compteurs finaux");
  assert(doc.querySelector("#content").textContent.includes("Objectifs d’entraînement non atteints"),"Résultat défavorable");
  assert(doc.querySelector("#content").textContent.includes("7 h 30"),"Sommeil exact");
  assert(doc.documentElement.scrollWidth<=frame.clientWidth,"Aucun débordement mobile");
  await load();assert(frame.contentDocument.querySelector(".dashboard-grid"),"Bilan conservé après rechargement");
  frame.contentDocument.querySelector('.bilan-continue').click();
  assert(frame.contentDocument.querySelectorAll('.conclusion-grid article').length===4,'Conclusion avec quatre messages');
  assert(!frame.contentDocument.querySelector('.dashboard-grid'),'Conclusion sur une page distincte');
  assert(frame.contentDocument.body.textContent.includes("Être responsable, c'est aussi anticiper"),'Message central');
  frame.contentWindow.confirm=()=>false;
  frame.contentDocument.querySelector('.finish-activity').click();
  assert(localStorage.getItem('procyclean:mes-choix:solo:v2'),'Annulation conserve le parcours');
  const saved=localStorage.getItem('procyclean:mes-choix:solo:v2');
  frame.contentWindow.confirm=()=>true;frame.contentDocument.querySelector("#restart").click();
  assert(frame.contentDocument.querySelector('input[value="s1-A"]'),"Recommencer");
  assert(localStorage.getItem("other-activity-test")==="preserved","Autres activités intactes");
  localStorage.setItem('procyclean:mes-choix:solo:v2',saved); await load();
  frame.contentDocument.querySelector('.bilan-continue').click();
  frame.contentWindow.confirm=()=>true;
  frame.contentDocument.querySelector('.finish-activity').click();
  await wait(()=>!localStorage.getItem('procyclean:mes-choix:solo:v2'),'Parcours effacé');
  await wait(()=>frame.contentWindow.location.pathname.endsWith('/programme-procyclean/mes-choix.html'),'Retour au choix du mode');
  assert(localStorage.getItem('other-activity-test')==='preserved','Fin conserve les autres activités');
  document.querySelector("#result").textContent="PASS "+JSON.stringify({assertions,situations:6,resume:true,mobile:true});
}catch(error){document.querySelector("#result").textContent="FAIL "+error.stack;}
finally{frame?.remove();localStorage.removeItem("other-activity-test");}
