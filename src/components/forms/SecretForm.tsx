"use client";

import React from "react";
import { ShieldAlert } from "lucide-react";
import type { SecretConfig } from "@/types/k8s";
import {
  Field,
  inputClass,
  inputErrorClass,
  SectionCard,
} from "@/components/ui/Field";
import { KeyValueEditor } from "@/components/ui/KeyValueEditor";
import { Toggle } from "@/components/ui/Toggle";

interface SecretFormProps {
  secret: SecretConfig;
  errors: Record<string, string>;
  onChange: (patch: Partial<SecretConfig>) => void;
}

export function SecretForm({ secret, errors, onChange }: SecretFormProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div>
          <p className="font-semibold text-amber-100">
            Security Notice — Base64 Is Encoding, Not Encryption
          </p>
          <p className="mt-1 text-amber-200/80">
            Values entered here stay strictly in browser memory (never saved to
            localStorage or a database). When pushing to GitHub, you can redact
            Secret values with placeholders before committing.
          </p>
        </div>
      </div>

      <SectionCard
        title="Secret"
        description="Generates an Opaque Kubernetes Secret with Base64-encoded data."
      >
        <Toggle
          id="sec-enabled"
          label="Generate secret.yaml"
          checked={secret.enabled}
          onChange={(enabled) => onChange({ enabled })}
        />

        {secret.enabled ? (
          <div className="mt-5 space-y-5">
            <Field
              label="Secret Name"
              htmlFor="sec-name"
              required
              error={errors["secret.name"]}
            >
              <input
                id="sec-name"
                type="text"
                value={secret.name}
                onChange={(e) => onChange({ name: e.target.value })}
                placeholder="web-api-secret"
                className={`${inputClass} font-mono ${errors["secret.name"] ? inputErrorClass : ""}`}
              />
            </Field>

            <div className="space-y-3 rounded-lg border border-[#1f2b42] bg-[#0b1220]/50 p-4">
              <Toggle
                id="sec-envfrom"
                label="Mount all keys via envFrom"
                description="Injects every Secret key as an environment variable in the Deployment."
                checked={secret.mountAsEnvFrom}
                onChange={(mountAsEnvFrom) => onChange({ mountAsEnvFrom })}
              />
              <Toggle
                id="sec-volume"
                label="Mount as read-only Volume"
                description="Exposes each Secret key as a file inside the container."
                checked={secret.mountAsVolume}
                onChange={(mountAsVolume) => onChange({ mountAsVolume })}
              />
              {secret.mountAsVolume ? (
                <Field
                  label="Mount Path"
                  htmlFor="sec-mount-path"
                  required
                  error={errors["secret.mountPath"]}
                >
                  <input
                    id="sec-mount-path"
                    type="text"
                    value={secret.mountPath}
                    onChange={(e) => onChange({ mountPath: e.target.value })}
                    placeholder="/etc/secrets"
                    className={`${inputClass} font-mono ${
                      errors["secret.mountPath"] ? inputErrorClass : ""
                    }`}
                  />
                </Field>
              ) : null}
            </div>
          </div>
        ) : null}
      </SectionCard>

      {secret.enabled ? (
        <SectionCard
          title="Secret Entries"
          description="Plaintext inputs are automatically Base64-encoded inside secret.yaml."
        >
          <KeyValueEditor
            entries={secret.data}
            onChange={(data) => onChange({ data })}
            keyPlaceholder="API_KEY"
            valuePlaceholder="Enter plaintext value"
            addLabel="Add secret entry"
            emptyText="No Secret entries defined yet."
            secretValues
            showBase64Preview
            errorPrefix="secret.data"
            errors={errors}
          />
        </SectionCard>
      ) : null}
    </div>
  );
}
