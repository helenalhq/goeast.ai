// @vitest-environment jsdom
import React from "react";
import {cleanup,render,screen} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import PricingPage from "./page";
import {isWorkDecisionEntry} from "@/lib/decision-report-entry";

// Pricing is an async Server Component. Pass a real-looking request header
// with a deterministic arrival boundary; no network or real checkout here.
vi.mock("next/headers",()=>({headers:async()=>new Headers({host:"www.goeast.ai"})}));
vi.mock("@/lib/arrival-orders-runtime",()=>({arrivalFiveCityVisible:()=>true,arrivalPublicOrderingOpen:async()=>false}));
vi.mock("@/lib/itinerary-preview/discovery",()=>({itineraryDiscoveryOpen:()=>false,ITINERARY_PATH:"/china-travel-cards/itinerary",ITINERARY_SERVICE_PATH:"/china-itinerary-review",ITINERARY_EXAMPLE:"/china-itinerary-review#example"}));
vi.mock("./pricing-client",()=>({default:({children}:{children:React.ReactNode})=><div>{children}</div>}));
vi.mock("./example-viewed",()=>({default:()=>null}));
vi.mock("@/components/TryIChingLink",()=>({default:()=>null}));

const ref="abcdefghijklmnopqrst";
const db=(role:string)=>"postgresql://"+role+"."+ref+":fixture@aws-0-us-east-1.pooler.supabase.com:6543/postgres";
const env={
  VERCEL_ENV:"production",VERCEL_GIT_COMMIT_REF:"main",
  DECISION_REPORT_LIVE_SETTLEMENT_ENABLED:"true",DECISION_REPORT_LIVE_CHECKOUT_ENABLED:"true",
  DECISION_REPORT_LIVE_PUBLIC_ENABLED:"true",DECISION_REPORT_LIVE_PHASE:"public",
  DECISION_REPORT_LIVE_CANARY_OWNER_ID:"43783acb-2e34-47d4-ae37-33330a3c9d4c",
  DECISION_REPORT_LIVE_ORIGIN:"https://www.goeast.ai",DECISION_REPORT_LIVE_DB_PROJECT_REF:ref,
  DECISION_REPORT_LIVE_APP_DATABASE_URL:db("p1_live_app"),DECISION_REPORT_LIVE_CALLBACK_DATABASE_URL:db("p1_live_callback"),
  DECISION_REPORT_LIVE_CREEM_PRODUCT_ID:"prod_pricingFixture",DECISION_REPORT_LIVE_CREEM_API_KEY:"creem_fixturePricingKey",
  DECISION_REPORT_LIVE_CREEM_WEBHOOK_SECRET:"fixture-vendor-signature",CREEM_PRODUCT_ID:"prod_fixturePro",
  DECISION_REPORT_LIVE_MODEL_CREDENTIAL_SOURCE:"existing_azure",DECISION_REPORT_LIVE_MODEL_BUDGET_ACK:"true",
  AZURE_OPENAI_MODEL:"existing-deployment",AZURE_OPENAI_API_KEY:"fixture-azure-config-key",
  AZURE_OPENAI_ENDPOINT:"https://resource.openai.azure.com/openai/v1",
};

beforeEach(()=>{
  vi.stubGlobal("React",React);
  for (const [name,value] of Object.entries(env)) vi.stubEnv(name,value);
});
afterEach(()=>{cleanup();vi.unstubAllEnvs();vi.unstubAllGlobals();});

describe("pricing: retired philosophy purchases",()=>{
  it("preserves travel products and hides all legacy sale CTAs even when former live configuration is enabled",async()=>{
    render(await PricingPage());
    const arrival=screen.getByRole("article",{name:"China Arrival Check"});
    const philosophy=screen.getByRole("heading",{name:"Free Chinese philosophy resources"});
    expect(arrival.compareDocumentPosition(philosophy)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("region",{name:"Career Decision Report"})).toBeNull();
    expect(screen.queryByText("$4.99")).toBeNull();
    expect(screen.queryByText("$1.99 USD")).toBeNull();
    expect(screen.queryByRole("link",{name:"Start a work decision"})).toBeNull();
    expect(screen.getByRole("link",{name:"Try a free reading →"}).getAttribute("href")).toBe("/consult");
    expect(screen.getByRole("link",{name:"Manage your account and past purchases →"}).getAttribute("href")).toBe("/account");
    expect(screen.getByRole("link",{name:"View toolkit and free sample →"}).getAttribute("href")).toBe("/china-airport-rail-backup-kit");
  });
  it("allowlists only one exact topic query token",()=>{
    expect(isWorkDecisionEntry("work-decision")).toBe(true);
    for (const value of [undefined,["work-decision"],"work-decision/","A work decision","WORK-DECISION","https://example.invalid"]){
      expect(isWorkDecisionEntry(value)).toBe(false);
    }
  });
});
