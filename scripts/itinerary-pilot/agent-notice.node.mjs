import assert from "node:assert/strict";
import {test} from "node:test";
import {createAgentNotice} from "../../lib/itinerary-preview/agent-notice.mjs";

test("the approved internal notice cannot reach any other order or address",async()=>{
 const id="0b345adc-1234-4321-8000-012345678901", other="0a345adc-1234-4321-8000-012345678901";
 const grant="qa1."+"1".repeat(64), calls=[];
 const config={order:id,key:"re_fixture_only_key0",fetcher:async(u,r)=>{
  calls.push({u,r,mail:JSON.parse(r.body)});
  return Response.json({id:"verified-internal-mail-fixture"});
 }};
 assert.equal(createAgentNotice({...config,order:"bad"}),null);
 assert.equal(createAgentNotice({...config,key:""}),null);
 const n=createAgentNotice(config);
 assert.equal(n.canSend(other),false);
 await assert.rejects(()=>n.send({id:other,grant}));
 await assert.rejects(()=>n.send({id,grant:"copy-paste"}));
 assert.equal(calls.length,0);
 await n.send({id,grant});
 await n.send({id,grant});
 assert.equal(calls[0].u,"https://api.resend.com/emails");
 assert.equal(calls[0].r.redirect,"error");
 assert.equal(calls[0].r.headers["Idempotency-Key"],calls[1].r.headers["Idempotency-Key"]);
 assert.equal(calls[0].mail.from,"goeast@chinamed.cc");
 assert.deepEqual(calls[0].mail.to,["pcliu.fd@gmail.com"]);
 assert.equal(calls[0].mail.subject,"[GoEast Itinerary Preview] Paid "+id);
 assert.equal(calls[0].mail.text,"这是 GoEast Preview 的测试付款，未实际扣款。仅供 Emma 接单联测。订单号："+id+"。本单临时授权："+grant+"。");
});
