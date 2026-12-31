import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  const response = await updateSession(request);

  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  const isDev = process.env.NODE_ENV === "development";
  const scriptSrc = isDev
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://va.vercel-scripts.com"
    : "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com";
  const kitPath = "/china-airport-rail-backup-kit";
  const kitSandbox = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "feat/goeast-guide-first-pdf-kit-20261231" && request.nextUrl.pathname === kitPath;
  const kitLive = process.env.VERCEL_ENV === "production" && process.env.VERCEL_GIT_COMMIT_REF === "main" && process.env.GOEAST_KIT_LIVE_ENABLED === "true" && request.nextUrl.origin === "https://www.goeast.ai" && request.nextUrl.pathname === kitPath;
  const formAction = kitSandbox || kitLive ? "'self' https://creem.io https://www.creem.io https://checkout.creem.io" : "'self'";
  response.headers.set(
    "Content-Security-Policy",
    `default-src 'self'; ${scriptSrc}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https:; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self' https:; frame-ancestors 'self'; base-uri 'self'; form-action ${formAction}`
  );

  // Preview deployments (preview.goeast.ai, *.vercel.app) must never be indexed.
  // Production (www.goeast.ai) stays fully indexable.
  // VERCEL_ENV is set by Vercel: "production" | "preview" | "development".
  const isPreview =
    process.env.VERCEL_ENV === "preview" ||
    process.env.NEXT_PUBLIC_VERCEL_ENV === "preview" ||
    (request.headers.get("host") || "").endsWith("vercel.app");

  if (request.nextUrl.pathname.startsWith(kitPath + "/")) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  if (isPreview) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  } else if (request.nextUrl.pathname.startsWith("/login") || request.nextUrl.pathname.startsWith("/account")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
