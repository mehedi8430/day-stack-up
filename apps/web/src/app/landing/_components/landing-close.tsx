import Link from "next/link";
import { Button } from "@/components/ui/button";

export function LandingClose({ isAuthed }: { isAuthed: boolean }) {
  return (
    <>
      <section className="py-12 sm:py-16">
        <div className="grid gap-8 rounded-xl bg-[#20312f] px-6 py-10 text-white sm:px-10 sm:py-12 lg:grid-cols-[1fr_auto] lg:items-center lg:px-12">
          <div>
            <h2 className="max-w-xl text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">
              Make your next good day easier to repeat.
            </h2>
            <p className="mt-3 max-w-xl leading-7 text-white/75">
              Start with a few habits, then build a routine that fits the way
              your week actually works.
            </p>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:mt-0">
            <Button
              asChild
              size="lg"
              className="h-12 bg-white px-6 text-base text-[#20312f] hover:bg-[#e7efeb] focus-visible:ring-white"
            >
              <Link href={isAuthed ? "/" : "/signup"}>
                {isAuthed ? "Open your dashboard" : "Start for free"}
              </Link>
            </Button>
            {!isAuthed && (
              <Link
                href="/login"
                className="inline-flex h-12 items-center rounded-md px-4 text-sm font-medium text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Log in
              </Link>
            )}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#dce6e1] py-8 dark:border-[#2b3d38]">
        <div className="flex flex-col items-start justify-between gap-4 text-sm text-[#687970] sm:flex-row sm:items-center dark:text-[#9caea6]">
          <p className="font-medium text-[#20312f] dark:text-[#e8f1ed]">
            DayStackUp
          </p>
          <nav
            aria-label="Footer navigation"
            className="flex items-center gap-5"
          >
            <a
              href="#features"
              className="rounded-sm hover:text-[#20312f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#246b58] dark:hover:text-white"
            >
              Features
            </a>
            {!isAuthed && (
              <Link
                href="/login"
                className="rounded-sm hover:text-[#20312f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#246b58] dark:hover:text-white"
              >
                Log in
              </Link>
            )}
            <Link
              href={isAuthed ? "/" : "/signup"}
              className="rounded-sm font-medium text-[#20312f] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#246b58] dark:text-[#e8f1ed]"
            >
              {isAuthed ? "Open app" : "Start free"}
            </Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
