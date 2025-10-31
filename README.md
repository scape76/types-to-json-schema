# TypeScript types to JSON schema

```ts
type User = {
  name: string;
  age: 12
}
--->
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "age": {
      "type": "number"
    },
    "name": {
      "type": "string"
    }
  },
  "required": ["age", "name"]
}
```

## Quick Start

Istall dependencies:

```bash
bun install
```

look at example in index.ts that compiles types from types.ts and types-2.ts
and converts the 'GodType' with a lot of complex types to a JSON schema

run it:

```bash
bun run index.ts
```
