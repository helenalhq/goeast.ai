import { BACKUP_KIT_PATH } from "@/lib/backup-kit";
export const dynamic = "force-dynamic";
const channels = new Set(["bluesky","x","partner","linkedin","reddit"]);
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
/** A fixed channel landing redirect. Does not retain or pass through query data. */
export async function GET(_request: Request, {params}: {params: Promise<{channel:string}>}) {
  const {channel}=await params;
  if(!channels.has(channel)) return new Response(null,{status:404,headers});
  console.info("[backup-kit] channel_request",channel);
  return new Response(null,{status:302,headers:{...headers,Location:BACKUP_KIT_PATH}});
}
