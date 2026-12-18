export type JsonSchema = Record<string, unknown>;

export interface BinaryPayloadInfo {
  format: string;
  mediaType?: string;
  description?: string;
}

const BINARY_MEDIA_TYPES = new Set([
  "application/octet-stream",
  "application/pdf",
  "application/zip",
]);

const NON_EMPTY_SCHEMA_KEYS = new Set([
  "type",
  "properties",
  "items",
  "prefixItems",
  "additionalItems",
  "oneOf",
  "anyOf",
  "allOf",
  "additionalProperties",
  "patternProperties",
  "propertyNames",
  "enum",
  "const",
  "not",
  "if",
  "$ref",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function includesType(schema: JsonSchema, type: string): boolean {
  return schema.type === type || (Array.isArray(schema.type) && schema.type.includes(type));
}

function isBinaryMediaType(mediaType?: string): boolean {
  if (!mediaType) return false;
  const normalized = mediaType.split(";")[0].trim().toLowerCase();
  return (
    BINARY_MEDIA_TYPES.has(normalized) ||
    normalized.startsWith("image/") ||
    normalized.startsWith("audio/") ||
    normalized.startsWith("video/")
  );
}

/** True when a schema node explicitly models raw binary octets rather than JSON text. */
export function isBinarySchemaNode(schema: JsonSchema): boolean {
  if (schema.format === "binary" || schema.contentEncoding === "binary") return true;
  if (
    schema.contentMediaType === "application/octet-stream" &&
    (!schema.type || includesType(schema, "string"))
  ) {
    return true;
  }
  return false;
}

function isUntypedEmptySchema(schema: JsonSchema): boolean {
  return !Object.keys(schema).some((key) => NON_EMPTY_SCHEMA_KEYS.has(key));
}

/**
 * Resolves whether a schema (following `$ref` safely) and optional media type
 * represent a binary payload rather than a JSON-generable example.
 */
export function resolveBinaryPayload(
  schema: JsonSchema | undefined,
  deref: (ref: string) => unknown = () => undefined,
  mediaType?: string,
  refStack: ReadonlySet<string> = new Set<string>(),
): BinaryPayloadInfo | null {
  if (!schema || !isRecord(schema)) {
    return isBinaryMediaType(mediaType) ? { format: "binary", mediaType } : null;
  }

  if (typeof schema.$ref === "string") {
    if (refStack.has(schema.$ref)) return null;
    const target = deref(schema.$ref);
    if (!isRecord(target)) return null;
    const next = resolveBinaryPayload(target, deref, mediaType, new Set(refStack).add(schema.$ref));
    if (!next) return null;
    return {
      ...next,
      description:
        typeof schema.description === "string" ? schema.description : next.description,
    };
  }

  if (isBinarySchemaNode(schema)) {
    const format =
      typeof schema.format === "string"
        ? schema.format
        : typeof schema.contentEncoding === "string"
          ? schema.contentEncoding
          : "binary";
    return {
      format,
      mediaType,
      description: typeof schema.description === "string" ? schema.description : undefined,
    };
  }

  if (isBinaryMediaType(mediaType) && isUntypedEmptySchema(schema)) {
    return {
      format: "binary",
      mediaType,
      description: typeof schema.description === "string" ? schema.description : undefined,
    };
  }

  return null;
}

const hasExplicitExampleHint = (schema: JsonSchema): boolean =>
  schema.example !== undefined ||
  schema.examples !== undefined ||
  schema.enum !== undefined ||
  schema.const !== undefined;

/**
 * Prepares a schema for json-schema-faker's `generate()` so the Example tab
 * shows something plausible and consistent with the Schema tab:
 *
 * - Leftover `$ref` nodes (resolveDocument's cycle cut-points) are unrolled
 *   exactly one level via `deref`, so a recursive schema's example shows one
 *   real nested occurrence. The second occurrence of the same ref on a path
 *   is cut to `{ type: "null" }` when the target allows null, else `{}`.
 *   Without this, generate() would throw on the unresolvable pointer and the
 *   tab would silently render nothing.
 * - `oneOf`/`anyOf` collapse to their first branch, matching the case
 *   SchemaTree shows by default, instead of letting generate() pick an
 *   unrelated-looking one.
 * - Plain string fields get placeholder examples (and `*id` fields a uuid
 *   format) instead of random character noise.
 */
export function extendExampleSchema(
  schema: JsonSchema,
  deref: (ref: string) => unknown = () => undefined,
  active = new Set<object>(),
  refStack: ReadonlySet<string> = new Set<string>(),
): JsonSchema {
  if (typeof schema.$ref === "string") {
    const ref = schema.$ref;
    const target = deref(ref);
    if (!isRecord(target)) return {}; // unresolvable (or scalar) ref
    if (refStack.has(ref)) {
      // Already unrolled once on this path: terminate the recursion.
      return includesType(target, "null") ? { type: "null" } : {};
    }
    // The target of a cut cycle is usually the very object being walked
    // higher up the call stack (that's what makes it recursive), so the
    // expansion gets a fresh identity set: re-entering it here is the point.
    // Recursion stays bounded because `refStack` cuts the second expansion of
    // the same pointer, and the fresh set still catches real object cycles
    // inside the expansion's own walk.
    return extendExampleSchema(target, deref, new Set(), new Set(refStack).add(ref));
  }

  // Contract-violating input can still contain real object cycles (e.g. a
  // self-referencing tree/linked-list schema). Re-entering one here means
  // the schema is still being processed higher up the call stack, so
  // return a terminal placeholder instead of the same cyclic node: handing
  // the original back would let json-schema-faker recurse into it forever
  // and generate() would never resolve.
  if (active.has(schema)) return includesType(schema, "null") ? { type: "null" } : {};

  // oneOf/anyOf branches can each be a completely different shape (e.g. a
  // discriminated union). SchemaTree always defaults to showing case 0, so
  // generate from that same branch instead of an independently-picked one
  // that would otherwise look unrelated to the schema on display.
  if (Array.isArray(schema.oneOf) && schema.oneOf.length > 0) {
    const { oneOf, ...rest } = schema;
    return extendExampleSchema({ ...rest, ...(oneOf[0] as JsonSchema) }, deref, active, refStack);
  }
  if (Array.isArray(schema.anyOf) && schema.anyOf.length > 0) {
    const { anyOf, ...rest } = schema;
    return extendExampleSchema({ ...rest, ...(anyOf[0] as JsonSchema) }, deref, active, refStack);
  }

  if (includesType(schema, "object") && schema.properties && typeof schema.properties === "object") {
    active.add(schema);
    try {
      const enriched: Record<string, JsonSchema> = {};
      for (const [key, value] of Object.entries(schema.properties as Record<string, JsonSchema>)) {
        const isIdField = /id$/i.test(key) && value.type === "string" && !value.format && !value.examples;
        const isPlainString = value.type === "string" && !value.format && !value.examples && !value.enum;
        const isBinaryField = isBinarySchemaNode(value) && !hasExplicitExampleHint(value);
        enriched[key] = isIdField
          ? { ...value, format: "uuid" }
          : isPlainString
          ? { ...value, examples: ["string"] }
          : isBinaryField
          ? { ...value, examples: ["<binary>"] }
          : extendExampleSchema(value, deref, active, refStack);
      }
      return { ...schema, properties: enriched };
    } finally {
      active.delete(schema);
    }
  }

  if (includesType(schema, "array") && schema.items && typeof schema.items === "object") {
    active.add(schema);
    try {
      return { ...schema, items: extendExampleSchema(schema.items as JsonSchema, deref, active, refStack) };
    } finally {
      active.delete(schema);
    }
  }

  if (isBinarySchemaNode(schema) && !hasExplicitExampleHint(schema)) {
    return { ...schema, examples: ["<binary>"] };
  }

  return schema;
}
