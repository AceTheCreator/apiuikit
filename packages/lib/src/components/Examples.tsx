import { useEffect, useMemo, useState } from "react";
import { CodeBlock } from "./CodeBlock";
import { useAsyncAPIDocument } from "../contexts";
import {
  extendExampleSchema,
  hasExplicitExampleHint,
  resolveBinaryPayload,
  type JsonSchema,
} from "../helpers/exampleSchema";

interface ExamplesProps {
  schema: JsonSchema;
  /** A real example value declared in the spec (OpenAPI media type `example`/`examples`, or an AsyncAPI message example), shown as-is instead of auto-generating one when present. */
  providedExample?: unknown;
  /** Content/media type enclosing this schema (e.g. `"application/octet-stream"`), used to recognize binary payloads even when the schema omits `format: "binary"`. */
  mediaType?: string;
  /** Description already displayed by the enclosing SchemaTab header, so it isn't repeated here. */
  parentDescription?: string;
}

function BinaryIcon() {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <rect x="8" y="13" width="3" height="5" rx="1" />
      <path d="M15 13v5" />
    </svg>
  );
}

export function Examples({
  schema,
  providedExample,
  mediaType,
  parentDescription,
}: ExamplesProps) {
  const hasProvidedExample = providedExample !== undefined;
  const [value, setValue] = useState<unknown>(
    hasProvidedExample ? providedExample : null,
  );
  // Leftover $ref nodes in the schema (resolveDocument's cycle cut-points)
  // resolve against the whole document, which only the context can reach.
  const { deref } = useAsyncAPIDocument();
  const binaryInfo = useMemo(
    () =>
      hasProvidedExample || hasExplicitExampleHint(schema, deref)
        ? null
        : resolveBinaryPayload(schema, deref, mediaType),
    [hasProvidedExample, schema, deref, mediaType],
  );
  const isBinary = binaryInfo !== null;

  useEffect(() => {
    if (hasProvidedExample) {
      setValue(providedExample);
      return;
    }
    if (isBinary) {
      setValue(null);
      return;
    }

    let cancelled = false;
    // Load the relatively large faker only when the Example tab actually
    // needs a synthetic value. Author-provided examples need no download.
    import("json-schema-faker")
      .then(({ generate }) =>
        generate(extendExampleSchema(schema, deref), {
          seed: 42,
          useExamplesValue: true,
          optionalsProbability: 1,
        }),
      )
      .then((result) => {
        if (!cancelled) setValue(result);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [schema, deref, hasProvidedExample, providedExample, isBinary]);

  if (binaryInfo) {
    const schemaDescription =
      binaryInfo.description && binaryInfo.description !== parentDescription
        ? binaryInfo.description
        : undefined;

    return (
      <div
        role="region"
        aria-label="Binary payload"
        className="rounded-lg border border-border bg-surface p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-neutral-100 text-foreground-secondary">
              <BinaryIcon />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">
                Binary payload
              </p>
              <p className="text-xs text-foreground-muted">
                Raw binary data stream (such as a file or byte sequence).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {binaryInfo.mediaType && (
              <span className="inline-flex items-center rounded bg-neutral-100 px-2 py-0.5 font-mono text-[11px] text-foreground-secondary">
                {binaryInfo.mediaType}
              </span>
            )}
            <span className="inline-flex items-center rounded bg-neutral-100 px-2 py-0.5 font-mono text-[11px] text-foreground-muted">
              {binaryInfo.format}
            </span>
          </div>
        </div>
        {schemaDescription && (
          <p className="mt-2.5 text-xs leading-relaxed text-foreground-secondary border-t border-border pt-2.5">
            {schemaDescription}
          </p>
        )}
        <p className="mt-2 text-xs text-foreground-muted italic">
          No JSON example is generated for binary payloads.
        </p>
      </div>
    );
  }

  if (value === null) return null;

  const json = JSON.stringify(value, null, 2);

  return (
    <div>
      <CodeBlock code={json} />
      {!hasProvidedExample && (
        <span className="text-xs text-foreground-muted italic mt-2 font-bold inline-block">
          This example is auto generated
        </span>
      )}
    </div>
  );
}
