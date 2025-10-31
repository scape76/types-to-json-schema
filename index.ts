import { compile, toArkTypeSchema } from "./src";

const target = "types.ts";

const registry = compile(target);

const GodType = toArkTypeSchema(registry, "GodType");

const res = GodType.toJsonSchema();

Bun.write("result.json", JSON.stringify(res, null, 2));
