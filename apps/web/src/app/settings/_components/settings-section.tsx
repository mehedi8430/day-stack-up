import * as React from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { SettingsSectionId } from "./settings-sections";

interface SettingsSectionProps {
  id: SettingsSectionId;
  title: string;
  description?: string;
  children: React.ReactNode;
}

export function SettingsSection({
  id,
  title,
  description,
  children,
}: SettingsSectionProps) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <div className="space-y-1">
        <h2 className="text-base font-semibold leading-6">{title}</h2>
        {description ? (
          <p className="max-w-prose text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function SettingsBox({ children }: { children: React.ReactNode }) {
  return <div className="divide-y rounded-md border bg-card">{children}</div>;
}

export function SettingsRow({
  className,
  children,
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-4 py-4", className)}>{children}</div>;
}

export function SettingsFooter({
  className,
  children,
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-end gap-3 bg-muted/40 px-4 py-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

interface SettingsFieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}

export function SettingsField({
  label,
  htmlFor,
  hint,
  children,
}: SettingsFieldProps) {
  return (
    <div>
      <Label htmlFor={htmlFor} className="font-semibold">
        {label}
      </Label>
      {hint ? (
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
      <div className="mt-2">{children}</div>
    </div>
  );
}
