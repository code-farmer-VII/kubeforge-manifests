"use client";

import React from "react";

/**
 * Pure React JSX YAML syntax highlighter (zero dangerouslySetInnerHTML).
 */
function renderValueToken(rawValue: string): React.ReactNode {
  const trimmed = rawValue.trim();
  if (!trimmed) return rawValue;

  if (
    trimmed === "true" ||
    trimmed === "false" ||
    trimmed === "null" ||
    trimmed === "~"
  ) {
    return <span className="text-amber-300">{rawValue}</span>;
  }

  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return <span className="text-violet-300">{rawValue}</span>;
  }

  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return <span className="text-emerald-300">{rawValue}</span>;
  }

  return <span className="text-emerald-200">{rawValue}</span>;
}

function renderYamlLine(line: string): React.ReactNode {
  if (line.trim() === "---") {
    return <span className="font-semibold text-sky-400">{line}</span>;
  }

  if (/^\s*#/.test(line)) {
    return <span className="italic text-slate-500">{line}</span>;
  }

  // List item with key: value
  const listKeyMatch = /^(\s*-\s+)([A-Za-z0-9_./"-]+)(:)([\s\S]*)$/.exec(line);
  if (listKeyMatch) {
    const [, prefix, key, colon, rest] = listKeyMatch;
    return (
      <>
        <span className="text-slate-500">{prefix}</span>
        <span className="text-sky-300">{key}</span>
        <span className="text-slate-500">{colon}</span>
        {renderValueToken(rest ?? "")}
      </>
    );
  }

  // Scalar list item
  const listScalarMatch = /^(\s*-\s+)([\s\S]+)$/.exec(line);
  if (listScalarMatch) {
    const [, prefix, rest] = listScalarMatch;
    return (
      <>
        <span className="text-slate-500">{prefix}</span>
        {renderValueToken(rest ?? "")}
      </>
    );
  }

  // Standard key: value mapping
  const keyMatch = /^(\s*)([A-Za-z0-9_./"-]+)(:)([\s\S]*)$/.exec(line);
  if (keyMatch) {
    const [, indent, key, colon, rest] = keyMatch;
    return (
      <>
        {indent}
        <span className="text-sky-300">{key}</span>
        <span className="text-slate-500">{colon}</span>
        {renderValueToken(rest ?? "")}
      </>
    );
  }

  return <span className="text-slate-200">{line}</span>;
}

export function YamlHighlighter({ code }: { code: string }) {
  const lines = code.replace(/\n$/, "").split("\n");

  return (
    <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-6 text-slate-200">
      <code>
        {lines.map((line, index) => (
          <div key={index} className="flex min-w-max hover:bg-slate-800/30">
            <span
              aria-hidden="true"
              className="mr-4 inline-block w-8 shrink-0 select-none text-right tabular-nums text-slate-600"
            >
              {index + 1}
            </span>
            <span className="whitespace-pre">{renderYamlLine(line)}</span>
          </div>
        ))}
      </code>
    </pre>
  );
}
