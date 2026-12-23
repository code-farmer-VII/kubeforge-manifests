"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import type { KeyValueEntry } from "@/types/k8s";
import { encodeUtf8Base64 } from "@/lib/k8s/builders/secret";
import { inputClass, inputErrorClass } from "./Field";

interface KeyValueEditorProps {
  entries: KeyValueEntry[];
  onChange: (entries: KeyValueEntry[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  addLabel?: string;
  emptyText?: string;
  secretValues?: boolean;
  showBase64Preview?: boolean;
  errorPrefix?: string;
  errors?: Record<string, string>;
}

export function KeyValueEditor({
  entries,
  onChange,
  keyPlaceholder = "KEY",
  valuePlaceholder = "value",
  addLabel = "Add entry",
  emptyText = "No entries added yet.",
  secretValues = false,
  showBase64Preview = false,
  errorPrefix,
  errors = {},
}: KeyValueEditorProps) {
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());

  const handleAdd = () => {
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `entry-${entries.length}-${Date.now()}`;
    onChange([...entries, { id, key: "", value: "" }]);
  };

  const handleUpdate = (
    id: string,
    field: "key" | "value",
    newValue: string,
  ) => {
    onChange(
      entries.map((entry) =>
        entry.id === id ? { ...entry, [field]: newValue } : entry,
      ),
    );
  };

  const handleRemove = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    onChange(entries.filter((entry) => entry.id !== id));
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-2.5">
      {entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#24324c] bg-[#0b1220]/50 px-3 py-4 text-center text-xs text-slate-500">
          {emptyText}
        </p>
      ) : (
        <div className="space-y-2">
          {entries.map((entry, idx) => {
            const keyErr = errorPrefix ? errors[`${errorPrefix}.${idx}.key`] : undefined;
            const valErr = errorPrefix ? errors[`${errorPrefix}.${idx}.value`] : undefined;
            const isRevealed = revealedIds.has(entry.id);

            return (
              <div key={entry.id} className="space-y-1">
                <div className="flex items-start gap-2">
                  <div className="w-[42%] min-w-0">
                    <input
                      type="text"
                      value={entry.key}
                      onChange={(e) => handleUpdate(entry.id, "key", e.target.value)}
                      placeholder={keyPlaceholder}
                      aria-label={`${keyPlaceholder} ${idx + 1}`}
                      autoComplete="off"
                      spellCheck={false}
                      className={`${inputClass} font-mono text-xs ${keyErr ? inputErrorClass : ""}`}
                    />
                  </div>
                  <div className="relative flex-1 min-w-0">
                    <input
                      type={secretValues && !isRevealed ? "password" : "text"}
                      value={entry.value}
                      onChange={(e) => handleUpdate(entry.id, "value", e.target.value)}
                      placeholder={valuePlaceholder}
                      aria-label={`${valuePlaceholder} ${idx + 1}`}
                      autoComplete="off"
                      spellCheck={false}
                      className={`${inputClass} font-mono text-xs ${
                        secretValues ? "pr-9" : ""
                      } ${valErr ? inputErrorClass : ""}`}
                    />
                    {secretValues ? (
                      <button
                        type="button"
                        onClick={() => toggleReveal(entry.id)}
                        title={isRevealed ? "Hide value" : "Reveal value"}
                        aria-label={isRevealed ? "Hide secret value" : "Reveal secret value"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                      >
                        {isRevealed ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(entry.id)}
                    aria-label="Remove entry"
                    className="mt-1 shrink-0 rounded-lg border border-transparent p-2 text-slate-500 transition-colors hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {keyErr || valErr ? (
                  <p className="text-xs text-rose-400">{keyErr ?? valErr}</p>
                ) : null}

                {showBase64Preview && isRevealed && entry.value ? (
                  <p className="truncate font-mono text-[11px] text-slate-500">
                    base64: {encodeUtf8Base64(entry.value)}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={handleAdd}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3c5a] bg-[#141d31] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:bg-[#1a2540] hover:text-sky-200"
      >
        <Plus className="h-3.5 w-3.5" />
        {addLabel}
      </button>
    </div>
  );
}
