"use client";

import React from "react";
import type { ConfigMapConfig } from "@/types/k8s";
import {
  Field,
  inputClass,
  inputErrorClass,
  SectionCard,
} from "@/components/ui/Field";
import { KeyValueEditor } from "@/components/ui/KeyValueEditor";
import { Toggle } from "@/components/ui/Toggle";

interface ConfigMapFormProps {
  configMap: ConfigMapConfig;
  errors: Record<string, string>;
  onChange: (patch: Partial<ConfigMapConfig>) => void;
}

export function ConfigMapForm({ configMap, errors, onChange }: ConfigMapFormProps) {
  return (
    <div className="space-y-4">
      <SectionCard
        title="ConfigMap"
        description="Store non-sensitive configuration key-value pairs decoupled from container images."
      >
        <Toggle
          id="cm-enabled"
          label="Generate configmap.yaml"
          checked={configMap.enabled}
          onChange={(enabled) => onChange({ enabled })}
        />

        {configMap.enabled ? (
          <div className="mt-5 space-y-5">
            <Field
              label="ConfigMap Name"
              htmlFor="cm-name"
              required
              error={errors["configMap.name"]}
            >
              <input
                id="cm-name"
                type="text"
                value={configMap.name}
                onChange={(e) => onChange({ name: e.target.value })}
                placeholder="web-api-config"
                className={`${inputClass} font-mono ${errors["configMap.name"] ? inputErrorClass : ""}`}
              />
            </Field>

            <div className="space-y-3 rounded-lg border border-[#1f2b42] bg-[#0b1220]/50 p-4">
              <Toggle
                id="cm-envfrom"
                label="Mount all keys via envFrom"
                description="Injects every ConfigMap key as an environment variable in the Deployment."
                checked={configMap.mountAsEnvFrom}
                onChange={(mountAsEnvFrom) => onChange({ mountAsEnvFrom })}
              />
              <Toggle
                id="cm-volume"
                label="Mount as read-only Volume"
                description="Exposes each ConfigMap entry as a file inside the container."
                checked={configMap.mountAsVolume}
                onChange={(mountAsVolume) => onChange({ mountAsVolume })}
              />
              {configMap.mountAsVolume ? (
                <Field
                  label="Mount Path"
                  htmlFor="cm-mount-path"
                  required
                  error={errors["configMap.mountPath"]}
                >
                  <input
                    id="cm-mount-path"
                    type="text"
                    value={configMap.mountPath}
                    onChange={(e) => onChange({ mountPath: e.target.value })}
                    placeholder="/etc/config"
                    className={`${inputClass} font-mono ${
                      errors["configMap.mountPath"] ? inputErrorClass : ""
                    }`}
                  />
                </Field>
              ) : null}
            </div>
          </div>
        ) : null}
      </SectionCard>

      {configMap.enabled ? (
        <SectionCard
          title="Configuration Data"
          description="Non-secret key-value pairs."
        >
          <KeyValueEditor
            entries={configMap.data}
            onChange={(data) => onChange({ data })}
            keyPlaceholder="LOG_LEVEL"
            valuePlaceholder="info"
            addLabel="Add config entry"
            emptyText="No ConfigMap entries defined yet."
            errorPrefix="configMap.data"
            errors={errors}
          />
        </SectionCard>
      ) : null}
    </div>
  );
}
