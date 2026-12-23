"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import type { GitHubStatusResponse } from "@/types/k8s";
import { useKubeForge } from "@/hooks/useKubeForge";
import { ConfigTabs } from "./ConfigTabs";
import { GitHubPushModal } from "./export/GitHubPushModal";
import { ConfigMapForm } from "./forms/ConfigMapForm";
import { EnvResourcesForm } from "./forms/EnvResourcesForm";
import { IngressForm } from "./forms/IngressForm";
import { ProbesSecurityForm } from "./forms/ProbesSecurityForm";
import { SecretForm } from "./forms/SecretForm";
import { ServiceForm } from "./forms/ServiceForm";
import { WorkloadForm } from "./forms/WorkloadForm";
import { Header } from "./Header";
import { YamlPreviewPane } from "./preview/YamlPreviewPane";

interface KubeForgeStudioProps {
  initialNotice?: { type: "success" | "error"; message: string } | null;
  openModalInitially?: boolean;
}

export function KubeForgeStudio({
  initialNotice = null,
  openModalInitially = false,
}: KubeForgeStudioProps) {
  const {
    config,
    activeTab,
    setActiveTab,
    validation,
    sectionErrors,
    generated,
    updateDeployment,
    updateService,
    updateConfigMap,
    updateSecret,
    updateIngress,
    resetConfig,
  } = useKubeForge();

  const [githubStatus, setGithubStatus] = useState<GitHubStatusResponse>({
    configured: false,
    connected: false,
    user: null,
  });
  const [githubModalOpen, setGithubModalOpen] = useState(openModalInitially);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(initialNotice);

  useEffect(() => {
    let cancelled = false;

    async function loadGitHubStatus() {
      try {
        const response = await fetch("/api/auth/github/status", {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as GitHubStatusResponse;
        if (!cancelled) {
          setGithubStatus(data);
        }
      } catch {
        // Keep default disconnected state on transient fetch failures.
      }
    }

    void loadGitHubStatus();

    if (initialNotice) {
      window.history.replaceState({}, "", window.location.pathname);
    }

    return () => {
      cancelled = true;
    };
  }, [initialNotice]);

  const handleDownloadZip = async () => {
    if (!validation.isValid) return;
    setIsDownloadingZip(true);
    setBanner(null);

    try {
      const response = await fetch("/api/manifests/zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, secretMode: "include" }),
      });

      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setBanner({
          type: "error",
          message: err.error ?? "Failed to generate ZIP archive.",
        });
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${config.deployment.name}-manifests.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setBanner({
        type: "error",
        message: "Network error while downloading manifest ZIP package.",
      });
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const handleDisconnectGitHub = async () => {
    try {
      await fetch("/api/auth/github/logout", { method: "POST" });
    } finally {
      setGithubStatus((prev) => ({
        ...prev,
        connected: false,
        user: null,
      }));
      setBanner({
        type: "success",
        message: "Disconnected GitHub account from KubeForge.",
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#080d17] text-[#edf2f9]">
      <Header
        manifestCount={generated.manifests.length}
        isValid={validation.isValid}
        errorCount={validation.errorCount}
        isDownloadingZip={isDownloadingZip}
        githubStatus={githubStatus}
        onDownloadZip={handleDownloadZip}
        onOpenGitHubModal={() => setGithubModalOpen(true)}
        onDisconnectGitHub={handleDisconnectGitHub}
        onReset={resetConfig}
      />

      <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6">
        {banner ? (
          <div
            role="status"
            className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
              banner.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/30 bg-rose-500/10 text-rose-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              )}
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="rounded p-1 opacity-80 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Configuration Studio */}
          <div className="space-y-4 lg:col-span-6">
            <ConfigTabs
              activeTab={activeTab}
              onSelect={setActiveTab}
              config={config}
              sectionErrors={sectionErrors}
            />

            {activeTab === "deployment" ? (
              <WorkloadForm
                deployment={config.deployment}
                errors={validation.errors}
                onChange={updateDeployment}
              />
            ) : activeTab === "envResources" ? (
              <EnvResourcesForm
                deployment={config.deployment}
                configMap={config.configMap}
                secret={config.secret}
                errors={validation.errors}
                onChange={updateDeployment}
              />
            ) : activeTab === "probesSecurity" ? (
              <ProbesSecurityForm
                deployment={config.deployment}
                errors={validation.errors}
                onChange={updateDeployment}
              />
            ) : activeTab === "service" ? (
              <ServiceForm
                service={config.service}
                errors={validation.errors}
                onChange={updateService}
              />
            ) : activeTab === "configMap" ? (
              <ConfigMapForm
                configMap={config.configMap}
                errors={validation.errors}
                onChange={updateConfigMap}
              />
            ) : activeTab === "secret" ? (
              <SecretForm
                secret={config.secret}
                errors={validation.errors}
                onChange={updateSecret}
              />
            ) : (
              <IngressForm
                ingress={config.ingress}
                service={config.service}
                errors={validation.errors}
                onChange={updateIngress}
                onGoToService={() => setActiveTab("service")}
              />
            )}
          </div>

          {/* Right: Live YAML Preview */}
          <div className="lg:col-span-6">
            <YamlPreviewPane
              generated={generated}
              isValid={validation.isValid}
              errorCount={validation.errorCount}
            />
          </div>
        </div>
      </main>

      {githubModalOpen ? (
        <GitHubPushModal
          onClose={() => setGithubModalOpen(false)}
          config={config}
          manifestFiles={generated.manifests.map((m) => m.filename)}
          githubStatus={githubStatus}
          onSessionExpired={() =>
            setGithubStatus((prev) => ({
              ...prev,
              connected: false,
              user: null,
            }))
          }
        />
      ) : null}
    </div>
  );
}
