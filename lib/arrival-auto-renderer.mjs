import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { arrivalPreviewRecipe } from "./arrival-auto-fixture.mjs";

const executeFile=promisify(execFile);
const renderer=fileURLToPath(new URL("../scripts/render-arrival-order.py",import.meta.url));
const idPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

async function readBounded(dir,name,limit){
  const path=join(dir,name);
  const info=await stat(path);
  if(!info.isFile()||info.size===0||info.size>limit) throw Error("Invalid renderer output size");
  return readFile(path);
}

/**
 * @param {string} orderId
 * @param {{env?: Record<string,string|undefined>, lookup?: (id:string)=>any, execute?: (file:string,args:string[],options:any)=>Promise<unknown>}} [options]
 */
export async function renderArrivalPreviewRecipe(orderId,{
  env=process.env,
  lookup=id=>arrivalPreviewRecipe(id)?.recipe,
  execute=executeFile,
}={}){
  if(process.env.VERCEL_ENV==="production"||env.VERCEL_ENV!=="preview"||env.ARRIVAL_ORDERS_MODE!=="test"){
    throw Error("Renderer requires Preview test mode");
  }
  const recipe=idPattern.test(orderId)?lookup(orderId):null;
  if(!recipe||recipe.purpose!=="qa"||recipe.orderId!==orderId) throw Error("Missing bound QA recipe");
  const dir=await mkdtemp(join(tmpdir(),"goeast-arrival-render-"));
  try{
    const input=join(dir,"recipe.json");
    await writeFile(input,JSON.stringify(recipe),{mode:0o600});
    // Deliberately do not pass DB, payment or mail credentials to the renderer.
    const childEnv=Object.fromEntries(["PATH","LANG","LC_ALL","GOEAST_LATIN_FONTS","GOEAST_CJK_FONT","GOEAST_CJK_INDEX"]
      .filter(key=>typeof env[key]==="string").map(key=>[key,env[key]]));
    await execute(env.PYTHON??"python",[renderer,input,dir],{timeout:30_000,killSignal:"SIGKILL",maxBuffer:65_536,env:childEnv});
    const manifest=JSON.parse((await readBounded(dir,"manifest.json",16_384)).toString("utf8"));
    if(manifest.orderId!==orderId||manifest.purpose!=="qa"||manifest.version!==recipe.version){
      throw Error("Renderer manifest not bound to QA job");
    }
    const files={};
    for(const [kind,name,limit] of [["pdf","report.pdf",2_000_000],["png","address.png",750_000]]){
      const data=await readBounded(dir,name,limit);
      const sha256=createHash("sha256").update(data).digest("hex");
      if(sha256!==manifest.sha256?.[kind]) throw Error("Renderer artifact hash mismatch");
      files[kind]={data,sha256};
    }
    return files;
  }finally{await rm(dir,{recursive:true,force:true});}
}
