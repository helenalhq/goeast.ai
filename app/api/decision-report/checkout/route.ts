// Retired new-purchase endpoint. Existing report status, fulfillment and webhooks
// remain independent; this route never touches credentials or the provider.
export async function POST(_request: Request) {
  return Response.json({ error: "New philosophy purchases are closed. Existing customers can manage their account." }, { status: 410, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } });
}
