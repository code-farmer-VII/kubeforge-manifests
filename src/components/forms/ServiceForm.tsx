"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import type { PortProtocol, ServiceConfig, ServiceType } from "@/types/k8s";
import {
  Field,
  inputClass,
  inputErrorClass,
  SectionCard,
  selectClass,
} from "@/components/ui/Field";
import { KeyValueEditor } from "@/components/ui/KeyValueEditor";
import { Toggle } from "@/components/ui/Toggle";

interface ServiceFormProps {
  service: ServiceConfig;
  errors: Record<string, string>;
  onChange: (patch: Partial<ServiceConfig>) => void;
}

function makePortId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? `svc-port-${crypto.randomUUID()}`
    : `svc-port-${Date.now()}`;
}

export function ServiceForm({ service, errors, onChange }: ServiceFormProps) {
  const handleAddPort = () => {
    onChange({
      ports: [
        ...service.ports,
        {
          id: makePortId(),
          name: "",
          port: 80,
          targetPort: 8080,
          nodePort: null,
          protocol: "TCP",
        },
      ],
    });
  };

  const handleUpdatePort = (
    id: string,
    patch: Partial<{
      name: string;
      port: number;
      targetPort: number;
      nodePort: number | null;
      protocol: PortProtocol;
    }>,
  ) => {
    onChange({
      ports: service.ports.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  const handleRemovePort = (id: string) => {
    onChange({ ports: service.ports.filter((p) => p.id !== id) });
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title="Kubernetes Service"
        description="Expose your Deployment Pods inside or outside the cluster."
      >
        <Toggle
          id="svc-enabled"
          label="Generate service.yaml"
          description="Automatically wires selector labels to match your Deployment."
          checked={service.enabled}
          onChange={(enabled) => onChange({ enabled })}
        />

        {service.enabled ? (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Service Name"
              htmlFor="svc-name"
              required
              error={errors["service.name"]}
            >
              <input
                id="svc-name"
                type="text"
                value={service.name}
                onChange={(e) => onChange({ name: e.target.value })}
                placeholder="web-api"
                className={`${inputClass} font-mono ${errors["service.name"] ? inputErrorClass : ""}`}
              />
            </Field>

            <Field
              label="Service Type"
              htmlFor="svc-type"
              error={errors["service.type"]}
            >
              <select
                id="svc-type"
                value={service.type}
                onChange={(e) => onChange({ type: e.target.value as ServiceType })}
                className={selectClass}
              >
                <option value="ClusterIP">ClusterIP</option>
                <option value="NodePort">NodePort</option>
                <option value="LoadBalancer">LoadBalancer</option>
              </select>
            </Field>
          </div>
        ) : null}
      </SectionCard>

      {service.enabled ? (
        <>
          <SectionCard
            title="Port Mappings"
            description="Route Service ports to container targetPorts."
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
            {errors["service.ports"] ? (
              <p className="mb-3 text-xs text-rose-400">{errors["service.ports"]}</p>
            ) : null}

            <div className="space-y-3">
              {service.ports.map((p, idx) => (
                <div
                  key={p.id}
                  className="space-y-2 rounded-lg border border-[#1f2b42] bg-[#0b1220]/60 p-3"
                >
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Field label="Name" error={errors[`service.ports.${idx}.name`]}>
                      <input
                        type="text"
                        value={p.name}
                        onChange={(e) =>
                          handleUpdatePort(p.id, { name: e.target.value })
                        }
                        placeholder="http"
                        className={`${inputClass} font-mono text-xs`}
                      />
                    </Field>
                    <Field label="Service Port" error={errors[`service.ports.${idx}.port`]}>
                      <input
                        type="number"
                        min={1}
                        max={65535}
                        value={p.port}
                        onChange={(e) =>
                          handleUpdatePort(p.id, {
                            port: Number.isNaN(e.target.valueAsNumber)
                              ? 80
                              : e.target.valueAsNumber,
                          })
                        }
                        className={`${inputClass} font-mono text-xs`}
                      />
                    </Field>
                    <Field
                      label="Target Port"
                      error={errors[`service.ports.${idx}.targetPort`]}
                    >
                      <input
                        type="number"
                        min={1}
                        max={65535}
                        value={p.targetPort}
                        onChange={(e) =>
                          handleUpdatePort(p.id, {
                            targetPort: Number.isNaN(e.target.valueAsNumber)
                              ? 8080
                              : e.target.valueAsNumber,
                          })
                        }
                        className={`${inputClass} font-mono text-xs`}
                      />
                    </Field>
                    <Field label="Protocol">
                      <select
                        value={p.protocol}
                        onChange={(e) =>
                          handleUpdatePort(p.id, {
                            protocol: e.target.value as PortProtocol,
                          })
                        }
                        className={`${selectClass} text-xs`}
                      >
                        <option value="TCP">TCP</option>
                        <option value="UDP">UDP</option>
                        <option value="SCTP">SCTP</option>
                      </select>
                    </Field>
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    {service.type === "NodePort" ? (
                      <Field
                        label="NodePort (optional, 30000–32767)"
                        error={errors[`service.ports.${idx}.nodePort`]}
                      >
                        <input
                          type="number"
                          min={30000}
                          max={32767}
                          value={p.nodePort ?? ""}
                          onChange={(e) =>
                            handleUpdatePort(p.id, {
                              nodePort:
                                e.target.value === ""
                                  ? null
                                  : Number.parseInt(e.target.value, 10),
                            })
                          }
                          placeholder="Auto"
                          className={`${inputClass} max-w-[200px] font-mono text-xs`}
                        />
                      </Field>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemovePort(p.id)}
                      aria-label="Remove service port"
                      className="rounded-lg p-2 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Service Annotations"
            description="Useful for cloud load balancer annotations."
          >
            <KeyValueEditor
              entries={service.annotations}
              onChange={(annotations) => onChange({ annotations })}
              keyPlaceholder="service.beta.kubernetes.io/aws-load-balancer-type"
              valuePlaceholder="nlb"
              addLabel="Add annotation"
              emptyText="No Service annotations configured."
              errorPrefix="service.annotations"
              errors={errors}
            />
          </SectionCard>
        </>
      ) : null}
    </div>
  );
}
