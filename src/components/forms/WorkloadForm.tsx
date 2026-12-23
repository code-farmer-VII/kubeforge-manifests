"use client";

import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  DeploymentConfig,
  DeploymentStrategyType,
  ImagePullPolicy,
  PortProtocol,
} from "@/types/k8s";
import {
  Field,
  inputClass,
  inputErrorClass,
  SectionCard,
  selectClass,
} from "@/components/ui/Field";
import { KeyValueEditor } from "@/components/ui/KeyValueEditor";

interface WorkloadFormProps {
  deployment: DeploymentConfig;
  errors: Record<string, string>;
  onChange: (patch: Partial<DeploymentConfig>) => void;
}

function makeId(prefix: string): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? `${prefix}-${crypto.randomUUID()}`
    : `${prefix}-${Date.now()}`;
}

export function WorkloadForm({ deployment, errors, onChange }: WorkloadFormProps) {
  const [pullSecretsDraft, setPullSecretsDraft] = useState(
    deployment.imagePullSecrets.join(", "),
  );
  const [commandDraft, setCommandDraft] = useState(deployment.command.join(" "));
  const [argsDraft, setArgsDraft] = useState(deployment.args.join("\n"));

  const handleAddPort = () => {
    onChange({
      ports: [
        ...deployment.ports,
        { id: makeId("port"), name: "", containerPort: 8080, protocol: "TCP" },
      ],
    });
  };

  const handleUpdatePort = (
    id: string,
    patch: Partial<{ name: string; containerPort: number; protocol: PortProtocol }>,
  ) => {
    onChange({
      ports: deployment.ports.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  const handleRemovePort = (id: string) => {
    onChange({ ports: deployment.ports.filter((p) => p.id !== id) });
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title="Deployment Identity & Image"
        description="Core metadata, container image reference, and replica scaling."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Deployment Name"
            htmlFor="dep-name"
            required
            error={errors["deployment.name"]}
          >
            <input
              id="dep-name"
              type="text"
              value={deployment.name}
              onChange={(e) => onChange({ name: e.target.value })}
              placeholder="web-api"
              className={`${inputClass} font-mono ${errors["deployment.name"] ? inputErrorClass : ""}`}
            />
          </Field>

          <Field
            label="Namespace"
            htmlFor="dep-namespace"
            required
            error={errors["deployment.namespace"]}
          >
            <input
              id="dep-namespace"
              type="text"
              value={deployment.namespace}
              onChange={(e) => onChange({ namespace: e.target.value })}
              placeholder="production"
              className={`${inputClass} font-mono ${errors["deployment.namespace"] ? inputErrorClass : ""}`}
            />
          </Field>

          <Field
            label="Container Image"
            htmlFor="dep-image"
            required
            error={errors["deployment.image"]}
            hint="Pin an immutable tag or @sha256 digest."
            className="sm:col-span-2"
          >
            <input
              id="dep-image"
              type="text"
              value={deployment.image}
              onChange={(e) => onChange({ image: e.target.value })}
              placeholder="ghcr.io/org/service:1.0.0"
              className={`${inputClass} font-mono ${errors["deployment.image"] ? inputErrorClass : ""}`}
            />
          </Field>

          <Field
            label="Container Name"
            htmlFor="dep-container-name"
            required
            error={errors["deployment.containerName"]}
          >
            <input
              id="dep-container-name"
              type="text"
              value={deployment.containerName}
              onChange={(e) => onChange({ containerName: e.target.value })}
              placeholder="web-api"
              className={`${inputClass} font-mono ${errors["deployment.containerName"] ? inputErrorClass : ""}`}
            />
          </Field>

          <Field
            label="Image Pull Policy"
            htmlFor="dep-pull-policy"
            error={errors["deployment.imagePullPolicy"]}
          >
            <select
              id="dep-pull-policy"
              value={deployment.imagePullPolicy}
              onChange={(e) =>
                onChange({ imagePullPolicy: e.target.value as ImagePullPolicy })
              }
              className={selectClass}
            >
              <option value="IfNotPresent">IfNotPresent</option>
              <option value="Always">Always</option>
              <option value="Never">Never</option>
            </select>
          </Field>

          <Field
            label="Replicas"
            htmlFor="dep-replicas"
            required
            error={errors["deployment.replicas"]}
          >
            <input
              id="dep-replicas"
              type="number"
              min={0}
              max={1000}
              value={deployment.replicas}
              onChange={(e) =>
                onChange({
                  replicas: Number.isNaN(e.target.valueAsNumber)
                    ? 0
                    : e.target.valueAsNumber,
                })
              }
              className={`${inputClass} font-mono ${errors["deployment.replicas"] ? inputErrorClass : ""}`}
            />
          </Field>

          <Field
            label="Rollout Strategy"
            htmlFor="dep-strategy"
            error={errors["deployment.strategyType"]}
          >
            <select
              id="dep-strategy"
              value={deployment.strategyType}
              onChange={(e) =>
                onChange({
                  strategyType: e.target.value as DeploymentStrategyType,
                })
              }
              className={selectClass}
            >
              <option value="RollingUpdate">RollingUpdate</option>
              <option value="Recreate">Recreate</option>
            </select>
          </Field>

          {deployment.strategyType === "RollingUpdate" ? (
            <>
              <Field
                label="Max Surge"
                htmlFor="dep-max-surge"
                error={errors["deployment.maxSurge"]}
                hint="Integer or percentage (e.g. 25% or 1)"
              >
                <input
                  id="dep-max-surge"
                  type="text"
                  value={deployment.maxSurge}
                  onChange={(e) => onChange({ maxSurge: e.target.value })}
                  className={`${inputClass} font-mono ${errors["deployment.maxSurge"] ? inputErrorClass : ""}`}
                />
              </Field>
              <Field
                label="Max Unavailable"
                htmlFor="dep-max-unavailable"
                error={errors["deployment.maxUnavailable"]}
                hint="Integer or percentage (e.g. 0 or 25%)"
              >
                <input
                  id="dep-max-unavailable"
                  type="text"
                  value={deployment.maxUnavailable}
                  onChange={(e) => onChange({ maxUnavailable: e.target.value })}
                  className={`${inputClass} font-mono ${errors["deployment.maxUnavailable"] ? inputErrorClass : ""}`}
                />
              </Field>
            </>
          ) : null}
        </div>
      </SectionCard>

      <SectionCard
        title="Container Ports"
        description="Ports exposed by the application container."
        action={
          <button
            type="button"
            onClick={handleAddPort}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2c3c5a] bg-[#141d31] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/50 hover:text-sky-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Add port
          </button>
        }
      >
        {deployment.ports.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#24324c] bg-[#0b1220]/50 px-3 py-4 text-center text-xs text-slate-500">
            No container ports defined.
          </p>
        ) : (
          <div className="space-y-2.5">
            {deployment.ports.map((port, idx) => (
              <div key={port.id} className="space-y-1">
                <div className="grid grid-cols-[1fr_110px_100px_36px] items-center gap-2">
                  <input
                    type="text"
                    value={port.name}
                    onChange={(e) =>
                      handleUpdatePort(port.id, { name: e.target.value })
                    }
                    placeholder="http"
                    aria-label={`Port name ${idx + 1}`}
                    className={`${inputClass} font-mono text-xs ${
                      errors[`deployment.ports.${idx}.name`] ? inputErrorClass : ""
                    }`}
                  />
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    value={port.containerPort}
                    onChange={(e) =>
                      handleUpdatePort(port.id, {
                        containerPort: Number.isNaN(e.target.valueAsNumber)
                          ? 0
                          : e.target.valueAsNumber,
                      })
                    }
                    aria-label={`Container port ${idx + 1}`}
                    className={`${inputClass} font-mono text-xs ${
                      errors[`deployment.ports.${idx}.containerPort`]
                        ? inputErrorClass
                        : ""
                    }`}
                  />
                  <select
                    value={port.protocol}
                    onChange={(e) =>
                      handleUpdatePort(port.id, {
                        protocol: e.target.value as PortProtocol,
                      })
                    }
                    aria-label={`Port protocol ${idx + 1}`}
                    className={`${selectClass} text-xs`}
                  >
                    <option value="TCP">TCP</option>
                    <option value="UDP">UDP</option>
                    <option value="SCTP">SCTP</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRemovePort(port.id)}
                    aria-label="Remove container port"
                    className="rounded-lg p-2 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {errors[`deployment.ports.${idx}.name`] ||
                errors[`deployment.ports.${idx}.containerPort`] ? (
                  <p className="text-xs text-rose-400">
                    {errors[`deployment.ports.${idx}.name`] ??
                      errors[`deployment.ports.${idx}.containerPort`]}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Pod Identity & Entrypoint"
        description="Optional ServiceAccount, registry pull secrets, command, and arguments."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="ServiceAccount Name"
            htmlFor="dep-sa"
            error={errors["deployment.serviceAccountName"]}
            hint="Leave blank for default."
          >
            <input
              id="dep-sa"
              type="text"
              value={deployment.serviceAccountName}
              onChange={(e) => onChange({ serviceAccountName: e.target.value })}
              placeholder="web-api-sa"
              className={`${inputClass} font-mono ${errors["deployment.serviceAccountName"] ? inputErrorClass : ""}`}
            />
          </Field>

          <Field
            label="Image Pull Secrets"
            htmlFor="dep-pull-secrets"
            error={errors["deployment.imagePullSecrets.0"]}
            hint="Comma-separated secret names."
          >
            <input
              id="dep-pull-secrets"
              type="text"
              value={pullSecretsDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setPullSecretsDraft(raw);
                onChange({
                  imagePullSecrets: raw
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                });
              }}
              placeholder="ghcr-creds"
              className={`${inputClass} font-mono`}
            />
          </Field>

          <Field
            label="Command Override"
            htmlFor="dep-command"
            hint="Space-separated tokens (optional)."
          >
            <input
              id="dep-command"
              type="text"
              value={commandDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setCommandDraft(raw);
                onChange({
                  command: raw
                    .split(/\s+/)
                    .map((s) => s.trim())
                    .filter(Boolean),
                });
              }}
              placeholder="node server.js"
              className={`${inputClass} font-mono text-xs`}
            />
          </Field>

          <Field
            label="Args Override"
            htmlFor="dep-args"
            hint="One argument per line (optional)."
          >
            <textarea
              id="dep-args"
              rows={2}
              value={argsDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setArgsDraft(raw);
                onChange({
                  args: raw
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean),
                });
              }}
              placeholder="--port=8080"
              className={`${inputClass} font-mono text-xs`}
            />
          </Field>
        </div>
      </SectionCard>

      <SectionCard
        title="Custom Labels & Annotations"
        description="Additional Kubernetes metadata merged onto the Deployment."
      >
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-xs font-medium text-slate-300">Labels</p>
            <KeyValueEditor
              entries={deployment.labels}
              onChange={(labels) => onChange({ labels })}
              keyPlaceholder="team"
              valuePlaceholder="platform"
              addLabel="Add label"
              emptyText="Standard app.kubernetes.io/* labels are added automatically."
              errorPrefix="deployment.labels"
              errors={errors}
            />
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-slate-300">Annotations</p>
            <KeyValueEditor
              entries={deployment.annotations}
              onChange={(annotations) => onChange({ annotations })}
              keyPlaceholder="example.com/owner"
              valuePlaceholder="backend"
              addLabel="Add annotation"
              emptyText="No custom annotations configured."
              errorPrefix="deployment.annotations"
              errors={errors}
            />
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
