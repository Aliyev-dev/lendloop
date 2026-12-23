"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAction } from "@/lib/use-action";
import { Badge, ErrorText, Loading } from "./ui";

const LINKS = [
  { href: "/dashboard", label: "All tools" },
  { href: "/dashboard/listings", label: "My listings" },
  { href: "/dashboard/requests", label: "My requests" },
  { href: "/dashboard/incoming", label: "Incoming requests" },
];
const ADMIN_LINK = { href: "/dashboard/admin", label: "Admin" };

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const store = useMutation(api.users.store);
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  const { error, run } = useAction();

  // Creates or refreshes this user's Convex row once per sign-in.
  useEffect(() => {
    if (isAuthenticated) void run(() => store());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  // Hiding the Admin tab is cosmetic. Convex rejects non-admins by itself.
  const links = me?.role === "admin" ? [...LINKS, ADMIN_LINK] : LINKS;

  return (
    <>
      <header className="bg-brand-dark text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <Link href="/" className="text-tape text-lg font-bold">
            LendLoop
          </Link>
          <nav
            aria-label="Main"
            className="order-last -mx-3 flex w-full flex-wrap gap-1 md:order-none md:mx-0 md:w-auto md:flex-1"
          >
            {links.map(({ href, label }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded px-3 py-2 text-sm font-medium whitespace-nowrap ${
                    active ? "bg-white/15" : "text-white/80 hover:text-white"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {me?.trustedLender && <Badge tone="yellow">Trusted Lender</Badge>}
            <UserButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
        {me ? (
          children
        ) : error ? (
          <ErrorText>{error}</ErrorText>
        ) : !isLoading && !isAuthenticated ? (
          <ErrorText>
            Could not connect your account. Reload the page or sign in again.
          </ErrorText>
        ) : (
          <Loading />
        )}
      </main>
    </>
  );
}
