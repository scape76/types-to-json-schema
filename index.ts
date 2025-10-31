import { compile, toArkTypeSchema } from "./src";

const target = "types.ts";

const registry = compile(target);

const typeSchema = toArkTypeSchema(registry, "GodType");

const res = typeSchema.toJsonSchema();

Bun.write("result.json", JSON.stringify(res, null, 2));
