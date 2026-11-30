import { Skeleton } from "@/components/ui/skeleton";

function SkeletonCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
      {children}
    </div>
  );
}

export default function HomeLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:space-y-7 sm:px-8 sm:py-8">
      <p className="sr-only" role="status">
        Loading your dashboard
      </p>
      <div
        className="space-y-5 sm:space-y-7"
        aria-hidden="true"
        aria-busy="true"
      >
        <header className="flex items-center justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-8 w-52" />
          </div>
          <Skeleton className="size-10 rounded-xl" />
        </header>

        <SkeletonCard>
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-3 h-10 w-24" />
          <Skeleton className="mt-3 h-3 w-56 max-w-full" />
          <Skeleton className="mt-5 h-2.5 w-full rounded-full" />
          <Skeleton className="mt-3 h-3 w-40" />
        </SkeletonCard>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton
              key={index}
              className="h-16 rounded-xl border bg-card"
            />
          ))}
        </div>

        <SkeletonCard>
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-11 rounded-xl" />
            ))}
          </div>
        </SkeletonCard>

        <SkeletonCard>
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-8 w-24 rounded-md" />
          </div>
          <div className="mt-4 space-y-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="flex items-center gap-3 rounded-xl border p-3"
              >
                <Skeleton className="size-9 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
                <Skeleton className="size-8 rounded-md" />
              </div>
            ))}
          </div>
        </SkeletonCard>
      </div>
    </div>
  );
}
