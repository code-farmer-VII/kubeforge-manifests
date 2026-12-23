"use client";

import React from "react";

interface FieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className = "",
}: FieldProps) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={htmlFor}
        className="flex items-center gap-1 text-[11.5px] font-medium tracking-[0.015em] text-slate-200"
      >
        <span>{label}</span>
        {required ? <span className="text-rose-400">*</span> : null}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-rose-400">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "w-full rounded-lg border border-[#24324c] bg-[#0b1220] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 transition-colors focus:border-sky-400/70 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-50";

export const inputErrorClass =
  "border-rose-500/70 focus:border-rose-400 focus:ring-rose-500/20";

export const selectClass =
  "w-full rounded-lg border border-[#24324c] bg-[#0b1220] px-3 py-2 text-sm text-slate-100 transition-colors focus:border-sky-400/70 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-50";

export function SectionCard({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[#1f2b42] bg-[#0e1525] p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[13.5px] font-semibold tracking-[-0.01em] text-slate-50">
            {title}
          </h3>
          {description ? (
            <p className="mt-0.5 text-xs text-slate-400">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
