// @vitest-environment jsdom
import React from "react";
import {render,screen,cleanup} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import AccountPage from "@/app/account/page";
const h=vi.hoisted(()=>({row:null as null|{status:string;expires_at:string},access:false}));
vi.mock("@/lib/supabase/server",()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:"fixture",email:"fixture@example.invalid",user_metadata:{full_name:"Fixture"}}}})},from:()=>{const q={select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,in:()=>q,maybeSingle:async()=>({data:h.row}),update:()=>q};return q;}})}));
vi.mock("@/lib/creem",()=>({hasActiveProEntitlement:async()=>h.access,getSubscriptionByUserId:vi.fn()}));
vi.mock("@/lib/decision-report-availability",()=>({decisionReportAccessConfigured:()=>true}));
vi.mock("@/app/account/logout-button",()=>({default:()=>null}));
vi.mock("@/app/account/cancel-button",()=>({default:()=> <button>Cancel Subscription</button>}));
vi.mock("@/app/account/resume-button",()=>({default:()=> <button>Resume Subscription</button>}));
vi.mock("@/app/account/pending-refresher",()=>({default:()=>null}));
beforeEach(()=>{h.row=null;h.access=false;vi.stubGlobal("React",React)});
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
it("retains active subscription entitlement, renewal and cancellation and historical reports",async()=>{h.row={status:"active",expires_at:"2099-01-01T00:00:00Z"};h.access=true;render(await AccountPage({searchParams:Promise.resolve({})}));expect(screen.getByText("Active")).toBeTruthy();expect(screen.getByText("Renews")).toBeTruthy();expect(screen.getByRole("button",{name:"Cancel Subscription"})).toBeTruthy();expect(screen.getByRole("link",{name:"Open my decision reports"})).toBeTruthy();expect(screen.queryByText(/Upgrade to Pro/)).toBeNull()});
it("retains paid access during scheduled cancellation but not new purchase offers",async()=>{h.row={status:"scheduled_cancel",expires_at:"2099-01-01T00:00:00Z"};h.access=true;render(await AccountPage({searchParams:Promise.resolve({})}));expect(screen.getByText("Access until")).toBeTruthy();expect(screen.getByRole("button",{name:"Resume Subscription"})).toBeTruthy();expect(screen.queryByText(/Upgrade to Pro/)).toBeNull()});
it("hides resume for expired scheduled cancellation and keeps existing decision history",async()=>{h.row={status:"scheduled_cancel",expires_at:"2000-01-01T00:00:00Z"};h.access=false;render(await AccountPage({searchParams:Promise.resolve({})}));expect(screen.queryByRole("button",{name:"Resume Subscription"})).toBeNull();expect(screen.getByText(/New philosophy purchases are closed/)).toBeTruthy();expect(screen.getByRole("link",{name:"Open my decision reports"})).toBeTruthy()});
it("preserves return-from-checkout pending state without new payment CTA",async()=>{render(await AccountPage({searchParams:Promise.resolve({checkout:"success"})}));expect(screen.getByText(/confirming your subscription/)).toBeTruthy();expect(screen.queryByText(/Upgrade to Pro/)).toBeNull()});
