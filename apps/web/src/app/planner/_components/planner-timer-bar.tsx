"use client";

import * as React from "react";
import {
  clampTimerBarPosition,
  parseTimerBarCollapsed,
  parseTimerBarPosition,
  TIMER_BAR_COLLAPSED_STORAGE_KEY,
  TIMER_BAR_POSITION_STORAGE_KEY,
  type TimerBarPosition,
  type TimerBarSize,
} from "@/lib/timer-bar-position";
import { cn } from "@/lib/utils";
import { useFocusStore } from "@/stores/focus.store";
import { PlannerTimerBarContent } from "./planner-timer-bar-content";

const DRAG_START_DISTANCE = 4;
const INTERACTIVE_DRAG_TARGET =
  "button, a, input, textarea, select, [role='button'], [contenteditable='true']";

type TimerBarDrag = {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  barSize: TimerBarSize;
  moved: boolean;
};

function getViewportSize(): TimerBarSize {
  return { width: window.innerWidth, height: window.innerHeight };
}

function persistTimerBarPosition(position: TimerBarPosition) {
  try {
    window.localStorage.setItem(
      TIMER_BAR_POSITION_STORAGE_KEY,
      JSON.stringify(position),
    );
  } catch {}
}

function persistTimerBarCollapsed(collapsed: boolean) {
  try {
    window.localStorage.setItem(
      TIMER_BAR_COLLAPSED_STORAGE_KEY,
      collapsed ? "1" : "0",
    );
  } catch {}
}

function readStoredTimerBarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return parseTimerBarCollapsed(
      window.localStorage.getItem(TIMER_BAR_COLLAPSED_STORAGE_KEY),
    );
  } catch {
    return false;
  }
}

export function PlannerTimerBar() {
  const activeSession = useFocusStore((s) => s.activeSession);
  const barRef = React.useRef<HTMLDivElement>(null);
  const dragRef = React.useRef<TimerBarDrag | null>(null);
  const positionRef = React.useRef<TimerBarPosition | null>(null);
  const [position, setPosition] = React.useState<TimerBarPosition | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(readStoredTimerBarCollapsed);

  const applyPosition = React.useCallback(
    (nextPosition: TimerBarPosition | null) => {
      positionRef.current = nextPosition;
      setPosition(nextPosition);
    },
    [],
  );

  const clearStalledDrag = React.useCallback(() => {
    const drag = dragRef.current;
    if (!drag) return;

    dragRef.current = null;
    setIsDragging(false);

    const currentPosition = positionRef.current;
    if (drag.moved && currentPosition) {
      persistTimerBarPosition(currentPosition);
    }
  }, []);

  const setBarRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      barRef.current = node;
      if (!node) return;

      // Touch-only devices keep the default dock; the saved spot targets
      // mouse/pen users who can drag the bar again.
      if (
        typeof window.matchMedia !== "function" ||
        !window.matchMedia("(pointer: fine)").matches
      ) {
        return;
      }

      let stored: string | null = null;
      try {
        stored = window.localStorage.getItem(TIMER_BAR_POSITION_STORAGE_KEY);
      } catch {
        return;
      }

      const savedPosition = parseTimerBarPosition(stored);
      if (!savedPosition) return;

      const rect = node.getBoundingClientRect();
      applyPosition(
        clampTimerBarPosition(savedPosition, getViewportSize(), {
          width: rect.width,
          height: rect.height,
        }),
      );
    },
    [applyPosition],
  );

  React.useEffect(() => {
    const handleResize = () => {
      const bar = barRef.current;
      const currentPosition = positionRef.current;
      if (!bar || !currentPosition) return;

      const rect = bar.getBoundingClientRect();
      applyPosition(
        clampTimerBarPosition(currentPosition, getViewportSize(), {
          width: rect.width,
          height: rect.height,
        }),
      );
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [applyPosition]);

  React.useEffect(() => {
    const bar = barRef.current;
    const currentPosition = positionRef.current;
    if (!bar || !currentPosition) return;

    const rect = bar.getBoundingClientRect();
    applyPosition(
      clampTimerBarPosition(currentPosition, getViewportSize(), {
        width: rect.width,
        height: rect.height,
      }),
    );
  }, [collapsed, applyPosition]);

  if (!activeSession) return null;

  const toggleCollapsed = () => {
    const nextCollapsed = !collapsed;
    setCollapsed(nextCollapsed);
    persistTimerBarCollapsed(nextCollapsed);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    if (event.button !== 0) return;

    const target = event.target as Element | null;
    if (target?.closest(INTERACTIVE_DRAG_TARGET)) return;

    const bar = barRef.current;
    if (!bar) return;

    const rect = bar.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left,
      originY: rect.top,
      barSize: { width: rect.width, height: rect.height },
      moved: false,
    };
    setIsDragging(true);
    bar.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    // A missed pointerup can leave the drag armed; a buttonless move means
    // the gesture is over, so commit the last rendered position.
    if (event.buttons === 0) {
      clearStalledDrag();
      return;
    }

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(deltaX, deltaY) < DRAG_START_DISTANCE) return;
      drag.moved = true;
    }

    event.preventDefault();
    applyPosition(
      clampTimerBarPosition(
        { x: drag.originX + deltaX, y: drag.originY + deltaY },
        getViewportSize(),
        drag.barSize,
      ),
    );
  };

  const finishDrag = (
    event: React.PointerEvent<HTMLDivElement>,
    persist: boolean,
  ) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    dragRef.current = null;
    setIsDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (!drag.moved || !persist) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const nextPosition = clampTimerBarPosition(
      {
        x: drag.originX + event.clientX - drag.startX,
        y: drag.originY + event.clientY - drag.startY,
      },
      getViewportSize(),
      { width: rect.width, height: rect.height },
    );

    applyPosition(nextPosition);
    persistTimerBarPosition(nextPosition);
  };

  return (
    <div
      ref={setBarRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finishDrag(event, true)}
      onPointerCancel={(event) => finishDrag(event, false)}
      onLostPointerCapture={clearStalledDrag}
      style={position ? { left: position.x, top: position.y } : undefined}
      className={cn(
        "fixed z-40",
        position
          ? collapsed
            ? "w-auto max-w-[calc(100vw-1.5rem)]"
            : "w-[calc(100vw-1.5rem)] max-w-md sm:w-[34rem] sm:max-w-none"
          : collapsed
            ? "bottom-[calc(4.5rem_+_env(safe-area-inset-bottom))] right-3 w-auto max-w-[calc(100vw-1.5rem)] sm:bottom-6 sm:right-6"
            : "inset-x-3 bottom-[calc(4.5rem_+_env(safe-area-inset-bottom))] mx-auto max-w-md sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[34rem] sm:max-w-none",
        "cursor-grab [&_a]:cursor-pointer [&_button]:cursor-pointer",
        isDragging &&
          "cursor-grabbing select-none [&_a]:cursor-grabbing [&_button]:cursor-grabbing",
      )}
    >
      <PlannerTimerBarContent
        session={activeSession}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
      />
    </div>
  );
}
