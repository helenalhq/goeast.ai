import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {evaluateArrivalEligibility,hasPotentialArrivalRoute} from '../../lib/arrival-live-eligibility.mjs';
const raw=fs.readFileSync(new URL('./envelope.json',import.meta.url),'utf8');
const {active,previous}=JSON.parse(raw);
const digest=createHash('sha256').update(raw).digest('hex');
assert.equal(digest,'fcc2754dc172593bb0f9928cecdba1bbc63710020d0352a58d677ec031d2436e');
assert.equal(previous.version,'goeast-five-city-limited-2026-12-04-r2');
assert.deepEqual(active.entries.map(e=>e.airport).sort(),['CAN','CKG','PEK','PVG','TFU']);
let eligible=0, lateHeld=0, wrongTerminalHeld=0;
for(const [day,when] of [['08','07'],['10','09'],['11','10']])for(const e of active.entries){
 const now=new Date('2026-12-'+when+'T11:18:00Z');
 const trip={airport:e.airport,flight:'ZZ9001',hotel:e.aliases[0],date:'2026-12-'+day};
 const f={...trip,terminal:e.terminal,operatingFlight:'ZZ9001',origin:'HKG',localTime:'11:00',status:'scheduled',kind:'date_specific',source:{name:'offline fixture',url:'https://www.example.com/',checkedAt:now.toISOString()}};
 const judge=flight=>evaluateArrivalEligibility({trip,flight,registry:active,capacity:'available',now});
 assert.equal(judge(f).state,'eligible');eligible++;
 assert.equal(judge({...f,localTime:'23:55'}).state,'hold');lateHeld++;
 assert.equal(judge({...f,terminal:'INVALID'}).state,'hold');wrongTerminalHeld++;
}
assert.equal(hasPotentialArrivalRoute(active,new Date('2026-12-11T11:18:00Z')),false);
console.log(JSON.stringify({routePreview:'pass',digest,eligible,lateHeld,wrongTerminalHeld}));
