import { describe, expect, it } from "vitest";
import {
  extendExampleSchema,
  hasExplicitExampleHint,
  isBinarySchemaNode,
  JsonSchema,
  resolveBinaryPayload,
} from "../exampleSchema";

/** Pointer-walking deref against a fixture document, mirroring the runtime one. */
const makeDeref = (doc: Record<string, unknown>) => (refPath: string): unknown => {
  const parts = refPath.replace(/^#\//, "").split("/").filter(Boolean);
  let current: unknown = doc;
  for (const part of parts) {
    if (typeof current !== "object" || current === null) return undefined;
    const decoded = part.replace(/~1/g, "/").replace(/~0/g, "~");
    current = (current as Record<string, unknown>)[decoded];
    if (current == null) return undefined;
  }
  return current;
};

describe("extendExampleSchema", () => {
  it("unrolls a recursive $ref one level, then cuts the second occurrence", () => {
    const doc = {
      components: {
        schemas: {
          node: {
            type: "object",
            properties: {
              message: { type: "string", format: "email" },
              previous: { $ref: "#/components/schemas/node" },
            },
          },
        },
      },
    };
    const node = doc.components.schemas.node as JsonSchema;

    const result = extendExampleSchema(node, makeDeref(doc));

    // First occurrence: the ref inlines to the real node shape.
    const unrolled = (result.properties as Record<string, JsonSchema>).previous;
    expect(unrolled.type).toBe("object");
    expect((unrolled.properties as Record<string, JsonSchema>).message).toMatchObject({
      type: "string",
    });
    // Second occurrence inside the expansion: cut to a terminal placeholder.
    expect((unrolled.properties as Record<string, JsonSchema>).previous).toEqual({});
  });

  it("cuts to { type: 'null' } when the recursive target allows null", () => {
    const doc = {
      components: {
        schemas: {
          node: {
            type: ["object", "null"],
            properties: {
              previous: { $ref: "#/components/schemas/node" },
            },
          },
        },
      },
    };
    const node = doc.components.schemas.node as JsonSchema;

    const result = extendExampleSchema(node, makeDeref(doc));
    const unrolled = (result.properties as Record<string, JsonSchema>).previous;

    expect((unrolled.properties as Record<string, JsonSchema>).previous).toEqual({ type: "null" });
  });

  it("replaces unresolvable $refs with an empty permissive schema", () => {
    const schema: JsonSchema = {
      type: "object",
      properties: { broken: { $ref: "#/components/schemas/missing" } },
    };

    const result = extendExampleSchema(schema, () => undefined);

    expect((result.properties as Record<string, JsonSchema>).broken).toEqual({});
  });

  it("unrolls refs reached through array items", () => {
    const doc = {
      components: {
        schemas: {
          node: {
            type: "object",
            properties: {
              children: {
                type: "array",
                items: { $ref: "#/components/schemas/node" },
              },
            },
          },
        },
      },
    };
    const node = doc.components.schemas.node as JsonSchema;

    const result = extendExampleSchema(node, makeDeref(doc));
    const items = ((result.properties as Record<string, JsonSchema>).children.items) as JsonSchema;

    // One unrolled level, then the nested occurrence cuts.
    expect(items.type).toBe("object");
    const nestedItems = ((items.properties as Record<string, JsonSchema>).children.items) as JsonSchema;
    expect(nestedItems).toEqual({});
  });

  it("collapses oneOf/anyOf to the first branch, matching SchemaTree's default case", () => {
    const schema: JsonSchema = {
      oneOf: [
        { type: "object", properties: { kind: { const: "a" } } },
        { type: "object", properties: { kind: { const: "b" } } },
      ],
    };

    const result = extendExampleSchema(schema);

    expect(result.oneOf).toBeUndefined();
    expect((result.properties as Record<string, JsonSchema>).kind).toMatchObject({ const: "a" });
  });

  it("terminates on contract-violating input with real object cycles", () => {
    const schema: JsonSchema = { type: "object" };
    schema.properties = { self: schema };

    const result = extendExampleSchema(schema);

    expect((result.properties as Record<string, JsonSchema>).self).toEqual({});
    expect(() => JSON.stringify(result)).not.toThrow();
  });

  it("gives id-suffixed string fields a uuid format and plain strings a placeholder", () => {
    const schema: JsonSchema = {
      type: "object",
      properties: {
        userId: { type: "string" },
        name: { type: "string" },
      },
    };

    const result = extendExampleSchema(schema);
    const props = result.properties as Record<string, JsonSchema>;

    expect(props.userId.format).toBe("uuid");
    expect(props.name.examples).toEqual(["string"]);
  });

  it("uses a clear <binary> placeholder for format: binary schemas instead of leaving them unhinted", () => {
    const nested: JsonSchema = {
      type: "object",
      properties: {
        zip: { type: "string", format: "binary" },
        customBinary: { type: "string", format: "binary", example: "custom" },
      },
    };

    const nestedResult = extendExampleSchema(nested);
    const props = nestedResult.properties as Record<string, JsonSchema>;
    expect(props.zip.examples).toEqual(["<binary>"]);
    expect(props.customBinary.examples).toBeUndefined();

    const rootResult = extendExampleSchema({ type: "string", format: "binary" });
    expect(rootResult.examples).toEqual(["<binary>"]);
  });
});

describe("resolveBinaryPayload", () => {
  it("recognizes explicit binary format and contentEncoding schemas (direct and via $ref)", () => {
    expect(resolveBinaryPayload({ type: "string", format: "binary" }, undefined, "application/octet-stream")).toEqual({
      format: "binary",
      mediaType: "application/octet-stream",
      description: undefined,
    });

    const docs = {
      components: {
        schemas: {
          RawFile: { type: "string", format: "binary", description: "File bytes." },
        },
      },
    };
    const deref = (ref: string) =>
      ref === "#/components/schemas/RawFile" ? docs.components.schemas.RawFile : undefined;

    expect(resolveBinaryPayload({ $ref: "#/components/schemas/RawFile" }, deref)).toEqual({
      format: "binary",
      mediaType: undefined,
      description: "File bytes.",
    });
  });

  it("treats untyped empty schemas as binary only when paired with a binary media type", () => {
    expect(resolveBinaryPayload({}, undefined, "application/octet-stream")).toEqual({
      format: "binary",
      mediaType: "application/octet-stream",
      description: undefined,
    });
    expect(resolveBinaryPayload({}, undefined, "application/json")).toBeNull();
    // Structured objects under application/octet-stream (such as Protobuf messages) are not raw binary blobs.
    expect(
      resolveBinaryPayload(
        { type: "object", properties: { lumens: { type: "integer" } } },
        undefined,
        "application/octet-stream",
      ),
    ).toBeNull();
  });

  it("does not treat base64, base64url, or other text encodings as raw binary payloads", () => {
    const base64Schema = {
      type: "string",
      contentEncoding: "base64",
      contentMediaType: "application/octet-stream",
    };
    const base64urlSchema = {
      type: "string",
      contentEncoding: "base64url",
      contentMediaType: "application/octet-stream",
    };
    const byteFormatSchema = {
      type: "string",
      format: "byte",
      contentMediaType: "application/octet-stream",
    };

    expect(isBinarySchemaNode(base64Schema)).toBe(false);
    expect(isBinarySchemaNode(base64urlSchema)).toBe(false);
    expect(isBinarySchemaNode(byteFormatSchema)).toBe(false);
    expect(resolveBinaryPayload(base64Schema)).toBeNull();
    expect(resolveBinaryPayload(base64urlSchema)).toBeNull();
    expect(resolveBinaryPayload(base64Schema, undefined, "application/octet-stream")).toBeNull();
    expect(resolveBinaryPayload(byteFormatSchema)).toBeNull();
  });
});

describe("hasExplicitExampleHint", () => {
  it("detects example, non-empty examples, enum, and const directly and via $ref", () => {
    expect(hasExplicitExampleHint({ type: "string", format: "binary", example: "abc" })).toBe(true);
    expect(hasExplicitExampleHint({ type: "string", format: "binary", examples: ["abc"] })).toBe(true);
    expect(hasExplicitExampleHint({ type: "string", format: "binary", examples: [] })).toBe(false);
    expect(hasExplicitExampleHint({ type: "string", const: "fixed" })).toBe(true);
    expect(hasExplicitExampleHint({ type: "string", enum: ["a", "b"] })).toBe(true);

    const deref = (ref: string) =>
      ref === "#/components/schemas/WithEx"
        ? { type: "string", format: "binary", example: "abc" }
        : undefined;
    expect(hasExplicitExampleHint({ $ref: "#/components/schemas/WithEx" }, deref)).toBe(true);
  });
});
