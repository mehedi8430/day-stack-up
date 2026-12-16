import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export function LandingNav({ isAuthed }: { isAuthed: boolean }) {
  return (
    <header
      className="sticky top-0 z-30 border-b border-[#dce6e1] bg-[#f4f7f6]/90 backdrop-blur dark:border-[#2b3d38] dark:bg-[#101c1a]/90"
      style={{
        marginInline: "calc(50% - 50vw)",
        paddingInline: "calc(50vw - 50%)",
      }}
    >
      <div className="mx-auto flex h-16 w-full max-w-[80rem] items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <Link href="/landing" className="flex shrink-0 items-center gap-2">
          <Image
            src="/logo.svg"
            alt=""
            width={36}
            height={36}
            className="size-9 rounded-md sm:size-10"
            priority
          />
          <div className="flex flex-col items-start leading-none">
            <span className="text-lg font-bold tracking-tight sm:text-xl">
              DayStackUp
            </span>
          </div>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-1 sm:gap-2">
          <a
            href="#features"
            className="hidden rounded-md px-3 py-2 text-sm font-medium text-[#52645d] transition-colors hover:text-[#20312f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#246b58] sm:inline-flex dark:text-[#b6c8c0] dark:hover:text-white"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className="hidden rounded-md px-3 py-2 text-sm font-medium text-[#52645d] transition-colors hover:text-[#20312f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#246b58] md:inline-flex dark:text-[#b6c8c0] dark:hover:text-white"
          >
            How it works
          </a>
          {!isAuthed && (
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-[#20312f] transition-colors hover:bg-[#e6eeea] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#246b58] dark:text-[#e8f1ed] dark:hover:bg-[#21332e]"
            >
              Log in
            </Link>
          )}
          <Button
            asChild
            size="sm"
            className="h-9 bg-[#246b58] px-4 text-white hover:bg-[#1d5b49] focus-visible:ring-[#246b58]"
          >
            <Link href={isAuthed ? "/" : "/signup"}>
              {isAuthed ? "Open app" : "Start free"}
            </Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
