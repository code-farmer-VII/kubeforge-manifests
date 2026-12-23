"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileCode2,
  Info,
  Layers,
} from "lucide-react";
import type { GenerateManifestsResult, ManifestFilename } from "@/types/k8s";
import { YamlHighlighter } from "./YamlHighlighter";

interface YamlPreviewPaneProps {
  generated: GenerateManifestsResult;
  isValid: boolean;
  errorCount: number;
}

type PreviewSelection = "all" | ManifestFilename;

export function YamlPreviewPane({
  generated,
  isValid,
  errorCount,
}: YamlPreviewPaneProps) {
  const [selected, setSelected] = useState<PreviewSelection>("deployment.yaml");
  const [copied, setCopied] = useState(false);
  const [warningsOpen, setWarningsOpen] = useState(true);

  const activeSelection = useMemo<PreviewSelection>(() => {
    if (selected === "all") return "all";
    const exists = generated.manifests.some((m) => m.filename === selected);
    return exists ? selected : "all";
  }, [generated.manifests, selected]);

  const activeYaml = useMemo(() => {
    if (activeSelection === "all") return generated.combinedYaml;
    return (
      generated.manifests.find((m) => m.filename === activeSelection)?.yaml ??
      generated.combinedYaml
    );
  }, [activeSelection, generated]);

  const activeFilename =
    activeSelection === "all" ? "k8s-manifests.yaml" : activeSelection;

  const lineCount = activeYaml.replace(/\n$/, "").split("\n").length;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeYaml);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  const handleDownloadSingle = () => {
    const blob = new Blob([activeYaml], { type: "application/x-yaml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = activeFilename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full min-h-[540px] flex-col overflow-hidden rounded-xl border border-[#1f2b42] bg-[#0a101d] lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-108px)]">
      {/* File tabs header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1f2b42] bg-[#0e1525] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Generated YAML manifests">
          <button
            type="button"
            role="tab"
            aria-selected={activeSelection === "all"}
            onClick={() => setSelected("all")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeSelection === "all"
                ? "bg-sky-500/15 text-sky-300 ring-1 ring-inset ring-sky-400/30"
                : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            All ({generated.manifests.length})
          </button>

          {generated.manifests.map((manifest) => (
            <button
              key={manifest.filename}
              type="button"
              role="tab"
              aria-selected={activeSelection === manifest.filename}
              onClick={() => setSelected(manifest.filename)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-mono text-xs transition-colors ${
                activeSelection === manifest.filename
                  ? "bg-sky-500/15 text-sky-300 ring-1 ring-inset ring-sky-400/30"
                  : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
              }`}
            >
              <FileCode2 className="h-3 w-3 shrink-0" />
              {manifest.filename}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden text-[11px] text-slate-500 sm:inline">
            {lineCount} lines
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md border border-[#24324c] bg-[#141d31] px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-sky-400/40 hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadSingle}
            title={`Download ${activeFilename}`}
            className="inline-flex items-center gap-1 rounded-md border border-[#24324c] bg-[#141d31] px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-sky-400/40 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            YAML
          </button>
        </div>
      </div>

      {/* Validation alert bar */}
      {!isValid ? (
        <div className="flex items-center gap-2 border-b border-rose-500/20 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>
            {errorCount} validation {errorCount === 1 ? "error" : "errors"} detected. Resolve highlighted fields before downloading ZIP or pushing to GitHub.
          </span>
        </div>
      ) : null}

      {/* YAML code viewport */}
      <div className="flex-1 overflow-auto bg-[#0a101d]">
        <YamlHighlighter code={activeYaml} />
      </div>

      {/* Advisories footer */}
      {generated.warnings.length > 0 ? (
        <div className="border-t border-[#1f2b42] bg-[#0e1525]">
          <button
            type="button"
            onClick={() => setWarningsOpen((prev) => !prev)}
            className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-slate-300 hover:bg-slate-800/40"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              Best-practice advisories ({generated.warnings.length})
            </span>
            {warningsOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
          {warningsOpen ? (
            <ul className="max-h-36 space-y-1.5 overflow-y-auto px-4 pb-3">
              {generated.warnings.map((w) => (
                <li
                  key={w.id}
                  className="flex items-start gap-2 rounded-lg bg-[#0a101d] px-2.5 py-1.5 text-[11.5px] leading-snug text-slate-300"
                >
                  {w.severity === "warning" ? (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  ) : (
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                  )}
                  <span>{w.message}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
