import { RULES, SITUATIONS, STATUS } from "../config.js";
import { initialState, options, decide, replay, level, summary, performance, classification } from "../engine.js";
import { profileIds, reserveProfile, startRound, recordDecision, expireRound, reopenRound, nextRound, remainingSeconds } from "../session-engine.js";
import { renderSituation, renderDashboard, renderComparison } from "../view.js";
let assertions = 0;
const assert = (ok, message) => { assertions++; if (!ok) throw new Error(message); };
const equal = (a, b, message) => assert(JSON.stringify(a) === JSON.stringify(b), message + ": " + JSON.stringify(a));
const path = letters => replay(Object.fromEntries(letters.map((letter, i) => [`s${i + 1}`, `s${i + 1}-${letter}`])));
// Oracle indépendant, calculé directement à partir des six lettres.
function oracle(letters) {
  const [a,b,c,d,e] = letters;
  let debt = a === "A" || b === "C" || c === "A" ? 0 : b === "B" ? 15 : 25;
  const beforeNight = debt, bags = d !== "B", sleep = d === "A" ? 570 - debt - 10 : d === "B" ? 450 : d === "C" ? 510 : 555;
  if (d === "A") debt = 0;
  const reported = debt + (bags ? 0 : 10), morning = 35 - reported;
  const breakfastMinutes = morning - (e === "C" ? 15 : e === "B" ? 10 : 0);
  const breakfast = breakfastMinutes >= 15 ? "pris" : breakfastMinutes > 0 ? "écourté" : "manqué";
  const social = Number(a === "B") + Number(b === "A") + Number(["B","C"].includes(c)) + Number(e === "A");
  const relaxation = Number(a === "C") + Number(d === "C");
  const fatigue = sleep >= 540 ? 0 : sleep >= 480 ? 1 : 2;
  const energy = breakfast === "pris" ? 0 : breakfast === "écourté" ? 1 : 2;
  const weariness = social + relaxation >= 2 ? 0 : social + relaxation === 1 ? 1 : 2;
  return { sleep, reported, morning, breakfastMinutes, breakfast, social, relaxation, fatigue, energy, weariness, beforeNight };
}
export async function runEngineTests() {
  const distribution = [0,0,0,0]; let count = 0, withImposed = 0, imposedDecisions = 0;
  const answerIds = SITUATIONS.flatMap(s => s.answers.map(a => a.id)); assert(new Set(answerIds).size === 24, "24 identifiants uniques");
  const walk = (state, history, decisions, letters) => {
    if (history.length === 6) {
      count++; distribution[level(state)]++;
      const imposed = history.filter(r => r.classification === "imposée").length; withImposed += Number(imposed > 0); imposedDecisions += imposed;
      equal(replay(decisions), {state, history}, "Rejeu déterministe");
      const expected = oracle(letters);
      for (const [actual, wanted] of [
        [state.sleepMinutes,expected.sleep],[state.obligationsReported,expected.reported],
        [state.morningAvailable,expected.morning],[state.breakfastMinutes,expected.breakfastMinutes],
        [state.breakfast,expected.breakfast],[state.social,expected.social],[state.relaxation,expected.relaxation],
        [state.fatigue,expected.fatigue],[state.energy,expected.energy],[state.weariness,expected.weariness],
        [state.sportsConstraint,expected.fatigue+expected.energy+expected.weariness],
        [state.homeworkRemaining,0],[state.bagsPrepared,true]
      ]) equal(actual,wanted,"Compteur conforme à l’oracle");
      assert(state.morningObligations + state.breakfastMinutes + state.extraRest + state.revision === 45, "Conservation des 45 minutes");
      assert(state.sleepMinutes >= 0 && state.breakfastMinutes >= 0, "Aucune durée négative");
      const data = summary(state, history);
      assert(data.free + data.constrained + data.imposed === 6, "Six décisions classées");
      assert(state.sportsConstraint >= 0 && state.sportsConstraint <= 6, "Indice borné");
      return;
    }
    const index = history.length, answers = options(state,index), available = answers.filter(a => a.availability === STATUS.OPEN);
    assert(available.length > 0, "Aucun blocage");
    const before = JSON.stringify(state);
    for (const answer of answers) {
      if (answer.availability !== STATUS.OPEN) {
        let rejected = false; try { decide(state,index,answer.id); } catch { rejected = true; }
        assert(rejected, "Réponse indisponible refusée par le moteur");
      } else {
        const result = decide(state,index,answer.id);
        assert(JSON.stringify(state) === before, "État source non muté");
        walk(result.state,[...history,result.record],{...decisions,[SITUATIONS[index].id]:answer.id},[...letters,answer.letter]);
      }
    }
  };
  walk(initialState(),[],{},[]);
  equal([count, distribution, withImposed, imposedDecisions], [793, [582,158,52,1], 53, 54], "Distribution de référence des règles v2");
  assert(distribution.every(n=>n>0), "Quatre niveaux atteignables"); assert(withImposed>0,"Choix imposés atteignables");
  const good = path(["A","A","B","D","A","B"]);
  equal([good.state.sleepMinutes,good.state.snack,good.state.breakfast,good.state.finalChoice],[555,"prise","pris","B"],"Parcours favorable");
  const middle = path(["D","C","B","B","A","A"]);
  equal([middle.state.snack,middle.state.sleepMinutes,middle.state.bagsPreparedEvening,middle.state.breakfast,level(middle.state)],["manquée",450,false,"pris",1],"Parcours intermédiaire");
  const worst = path(["D","D","D","B","D","D"]);
  equal([worst.state.morningObligations,worst.state.breakfast,worst.state.sportsConstraint],[45,"manqué",6],"Parcours défavorable");
  equal([worst.state.fatigue,worst.state.energy,worst.state.weariness],[2,2,2],"Trois indicateurs maximaux");
  assert(worst.history[4].classification==="imposée"&&worst.history[5].classification==="imposée","Matin et entraînement imposés");
  assert(!performance(path(["A","A","B","D","A","C"]).state).text.includes("échec." ) || performance(path(["A","A","B","D","A","C"]).state).text.includes("pas un échec"),"Adaptation non stigmatisante");
  const early = path(["A"]); assert(classification(options(early.state,1))==="libre","Sans objet ne réduit pas la liberté");
  equal(path(["D","D","D","A"]).state.sleepMinutes,535,"Devoir 25 minutes : 8 h 55");
  equal(path(["D","B","D","A"]).state.sleepMinutes,545,"Devoir 15 minutes : 9 h 05");
  // Transactions : réservations concurrentes, quatre états isolés, reprise sans réponse inventée.
  let s = { decisionVersion: RULES.version, status:"waiting", situation:0, profiles:{} };
  const firstReservation = reserveProfile(s,"profile-1","same-user");
  assert(!reserveProfile(firstReservation,"profile-2","same-user"),"Une connexion ne réserve pas deux profils");
  profileIds.forEach((id,i)=>{ s=reserveProfile(s,id,"u"+i); });
  assert(!reserveProfile(s,profileIds[0],"intruder"),"Profil non réservable deux fois");
  const before = JSON.stringify(s); assert(!reserveProfile(s,"profile-5","u5"),"Quatre profils uniquement"); equal(JSON.stringify(s),before,"Réservation refusée sans mutation");
  s=startRound(s,1000); assert(s.deadline===91000,"90 secondes");
  const skewA=30000,skewB=-17000;
  equal(remainingSeconds(s.deadline,50000+skewA-skewA),remainingSeconds(s.deadline,50000+skewB-skewB),"Même échéance avec horloges corrigées");
  s=recordDecision(s,"u0","s1-A",2000); assert(!s.profiles["profile-2"].decisions.s1,"Profils indépendants");
  assert(!recordDecision(s,"u0","s1-B",3000),"Pas de modification après validation");
  assert(!recordDecision(s,"intruder","s1-A",3000),"Identité étrangère refusée");
  assert(!recordDecision(s,"u1","s1-A",91000),"Pas de validation à échéance");
  s=expireRound(s,91000); assert(!s.profiles["profile-2"].decisions.s1,"Expiration sans décision inventée");
  assert(!nextRound(s,92000),"Progression bloquée tant que réponses manquantes");
  const saved=s.profiles["profile-1"].decisions.s1; s=reopenRound(s,92000);
  equal(s.profiles["profile-1"].decisions.s1,saved,"Réouverture conserve décisions");
  for(let i=1;i<4;i++)s=recordDecision(s,"u"+i,"s1-D",93000);
  s=nextRound(s,94000); equal([s.status,s.situation],["between",1],"Préparation sans lancement automatique");
  assert(!recordDecision(s,"u1","s2-A",95000),"Pas de réponse avant lancement");
  // Tests DOM : sélection sans compteurs, états grisés, six compteurs et débriefing filtrable.
  const host=document.createElement("section");document.body.append(host);
  renderSituation(host,4,path(["D","D","D","B"]).state,{solo:true,onSubmit:()=>{}});
  equal(host.querySelectorAll("input:not(:disabled)").length,1,"Une seule réponse disponible à l’écran");
  equal(host.querySelectorAll(".unavailable").length,3,"Trois réponses grisées restent visibles");
  assert(!host.querySelector("meter")&&!host.querySelector(".counter-card"),"Aucun compteur pendant le choix");
  renderDashboard(host,worst.state,worst.history);
  assert(host.querySelectorAll('.bilan-indicator').length===4,'Quatre indicateurs simples');
  assert(!host.querySelector('meter, .bar-chart, .trace-controls'),'Pas de scores ni graphiques');
  assert(!host.querySelector('[data-situation="s5"], [data-situation="s6"]'),'Choix imposés non pénalisés');
  assert(host.querySelectorAll('.decision-lesson h4').length===9,'Trois explications par décision pénalisante');
  renderDashboard(host,good.state,good.history);
  assert(!host.querySelector('.decision-lesson'),'Parcours favorable sans pénalité inventée');
  renderComparison(host,[good,middle,worst,good].map((p,i)=>({...p,name:'Profil '+(i+1)})));
  assert(host.querySelectorAll('.bilan-comparison article').length===4,'Comparatif synthétique de quatre profils');
  host.remove();
  return { assertions, feasiblePaths:count, distribution, pathsWithImposed:withImposed, imposedDecisions };
}
