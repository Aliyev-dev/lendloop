import Link from "next/link";
import { Show, SignInButton } from "@clerk/nextjs";
import { LoanTrack } from "@/components/loan-track";
import { Logo } from "@/components/logo";
import { PublicTools } from "@/components/public-tools";
import { CategoryIcon } from "@/components/category-icon";

export default function Home() {
  return (
    <>
      <header className="bg-surface border-line border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Logo />
        </div>
      </header>
      <main className="flex-1">
        <section className="bg-surface border-line border-b">
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 py-20 lg:grid-cols-[1.2fr_1fr] lg:py-28">
            <div>
              <h1 className="text-3xl leading-[1.15] font-semibold tracking-tight sm:text-[3.25rem]">
                <span className="block">Borrow what you need.</span>{" "}
                <span className="block">Lend what you don’t.</span>
              </h1>
              <p className="text-muted mt-6 max-w-md text-lg">
                LendLoop is a shared tool shelf for people who live near each
                other.
              </p>
              <div className="mt-10">
                <Show when="signed-out">
                  <SignInButton mode="modal" forceRedirectUrl="/dashboard">
                    <button className="btn btn-primary min-h-12 px-6 text-base">
                      Sign in to lend or borrow
                    </button>
                  </SignInButton>
                </Show>
                <Show when="signed-in">
                  <Link
                    href="/dashboard"
                    className="btn btn-primary min-h-12 px-6 text-base"
                  >
                    Open your dashboard
                  </Link>
                </Show>
              </div>
            </div>
            <ExampleLoan />
          </div>
        </section>
        <section className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="mb-8 text-2xl font-semibold tracking-tight">
            Tools your neighbours share
          </h2>
          <PublicTools />
        </section>
      </main>
    </>
  );
}

/** Shows what a loan looks like inside the app. The content is made up. */
function ExampleLoan() {
  return (
    <figure>
      <div className="card p-8">
        <div className="mb-8 flex items-center gap-4">
          <CategoryIcon category="garden" />
          <div>
            <p className="text-base font-semibold">Hedge trimmer</p>
            <p className="text-muted text-sm">Friday to Sunday</p>
          </div>
        </div>
        <LoanTrack status="approved" />
      </div>
      <figcaption className="text-muted mt-4 text-sm">
        An example loan. Both neighbours can see where the loan stands.
      </figcaption>
    </figure>
  );
}
