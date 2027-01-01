"use client";

import * as React from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { format, isToday } from "date-fns";
import { Check } from "lucide-react";
import { toKey } from "@/lib/date";
import { cn } from "@/lib/utils";
import { isHabitActive, type Habit } from "@/lib/types";
import type { ScheduleTimelines } from "@/types/habit-progress-types";
import { SortableRow } from "@/app/calendar/_components/sortable-row";

interface CalendarTableProps {
  days: Date[];
  habits: Habit[];
  completions: Record<string, boolean>;
  schedules: ScheduleTimelines;
  toggle: (habitId: string, date: Date) => void;
  onReorder: (ids: string[]) => void;
  onEdit: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
  onOpenNotes: (habit: Habit) => void;
  onArchive: (habit: Habit) => void;
  onRestore: (habit: Habit) => void;
}

export function CalendarTable({
  days,
  habits,
  completions,
  schedules,
  toggle,
  onReorder,
  onEdit,
  onDelete,
  onOpenNotes,
  onArchive,
  onRestore,
}: CalendarTableProps) {
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const activeIds = habits.filter(isHabitActive).map((habit) => habit.id);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const activeId = active.id as string;
    const overId = over.id as string;
    if (!activeIds.includes(activeId) || !activeIds.includes(overId)) return;
    const oldIndex = activeIds.indexOf(activeId);
    const newIndex = activeIds.indexOf(overId);
    if (oldIndex < 0 || newIndex < 0) return;
    onReorder(arrayMove(activeIds, oldIndex, newIndex));
  };

  const habitCol = isMobile ? 180 : 340;
  const dayCol = isMobile ? 40 : 48;
  const counterCol = isMobile ? 48 : 64;
  const cols = `${habitCol}px repeat(${days.length}, minmax(${dayCol}px, 1fr)) ${counterCol}px`;

  return (
    <div className="overflow-auto rounded-lg border">
      <div className="grid min-w-max" style={{ gridTemplateColumns: cols }}>
        {/* Header row */}
        <div className="sticky left-0 z-30 flex items-center border-b border-r bg-card px-3 py-3 font-semibold shadow-[2px_0_5px_-2px_rgba(0,0,0,0.2)]">
          Habit
        </div>
        {days.map((day) => {
          const todayCol = isToday(day);
          return (
            <div
              key={toKey(day)}
              className={cn(
                "flex flex-col items-center justify-center border-b border-r py-2 text-xs",
                todayCol && "bg-primary/10",
              )}
            >
              <span className="font-semibold uppercase text-muted-foreground">
                {format(day, "EEE")}
              </span>
              <span
                className={cn(
                  "mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm",
                  todayCol && "bg-primary font-bold text-primary-foreground",
                )}
              >
                {format(day, "d")}
              </span>
            </div>
          );
        })}
        <div className="sticky right-0 z-30 flex items-center justify-center border-b border-l bg-card py-3 font-semibold shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.2)]">
          <Check className="size-4" aria-hidden="true" />
          <span className="sr-only">Completed</span>
        </div>

        {/* Habit rows */}
        <div className="contents group">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={activeIds}
              strategy={verticalListSortingStrategy}
            >
              {habits.map((habit) => (
                <SortableRow
                  key={habit.id}
                  habit={habit}
                  days={days}
                  completions={completions}
                  timelines={schedules}
                  toggle={toggle}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onOpenNotes={onOpenNotes}
                  onArchive={onArchive}
                  onRestore={onRestore}
                  cols={cols}
                />
              ))}
            </SortableContext>
          </DndContext>
        </div>
      </div>
    </div>
  );
}
