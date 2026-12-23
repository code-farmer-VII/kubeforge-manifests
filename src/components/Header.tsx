"use client";

import React from "react";
import Image from "next/image";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  LogOut,
  RotateCcw,
} from "lucide-react";
import { GitHubIcon } from "@/components/ui/GitHubIcon";
import { KubeForgeLogo } from "@/components/ui/KubeForgeLogo";
import type { GitHubStatusResponse } from "@/types/k8s";

interface HeaderProps {
  manifestCount: number;
  isValid: boolean;
  errorCount: number;
  isDownloadingZip: boolean;
  githubStatus: GitHubStatusResponse;
  onDownloadZip: () => void;
  onOpenGitHubModal: () => void;
  onDisconnectGitHub: () => void;
  onReset: () => void;
}

export function Header({
  manifestCount,
  isValid,
  errorCount,
  isDownloadingZip,
  githubStatus,
  onDownloadZip,
  onOpenGitHubModal,
  onDisconnectGitHub,
  onReset,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#1f2b42] bg-[#080d17]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <KubeForgeLogo className="h-9 w-9 shrink-0 shadow-sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-[15px] font-semibold tracking-[0.01em] text-white">
                KubeForge
              </h1>
              <span
                aria-hidden="true"
                className="hidden h-3.5 w-px bg-[#2c3c5a] sm:inline-block"
              />
              <span className="hidden text-[10.5px] font-medium uppercase tracking-[0.08em] text-slate-400 sm:inline">
                Kubernetes Manifest Generator
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium tabular-nums">
              {isValid ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300/90">
                    Valid · {manifestCount}{" "}
                    {manifestCount === 1 ? "manifest" : "manifests"} ready
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                  <span className="text-rose-300">
                    {errorCount} validation {errorCount === 1 ? "error" : "errors"}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {githubStatus.connected && githubStatus.user ? (
            <div className="hidden items-center gap-2 rounded-lg border border-[#24324c] bg-[#0e1525] py-1 pl-2 pr-1.5 md:flex">
              <Image
                src={githubStatus.user.avatarUrl}
                alt={githubStatus.user.login}
                width={20}
                height={20}
                unoptimized
                className="h-5 w-5 rounded-full"
              />
              <span className="max-w-[120px] truncate text-xs font-medium text-slate-200">
                @{githubStatus.user.login}
              </span>
              <button
                type="button"
                onClick={onDisconnectGitHub}
                title="Disconnect GitHub"
                aria-label="Disconnect GitHub account"
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={onReset}
            title="Reset to default configuration"
            aria-label="Reset configuration"
            className="hidden items-center gap-1.5 rounded-lg border border-[#24324c] bg-[#0e1525] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-[#334668] hover:text-white sm:inline-flex"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>

          <button
            type="button"
            onClick={onDownloadZip}
            disabled={!isValid || isDownloadingZip}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3c5a] bg-[#141d31] px-3 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-sky-400/50 hover:bg-[#1a2540] disabled:cursor-not-allowed disabled:opacity-50 sm:px-3.5"
          >
            {isDownloadingZip ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Download ZIP</span>
            <span className="sm:hidden">ZIP</span>
          </button>

          <button
            type="button"
            onClick={onOpenGitHubModal}
            disabled={!isValid}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#326ce5] px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2a5cc4] disabled:cursor-not-allowed disabled:opacity-50 sm:px-3.5"
          >
            <GitHubIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Push to GitHub</span>
            <span className="sm:hidden">Push</span>
          </button>
        </div>
      </div>
    </header>
  );
}
