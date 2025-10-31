import { type as createArkType, Type } from "arktype";
import type { TypeRegistry } from "./types";
import { convertType } from "./converter";
import ts from "typescript";

/**
 * Get the TypeScript program and checker from a registry entry
 * (We need this to perform type conversions)
 */
function getCheckerFromRegistry(registry: TypeRegistry): ts.TypeChecker {
  // Get any type's node to access the program
  const firstType = Object.values(registry)[0];
  if (!firstType) {
    throw new Error("Registry is empty");
  }

  const sourceFile = firstType.node.getSourceFile();
  const program = ts.createProgram([sourceFile.fileName], {
    target: ts.ScriptTarget.Latest,
    module: ts.ModuleKind.ESNext,
  });

  return program.getTypeChecker();
}

/**
 * Topologically sort types based on dependencies
 * Returns types in order: independent types first, dependent types last
 */
function topologicalSort(
  typeName: string,
  registry: TypeRegistry,
  visited: Set<string> = new Set(),
  result: string[] = [],
): string[] {
  // Already processed
  if (visited.has(typeName)) {
    return result;
  }

  // Check for circular dependency
  if (result.includes(typeName)) {
    throw new Error(`Circular dependency detected involving type: ${typeName}`);
  }

  const metadata = registry[typeName];
  if (!metadata) {
    throw new Error(`Type not found in registry: ${typeName}`);
  }

  // Process dependencies first
  for (const dep of metadata.dependencies) {
    if (!visited.has(dep)) {
      topologicalSort(dep, registry, visited, result);
    }
  }

  // Mark as visited and add to result
  visited.add(typeName);
  result.push(typeName);

  return result;
}

/**
 * Convert a specific type from the registry to an ArkType validator
 *
 * @param registry - Type registry from compile()
 * @param typeName - Name of the type to convert
 * @param cache - Optional cache for memoization (usually not needed externally)
 * @returns ArkType validator instance
 *
 * @example
 * ```typescript
 * const registry = compile("./index.ts");
 * const shapeValidator = toArkTypeSchema(registry, "Shape");
 * const result = shapeValidator({ ... });
 * ```
 */
export function toArkTypeSchema(
  registry: TypeRegistry,
  typeName: string,
  cache: Map<string, Type<any>> = new Map(),
): Type<any> {
  // Check cache first
  if (cache.has(typeName)) {
    return cache.get(typeName)!;
  }

  // Get type metadata
  const metadata = registry[typeName];
  if (!metadata) {
    throw new Error(`Type '${typeName}' not found in registry`);
  }

  // Get type checker
  const checker = getCheckerFromRegistry(registry);

  // Get dependency order (types needed for this type, in correct order)
  const sortedTypes = topologicalSort(typeName, registry);

  // Convert each type in order
  for (const currentTypeName of sortedTypes) {
    // Skip if already in cache
    if (cache.has(currentTypeName)) {
      continue;
    }

    const currentMetadata = registry[currentTypeName];
    if (!currentMetadata) {
      continue;
    }

    // Convert the TypeScript type to ArkType schema
    const schema = convertType(currentMetadata.type, checker, cache);

    // Create ArkType validator
    try {
      const validator = createArkType(schema);
      cache.set(currentTypeName, validator);
    } catch (error) {
      console.error(
        `Error creating ArkType validator for '${currentTypeName}':`,
        error,
      );
      console.error(`Schema:`, JSON.stringify(schema, null, 2));
      throw new Error(
        `Failed to create ArkType validator for '${currentTypeName}': ${error.message}`,
      );
    }
  }

  // Return the requested type's validator
  const result = cache.get(typeName);
  if (!result) {
    throw new Error(`Failed to create validator for type '${typeName}'`);
  }

  return result;
}
