import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const VERSION_SLOT_PATTERN = [
  1, 0, 0, 2, 0, 1, 0, 0, 1, 0, 2, 0, 1, 0, 0, 1, 0, 1, 0, 0, 2, 0, 1, 0,
  0, 1, 0, 2, 0, 1, 0, 0, 1, 0, 1, 0, 0, 2, 0, 1, 0, 0,
];

interface ContentCalendarSkeletonProps {
  month: string;
  days: string[];
}

export function ContentCalendarSkeleton({
  month,
  days,
}: ContentCalendarSkeletonProps) {
  return (
    <Card aria-busy="true">
      <p className="sr-only" role="status">
        Loading calendar versions
      </p>
      <CardContent className="p-3 sm:p-5" aria-hidden="true">
        <div className="overflow-x-auto">
          <div className="min-w-[42rem]">
            <div className="grid grid-cols-7 border-b">
              {WEEKDAYS.map((day) => (
                <p
                  key={day}
                  className="px-2 py-3 text-center text-xs font-medium text-muted-foreground"
                >
                  {day}
                </p>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day, index) => {
                const belongsToMonth = day.slice(0, 7) === month;
                const slotCount =
                  VERSION_SLOT_PATTERN[index % VERSION_SLOT_PATTERN.length];
                return (
                  <div
                    key={day}
                    className={`min-h-28 border-b border-r p-2 ${
                      belongsToMonth ? "bg-background" : "bg-muted/30"
                    }`}
                  >
                    <span
                      className={`text-xs font-medium ${
                        belongsToMonth
                          ? "text-muted-foreground"
                          : "text-muted-foreground/60"
                      }`}
                    >
                      {Number(day.slice(-2))}
                    </span>
                    <div className="mt-2 space-y-1">
                      {Array.from({ length: slotCount }, (_, slotIndex) => (
                        <Skeleton key={slotIndex} className="h-9 rounded-md" />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
