import { BACKUP_KIT_SAMPLE, isBackupKitSampleSource } from "@/lib/backup-kit";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
/** Fixed public sample redirect. Counts HTTP requests, not people/download completions.
 * No query, headers, identifying data, storage, cookies or payment call. */
export async function GET(_request: Request, { params }: { params: Promise<{source:string}> }) {
  const { source } = await params;
  if (!isBackupKitSampleSource(source)) return new Response(null, { status: 404, headers });
  console.info("[backup-kit] sample_request", source);
  return new Response(null, { status: 302, headers: { ...headers, Location: BACKUP_KIT_SAMPLE } });
}
