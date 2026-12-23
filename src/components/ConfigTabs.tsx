"use client";

import React from "react";
import {
  Box,
  FileText,
  Globe,
  KeyRound,
  Network,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import type { KubeForgeConfig } from "@/types/k8s";
import type { ConfigSection } from "@/hooks/useKubeForge";

interface ConfigTabsProps {
  activeTab: ConfigSection;
  onSelect: (tab: ConfigSection) => void;
  config: KubeForgeConfig;
  sectionErrors: Record<ConfigSection, number>;
}

const TAB_ITEMS: Array<{
  id: ConfigSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "deployment", label: "Workload", icon: Box },
  { id: "envResources", label: "Env & Limits", icon: SlidersHorizontal },
  { id: "probesSecurity", label: "Probes & Sec", icon: ShieldCheck },
  { id: "service", label: "Service", icon: Network },
  { id: "configMap", label: "ConfigMap", icon: FileText },
  { id: "secret", label: "Secret", icon: KeyRound },
  { id: "ingress", label: "Ingress", icon: Globe },
];

export function ConfigTabs({
  activeTab,
  onSelect,
  config,
  sectionErrors,
}: ConfigTabsProps) {
  const isResourceEnabled = (id: ConfigSection): boolean | null => {
    switch (id) {
      case "service":
        return config.service.enabled;
      case "configMap":
        return config.configMap.enabled;
      case "secret":
        return config.secret.enabled;
      case "ingress":
        return config.ingress.enabled;
      default:
        return null;
    }
  };

  return (
    <nav
      aria-label="Kubernetes resource sections"
      className="flex gap-1.5 overflow-x-auto pb-1"
    >
      {TAB_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        const errCount = sectionErrors[item.id];
        const enabled = isResourceEnabled(item.id);

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            aria-current={active ? "page" : undefined}
            className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              active
                ? "border-sky-400/50 bg-sky-500/15 text-sky-200"
                : "border-[#1f2b42] bg-[#0e1525] text-slate-400 hover:border-[#2c3c5a] hover:text-slate-200"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{item.label}</span>
            {errCount > 0 ? (
              <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500/20 px-1 text-[10px] font-semibold text-rose-300">
                {errCount}
              </span>
            ) : enabled !== null ? (
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  enabled ? "bg-emerald-400" : "bg-slate-600"
                }`}
                title={enabled ? "Enabled" : "Disabled"}
              />
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
