import {
  extendExampleSchema,
  hasExplicitExampleHint,
  resolveBinaryPayload,
  type JsonSchema,
} from "./exampleSchema";

export { extendExampleSchema, type JsonSchema };

/**
 * Generates a synthetic example value from a JSON Schema via json-schema-faker.
 * Returns `"<binary>"` directly for root binary payloads instead of random
 * ASCII strings, and fails soft (`undefined`) on circular or ungenerable schemas.
 */
export async function generateSchemaExample(
  schema: JsonSchema,
  deref: (ref: string) => unknown = () => undefined,
  mediaType?: string,
): Promise<unknown> {
  if (schema.example !== undefined) return schema.example;
  if (Array.isArray(schema.examples) && schema.examples.length > 0) {
    return schema.examples[0];
  }
  if (
    !hasExplicitExampleHint(schema, deref) &&
    resolveBinaryPayload(schema, deref, mediaType)
  ) {
    return "<binary>";
  }
  try {
    const { generate } = await import("json-schema-faker");
    return await generate(extendExampleSchema(schema, deref), {
      seed: 42,
      useExamplesValue: true,
      optionalsProbability: 1,
    });
  } catch {
    return undefined;
  }
}
