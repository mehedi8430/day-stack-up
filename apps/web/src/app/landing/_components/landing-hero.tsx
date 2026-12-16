import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LandingPromoVideo } from "./landing-promo-video";

export function LandingHero({ isAuthed }: { isAuthed: boolean }) {
  return (
    <section className="py-14 sm:py-20 lg:py-24">
      <div className="grid items-center gap-12 lg:grid-cols-[0.88fr_1.12fr] lg:gap-14">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#246b58] dark:text-[#83c4a8]">
            A steadier way to show up
          </p>
          <h1 className="mt-4 max-w-xl text-[2.65rem] font-semibold leading-[1.08] tracking-[-0.045em] sm:text-6xl lg:text-[4.25rem]">
            Small habits,
            <br />
            made visible.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-[#52645d] sm:text-lg sm:leading-8 dark:text-[#b6c8c0]">
            Build a rhythm you can see. Track habits on a calendar, plan the
            day ahead, and give your focus time a place to land.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button
              asChild
              size="lg"
              className="h-12 bg-[#246b58] px-6 text-base text-white hover:bg-[#1d5b49] focus-visible:ring-[#246b58]"
            >
              <Link href={isAuthed ? "/" : "/signup"}>
                {isAuthed ? "Open your dashboard" : "Start for free"}
              </Link>
            </Button>
            <a
              href="#features"
              className="inline-flex h-12 items-center rounded-md px-4 text-sm font-semibold text-[#20312f] transition-colors hover:bg-[#e6eeea] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#246b58] dark:text-[#e8f1ed] dark:hover:bg-[#21332e]"
            >
              Explore the features
            </a>
          </div>
          <p className="mt-5 text-sm text-[#687970] dark:text-[#9caea6]">
            Free to use. Your progress stays yours.
          </p>
        </div>

        <div className="relative min-w-0">
          <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-[#dcebe5] sm:-inset-6 dark:bg-[#203a31]" />
          <LandingPromoVideo />
        </div>
      </div>
      <div className="mt-14 grid grid-cols-3 border-y border-[#dce6e1] py-5 text-center text-xs font-medium text-[#52645d] sm:mt-20 sm:text-sm dark:border-[#2b3d38] dark:text-[#b6c8c0]">
        <span>Build steady habits</span>
        <span className="border-x border-[#dce6e1] dark:border-[#2b3d38]">
          Plan the day
        </span>
        <span>Make progress visible</span>
      </div>
    </section>
  );
}
