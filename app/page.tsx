import Link from "next/link";
import { Show, SignInButton } from "@clerk/nextjs";
import { PublicTools } from "@/components/public-tools";

export default function Home() {
  return (
    <main className="flex-1">
      <section className="bg-brand-dark text-white">
        <div className="mx-auto max-w-5xl px-5 py-16 sm:py-24">
          <p className="text-tape text-lg font-bold">LendLoop</p>
          <h1 className="mt-4 max-w-2xl text-4xl font-bold tracking-tight text-balance sm:text-6xl">
            Borrow what you need. Lend what you don&apos;t.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-white/80">
            Share tools with the people who live near you.
          </p>
          <div className="mt-8">
            <Show when="signed-out">
              <SignInButton mode="modal" forceRedirectUrl="/dashboard">
                <button className="btn bg-tape text-ink min-h-12 px-6 text-base hover:bg-white">
                  Sign in to lend or borrow
                </button>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <Link
                href="/dashboard"
                className="btn bg-tape text-ink min-h-12 px-6 text-base hover:bg-white"
              >
                Open your dashboard
              </Link>
            </Show>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-5xl px-5 py-12">
        <h2 className="mb-5 text-2xl font-bold tracking-tight">
          In the loop right now
        </h2>
        <PublicTools />
      </section>
    </main>
  );
}
