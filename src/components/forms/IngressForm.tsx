"use client";

import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  IngressConfig,
  IngressPathType,
  IngressRuleConfig,
  ServiceConfig,
} from "@/types/k8s";
import {
  Field,
  inputClass,
  inputErrorClass,
  SectionCard,
  selectClass,
} from "@/components/ui/Field";
import { KeyValueEditor } from "@/components/ui/KeyValueEditor";
import { Toggle } from "@/components/ui/Toggle";

interface IngressFormProps {
  ingress: IngressConfig;
  service: ServiceConfig;
  errors: Record<string, string>;
  onChange: (patch: Partial<IngressConfig>) => void;
  onGoToService: () => void;
}

function makeId(prefix: string): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? `${prefix}-${crypto.randomUUID()}`
    : `${prefix}-${Date.now()}`;
}

export function IngressForm({
  ingress,
  service,
  errors,
  onChange,
  onGoToService,
}: IngressFormProps) {
  const [tlsHostsDraft, setTlsHostsDraft] = useState(ingress.tls.hosts.join(", "));
  const defaultPort = service.ports[0]?.port ?? 80;

  const handleAddRule = () => {
    onChange({
      rules: [
        ...ingress.rules,
        {
          id: makeId("rule"),
          host: "app.example.com",
          paths: [
            {
              id: makeId("path"),
              path: "/",
              pathType: "Prefix",
              servicePort: defaultPort,
            },
          ],
        },
      ],
    });
  };

  const handleUpdateRule = (id: string, patch: Partial<IngressRuleConfig>) => {
    onChange({
      rules: ingress.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });
  };

  const handleRemoveRule = (id: string) => {
    onChange({ rules: ingress.rules.filter((r) => r.id !== id) });
  };

  const handleAddPath = (rule: IngressRuleConfig) => {
    handleUpdateRule(rule.id, {
      paths: [
        ...rule.paths,
        {
          id: makeId("path"),
          path: "/api",
          pathType: "Prefix",
          servicePort: defaultPort,
        },
      ],
    });
  };

  const handleRemovePath = (rule: IngressRuleConfig, pathId: string) => {
    handleUpdateRule(rule.id, {
      paths: rule.paths.filter((p) => p.id !== pathId),
    });
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title="Kubernetes Ingress"
        description="Expose HTTP/HTTPS routes pointing directly to your configured Service."
      >
        <Toggle
          id="ing-enabled"
          label="Generate ingress.yaml"
          checked={ingress.enabled}
          onChange={(enabled) => onChange({ enabled })}
        />

        {ingress.enabled && !service.enabled ? (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300">
            <span>Ingress requires Service to be enabled as a backend target.</span>
            <button
              type="button"
              onClick={onGoToService}
              className="shrink-0 rounded-md bg-rose-500/20 px-2.5 py-1 font-medium text-rose-200 hover:bg-rose-500/30"
            >
              Open Service
            </button>
          </div>
        ) : null}

        {ingress.enabled ? (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Ingress Name"
              htmlFor="ing-name"
              required
              error={errors["ingress.name"]}
            >
              <input
                id="ing-name"
                type="text"
                value={ingress.name}
                onChange={(e) => onChange({ name: e.target.value })}
                placeholder="web-api-ingress"
                className={`${inputClass} font-mono ${errors["ingress.name"] ? inputErrorClass : ""}`}
              />
            </Field>

            <Field
              label="Ingress Class Name"
              htmlFor="ing-class"
              error={errors["ingress.ingressClassName"]}
              hint="e.g. nginx, traefik, alb"
            >
              <input
                id="ing-class"
                type="text"
                value={ingress.ingressClassName}
                onChange={(e) => onChange({ ingressClassName: e.target.value })}
                placeholder="nginx"
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>
        ) : null}
      </SectionCard>

      {ingress.enabled ? (
        <>
          <SectionCard
            title="TLS Termination"
            description="Configure HTTPS certificate secret and hostnames."
          >
            <Toggle
              id="ing-tls-enabled"
              label="Enable TLS"
              checked={ingress.tls.enabled}
              onChange={(enabled) =>
                onChange({ tls: { ...ingress.tls, enabled } })
              }
            />

            {ingress.tls.enabled ? (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  label="TLS Secret Name"
                  htmlFor="ing-tls-secret"
                  required
                  error={errors["ingress.tls.secretName"]}
                >
                  <input
                    id="ing-tls-secret"
                    type="text"
                    value={ingress.tls.secretName}
                    onChange={(e) =>
                      onChange({
                        tls: { ...ingress.tls, secretName: e.target.value },
                      })
                    }
                    placeholder="web-api-tls"
                    className={`${inputClass} font-mono ${
                      errors["ingress.tls.secretName"] ? inputErrorClass : ""
                    }`}
                  />
                </Field>
                <Field
                  label="TLS Hosts"
                  htmlFor="ing-tls-hosts"
                  required
                  error={
                    errors["ingress.tls.hosts"] ?? errors["ingress.tls.hosts.0"]
                  }
                  hint="Comma-separated hostnames."
                >
                  <input
                    id="ing-tls-hosts"
                    type="text"
                    value={tlsHostsDraft}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setTlsHostsDraft(raw);
                      onChange({
                        tls: {
                          ...ingress.tls,
                          hosts: raw
                            .split(",")
                            .map((h) => h.trim())
                            .filter(Boolean),
                        },
                      });
                    }}
                    placeholder="api.example.com"
                    className={`${inputClass} font-mono`}
                  />
                </Field>
              </div>
            ) : null}
          </SectionCard>

          <SectionCard
            title="Routing Rules"
            description={`Backend traffic forwards to Service '${service.name}'.`}
            action={
              <button
                type="button"
                onClick={handleAddRule}
                className="inline-flex items-center gap-1 rounded-lg border border-[#2c3c5a] bg-[#141d31] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/50 hover:text-sky-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Add rule
              </button>
            }
          >
            {errors["ingress.rules"] ? (
              <p className="mb-3 text-xs text-rose-400">{errors["ingress.rules"]}</p>
            ) : null}

            <div className="space-y-4">
              {ingress.rules.map((rule, rIdx) => (
                <div
                  key={rule.id}
                  className="space-y-3 rounded-lg border border-[#1f2b42] bg-[#0b1220]/60 p-3.5"
                >
                  <div className="flex items-end gap-2">
                    <Field
                      label={`Host (Rule ${rIdx + 1})`}
                      error={errors[`ingress.rules.${rIdx}.host`]}
                      className="flex-1"
                    >
                      <input
                        type="text"
                        value={rule.host}
                        onChange={(e) =>
                          handleUpdateRule(rule.id, { host: e.target.value })
                        }
                        placeholder="api.example.com"
                        className={`${inputClass} font-mono text-xs ${
                          errors[`ingress.rules.${rIdx}.host`]
                            ? inputErrorClass
                            : ""
                        }`}
                      />
                    </Field>
                    <button
                      type="button"
                      onClick={() => handleRemoveRule(rule.id)}
                      aria-label="Remove ingress rule"
                      className="mb-0.5 rounded-lg p-2 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    {rule.paths.map((p, pIdx) => (
                      <div key={p.id} className="space-y-1">
                        <div className="grid grid-cols-[1fr_140px_100px_36px] items-center gap-2">
                          <input
                            type="text"
                            value={p.path}
                            onChange={(e) =>
                              handleUpdateRule(rule.id, {
                                paths: rule.paths.map((item) =>
                                  item.id === p.id
                                    ? { ...item, path: e.target.value }
                                    : item,
                                ),
                              })
                            }
                            placeholder="/"
                            aria-label={`Ingress path ${pIdx + 1}`}
                            className={`${inputClass} font-mono text-xs ${
                              errors[`ingress.rules.${rIdx}.paths.${pIdx}.path`]
                                ? inputErrorClass
                                : ""
                            }`}
                          />
                          <select
                            value={p.pathType}
                            onChange={(e) =>
                              handleUpdateRule(rule.id, {
                                paths: rule.paths.map((item) =>
                                  item.id === p.id
                                    ? {
                                        ...item,
                                        pathType: e.target.value as IngressPathType,
                                      }
                                    : item,
                                ),
                              })
                            }
                            aria-label={`Path type ${pIdx + 1}`}
                            className={`${selectClass} text-xs`}
                          >
                            <option value="Prefix">Prefix</option>
                            <option value="Exact">Exact</option>
                            <option value="ImplementationSpecific">
                              ImplementationSpecific
                            </option>
                          </select>
                          <select
                            value={p.servicePort}
                            onChange={(e) =>
                              handleUpdateRule(rule.id, {
                                paths: rule.paths.map((item) =>
                                  item.id === p.id
                                    ? {
                                        ...item,
                                        servicePort: Number.parseInt(
                                          e.target.value,
                                          10,
                                        ),
                                      }
                                    : item,
                                ),
                              })
                            }
                            aria-label={`Backend Service port ${pIdx + 1}`}
                            className={`${selectClass} font-mono text-xs ${
                              errors[
                                `ingress.rules.${rIdx}.paths.${pIdx}.servicePort`
                              ]
                                ? inputErrorClass
                                : ""
                            }`}
                          >
                            {service.ports.map((sp) => (
                              <option key={sp.id} value={sp.port}>
                                :{sp.port}
                              </option>
                            ))}
                            {!service.ports.some((sp) => sp.port === p.servicePort) ? (
                              <option value={p.servicePort}>
                                :{p.servicePort} (missing)
                              </option>
                            ) : null}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleRemovePath(rule, p.id)}
                            disabled={rule.paths.length <= 1}
                            aria-label="Remove path"
                            className="rounded-lg p-2 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        {errors[`ingress.rules.${rIdx}.paths.${pIdx}.path`] ||
                        errors[
                          `ingress.rules.${rIdx}.paths.${pIdx}.servicePort`
                        ] ? (
                          <p className="text-xs text-rose-400">
                            {errors[`ingress.rules.${rIdx}.paths.${pIdx}.path`] ??
                              errors[
                                `ingress.rules.${rIdx}.paths.${pIdx}.servicePort`
                              ]}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddPath(rule)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add path
                  </button>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Ingress Annotations"
            description="Controller-specific rules (e.g. cert-manager, rewrite-target, SSL redirect)."
          >
            <KeyValueEditor
              entries={ingress.annotations}
              onChange={(annotations) => onChange({ annotations })}
              keyPlaceholder="nginx.ingress.kubernetes.io/ssl-redirect"
              valuePlaceholder="true"
              addLabel="Add annotation"
              emptyText="No Ingress annotations configured."
              errorPrefix="ingress.annotations"
              errors={errors}
            />
          </SectionCard>
        </>
      ) : null}
    </div>
  );
}
