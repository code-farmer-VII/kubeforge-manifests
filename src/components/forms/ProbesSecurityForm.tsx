"use client";

import React from "react";
import type { DeploymentConfig, ProbeConfig, ProbeType } from "@/types/k8s";
import {
  Field,
  inputClass,
  inputErrorClass,
  SectionCard,
  selectClass,
} from "@/components/ui/Field";
import { Toggle } from "@/components/ui/Toggle";

interface ProbesSecurityFormProps {
  deployment: DeploymentConfig;
  errors: Record<string, string>;
  onChange: (patch: Partial<DeploymentConfig>) => void;
}

function ProbeEditor({
  idPrefix,
  title,
  description,
  probe,
  errorPrefix,
  errors,
  onChange,
}: {
  idPrefix: string;
  title: string;
  description: string;
  probe: ProbeConfig;
  errorPrefix: string;
  errors: Record<string, string>;
  onChange: (probe: ProbeConfig) => void;
}) {
  return (
    <SectionCard title={title} description={description}>
      <div className="space-y-4">
        <Field label="Probe Type" htmlFor={`${idPrefix}-type`}>
          <select
            id={`${idPrefix}-type`}
            value={probe.type}
            onChange={(e) =>
              onChange({ ...probe, type: e.target.value as ProbeType })
            }
            className={selectClass}
          >
            <option value="none">Disabled</option>
            <option value="httpGet">HTTP GET</option>
            <option value="tcpSocket">TCP Socket</option>
          </select>
        </Field>

        {probe.type !== "none" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {probe.type === "httpGet" ? (
              <Field
                label="HTTP Path"
                htmlFor={`${idPrefix}-path`}
                error={errors[`${errorPrefix}.path`]}
              >
                <input
                  id={`${idPrefix}-path`}
                  type="text"
                  value={probe.path}
                  onChange={(e) => onChange({ ...probe, path: e.target.value })}
                  placeholder="/healthz"
                  className={`${inputClass} font-mono ${
                    errors[`${errorPrefix}.path`] ? inputErrorClass : ""
                  }`}
                />
              </Field>
            ) : null}

            <Field
              label="Port"
              htmlFor={`${idPrefix}-port`}
              error={errors[`${errorPrefix}.port`]}
            >
              <input
                id={`${idPrefix}-port`}
                type="number"
                min={1}
                max={65535}
                value={probe.port}
                onChange={(e) =>
                  onChange({
                    ...probe,
                    port: Number.isNaN(e.target.valueAsNumber)
                      ? 8080
                      : e.target.valueAsNumber,
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </Field>

            <Field
              label="Initial Delay (s)"
              htmlFor={`${idPrefix}-delay`}
              error={errors[`${errorPrefix}.initialDelaySeconds`]}
            >
              <input
                id={`${idPrefix}-delay`}
                type="number"
                min={0}
                max={3600}
                value={probe.initialDelaySeconds}
                onChange={(e) =>
                  onChange({
                    ...probe,
                    initialDelaySeconds: Number.isNaN(e.target.valueAsNumber)
                      ? 0
                      : e.target.valueAsNumber,
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </Field>

            <Field
              label="Period (s)"
              htmlFor={`${idPrefix}-period`}
              error={errors[`${errorPrefix}.periodSeconds`]}
            >
              <input
                id={`${idPrefix}-period`}
                type="number"
                min={1}
                max={3600}
                value={probe.periodSeconds}
                onChange={(e) =>
                  onChange({
                    ...probe,
                    periodSeconds: Number.isNaN(e.target.valueAsNumber)
                      ? 10
                      : e.target.valueAsNumber,
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </Field>

            <Field
              label="Timeout (s)"
              htmlFor={`${idPrefix}-timeout`}
              error={errors[`${errorPrefix}.timeoutSeconds`]}
            >
              <input
                id={`${idPrefix}-timeout`}
                type="number"
                min={1}
                max={300}
                value={probe.timeoutSeconds}
                onChange={(e) =>
                  onChange({
                    ...probe,
                    timeoutSeconds: Number.isNaN(e.target.valueAsNumber)
                      ? 3
                      : e.target.valueAsNumber,
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </Field>

            <Field
              label="Failure Threshold"
              htmlFor={`${idPrefix}-threshold`}
              error={errors[`${errorPrefix}.failureThreshold`]}
            >
              <input
                id={`${idPrefix}-threshold`}
                type="number"
                min={1}
                max={30}
                value={probe.failureThreshold}
                onChange={(e) =>
                  onChange({
                    ...probe,
                    failureThreshold: Number.isNaN(e.target.valueAsNumber)
                      ? 3
                      : e.target.valueAsNumber,
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>
        ) : null}
      </div>
    </SectionCard>
  );
}

export function ProbesSecurityForm({
  deployment,
  errors,
  onChange,
}: ProbesSecurityFormProps) {
  const sec = deployment.securityContext;

  return (
    <div className="space-y-4">
      <ProbeEditor
        idPrefix="readiness"
        title="Readiness Probe"
        description="Determines when the Pod is ready to receive Service traffic."
        probe={deployment.readinessProbe}
        errorPrefix="deployment.readinessProbe"
        errors={errors}
        onChange={(readinessProbe) => onChange({ readinessProbe })}
      />

      <ProbeEditor
        idPrefix="liveness"
        title="Liveness Probe"
        description="Restarts the container automatically if it becomes unresponsive."
        probe={deployment.livenessProbe}
        errorPrefix="deployment.livenessProbe"
        errors={errors}
        onChange={(livenessProbe) => onChange({ livenessProbe })}
      />

      <SectionCard
        title="Security Context"
        description="Pod and container hardening settings following least-privilege principles."
      >
        <div className="space-y-4">
          <Toggle
            id="sec-non-root"
            label="Run as Non-Root"
            description="Prevents container processes from running with UID 0."
            checked={sec.runAsNonRoot}
            onChange={(runAsNonRoot) =>
              onChange({ securityContext: { ...sec, runAsNonRoot } })
            }
          />
          <Toggle
            id="sec-ro-fs"
            label="Read-Only Root Filesystem"
            description="Mounts the container root filesystem as read-only."
            checked={sec.readOnlyRootFilesystem}
            onChange={(readOnlyRootFilesystem) =>
              onChange({ securityContext: { ...sec, readOnlyRootFilesystem } })
            }
          />
          <Toggle
            id="sec-priv-esc"
            label="Allow Privilege Escalation"
            description="Recommended disabled (false) to block setuid escalation."
            checked={sec.allowPrivilegeEscalation}
            onChange={(allowPrivilegeEscalation) =>
              onChange({ securityContext: { ...sec, allowPrivilegeEscalation } })
            }
          />
          <Field
            label="Run As User (UID)"
            htmlFor="sec-run-as-user"
            error={errors["deployment.securityContext.runAsUser"]}
            hint="Optional numeric UID (e.g. 10001)."
          >
            <input
              id="sec-run-as-user"
              type="number"
              min={0}
              value={sec.runAsUser ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                onChange({
                  securityContext: {
                    ...sec,
                    runAsUser: val === "" ? null : Number.parseInt(val, 10),
                  },
                });
              }}
              placeholder="10001"
              className={`${inputClass} max-w-[200px] font-mono ${
                errors["deployment.securityContext.runAsUser"]
                  ? inputErrorClass
                  : ""
              }`}
            />
          </Field>
        </div>
      </SectionCard>
    </div>
  );
}
