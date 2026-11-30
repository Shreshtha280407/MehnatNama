import * as React from "react";
import { cn } from "@/lib/utils";

const fieldControlClass =
  "w-full rounded-[var(--radius)] border-[length:var(--border-width)] border-border-color bg-surface px-4 text-base text-ink outline-none placeholder:text-ink-secondary focus-visible:outline-none";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(fieldControlClass, "h-12", className)} {...props} />
  ),
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(fieldControlClass, "py-3", className)} {...props} />
));
Textarea.displayName = "Textarea";

interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export function Field({ label, htmlFor, hint, error, children, className }: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-bold text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-ink-secondary">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-bold text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
