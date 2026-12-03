import {expect,it} from "vitest";
import {arrivalIntakeLimit} from "../arrival-auto-preview-http.mjs";

it("keeps the customer cap; only the designated independent Preview buyer has bounded QA headroom",()=>{
  const qa="10000000-0000-4000-8000-000000000001";
  const config={mode:"test",origin:"https://preview.goeast.ai",testBuyer:qa,product:"prod_6mUIh9LkfcmjyuSLmfByO"};
  const env={VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:config.origin,ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb"};
  expect(arrivalIntakeLimit(config,qa,env)).toBe(8);
  expect(arrivalIntakeLimit(config,"another-user",env)).toBe(5);
  expect(arrivalIntakeLimit({...config,origin:"https://example.test"},qa,env)).toBe(5);
  expect(arrivalIntakeLimit({...config,mode:"live"},qa,env)).toBe(5);
  expect(arrivalIntakeLimit({...config,product:"prod_elsewhere"},qa,env)).toBe(5);
  expect(arrivalIntakeLimit(config,qa,{...env,VERCEL_ENV:"production"})).toBe(5);
  expect(arrivalIntakeLimit(config,qa,{...env,ARRIVAL_ORDERS_DB_PROJECT:"vdmpcrgpvjeuozbalbpt"})).toBe(5);
});
