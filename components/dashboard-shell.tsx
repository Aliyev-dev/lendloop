"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import {
  Inbox,
  LayoutGrid,
  Menu,
  Package,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { useAction } from "@/lib/use-action";
import { Logo } from "./logo";
import { ErrorText, PageLoading, TrustedLender } from "./ui";

const LINKS = [
  { href: "/dashboard", label: "All tools", icon: LayoutGrid },
  { href: "/dashboard/listings", label: "My listings", icon: Package },
  { href: "/dashboard/requests", label: "My requests", icon: Send },
  { href: "/dashboard/incoming", label: "Incoming requests", icon: Inbox },
];
const ADMIN_LINK = {
  href: "/dashboard/admin",
  label: "Admin",
  icon: ShieldCheck,
};

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const store = useMutation(api.users.store);
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  const { error, run } = useAction();
  const [menuOpen, setMenuOpen] = useState(false);

  // Creates or refreshes this user's Convex row once per sign-in.
  useEffect(() => {
    if (isAuthenticated) void run(() => store());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  // Hiding the Admin tab is cosmetic. Convex rejects non-admins by itself.
  const links = me?.role === "admin" ? [...LINKS, ADMIN_LINK] : LINKS;
  const MenuIcon = menuOpen ? X : Menu;

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="bg-surface border-line border-b lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex h-16 items-center justify-between px-6">
          <Link href="/">
            <Logo />
          </Link>
          <button
            className="btn btn-secondary px-2.5 lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="main-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <MenuIcon aria-hidden="true" className="size-5" />
          </button>
        </div>
        <div
          id="main-menu"
          className={`${menuOpen ? "flex" : "hidden"} flex-1 flex-col px-3 pb-4 lg:flex lg:pt-4`}
        >
          <nav aria-label="Main" className="space-y-1">
            {links.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-control flex min-h-10 items-center gap-3 px-3 text-sm font-medium transition-colors ${
                    active
                      ? "bg-brand-soft text-brand-strong"
                      : "text-muted hover:bg-sunken hover:text-ink"
                  }`}
                >
                  <Icon
                    aria-hidden="true"
                    className="size-4.5"
                    strokeWidth={1.75}
                  />
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-4 flex min-h-10 items-center gap-3 px-3 lg:mt-auto">
            <UserButton />
            {me && (
              <div className="min-w-0 leading-snug">
                <p className="truncate text-sm font-medium">{me.name}</p>
                {me.trustedLender && <TrustedLender />}
              </div>
            )}
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-6 py-10 lg:px-12 lg:py-14">
        <div className="mx-auto max-w-5xl">
          {me ? (
            children
          ) : error ? (
            <ErrorText>{error}</ErrorText>
          ) : !isLoading && !isAuthenticated ? (
            <ErrorText>
              Could not connect your account. Reload the page or sign in again.
            </ErrorText>
          ) : (
            <PageLoading />
          )}
        </div>
      </main>
    </div>
  );
}
