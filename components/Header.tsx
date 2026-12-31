"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isTravelNavigation, TRIP_SERVICES_HREF } from "@/lib/travel-journey";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

export default function Header() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isSignIn = pathname === "/login";
  const isTravel = isTravelNavigation(pathname);
  const tripServicesHref = isHome ? "#airport-arrival" : pathname === "/pricing" ? "#travel-services" : TRIP_SERVICES_HREF;
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUser(data.user));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) =>
      setUser(session?.user ?? null),
    );
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [menuOpen]);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setMenuOpen(false);
  };

  const initial = user?.email?.charAt(0).toUpperCase() || "?";

  return (
    <header className="border-b border-sand bg-cream/90 backdrop-blur-sm sticky top-0 z-50">
      <nav className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="shrink-0 font-serif text-xl font-bold text-ink">
          GoEast<span className="text-china-red">.ai</span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-5 text-sm">
          {isTravel ? (
            <>
              <Link href={isHome ? "#arrival-home-guides" : "/china-travel-guide"} className="inline-flex min-h-11 shrink-0 items-center rounded-md bg-[#155548] px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#103d34] sm:px-3 sm:text-sm">
                Travel guides
              </Link>
              <Link href="/philosophers" className="hidden text-warm transition-colors hover:text-china-red md:inline-flex">
                Culture &amp; philosophy
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/philosophers"
                className="text-warm hover:text-china-red transition-colors hidden md:inline-block"
              >
                Philosophers
              </Link>
              <Link
                href="/iching"
                className={`text-warm hover:text-china-red transition-colors ${isSignIn ? "hidden md:inline-block" : ""}`}
              >
                I Ching
              </Link>
              <Link
                href="/ziwei"
                className={`text-warm hover:text-china-red transition-colors ${isSignIn ? "hidden md:inline-block" : ""}`}
              >
                Zi Wei
              </Link>
              <Link
                href="/glossary"
                className="text-warm hover:text-china-red transition-colors hidden lg:inline-block"
              >
                Glossary
              </Link>
              <Link
                href="/insights"
                className="text-warm hover:text-china-red transition-colors hidden sm:inline-block"
              >
                Insights
              </Link>
              <Link
                href="/skills"
                className="text-warm hover:text-china-red transition-colors hidden lg:inline-block"
              >
                Skills
              </Link>
              <Link
                href="/about"
                className="text-warm hover:text-china-red transition-colors hidden lg:inline-block"
              >
                About
              </Link>
            </>
          )}
          {!isTravel && (
            <Link
              href="/pricing"
              className={`text-warm hover:text-china-red transition-colors ${isHome ? "hidden min-[400px]:inline-block" : ""}`}
            >
              Pricing
            </Link>
          )}

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="w-8 h-8 rounded-full bg-china-red text-white text-sm font-medium flex items-center justify-center hover:bg-china-red/90 transition-colors cursor-pointer"
                aria-label="User menu"
              >
                {initial}
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-sm shadow-lg border border-sand py-1 z-50">
                  <div className="px-4 py-2 text-xs text-warm truncate border-b border-sand">
                    {user.email}
                  </div>
                  <Link
                    href="/account"
                    onClick={() => setMenuOpen(false)}
                    className="block px-4 py-2 text-sm text-ink hover:bg-cream/50 transition-colors"
                  >
                    Account
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 text-sm text-warm hover:bg-cream/50 transition-colors cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="text-warm hover:text-china-red transition-colors"
              >
                Sign In
              </Link>
              {!isTravel && !isSignIn && (
                <Link
                  href="/submit"
                  className="bg-china-red text-white px-4 py-1.5 rounded-sm text-sm hover:bg-china-red/90 transition-colors"
                >
                  Submit
                </Link>
              )}
            </>
          )}
          {isTravel && (
            <Link
              href={tripServicesHref}
              className="hidden min-h-11 shrink-0 items-center whitespace-nowrap rounded-md px-1.5 py-2 text-xs font-semibold text-[#155548] underline underline-offset-4 transition-colors hover:text-[#103d34] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#155548] min-[400px]:inline-flex sm:px-3 sm:text-sm"
            >
              Trip services
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
