import ts from "typescript";
import type { TypeRegistry, TypeMetadata } from "./types";

/**
 * Extract names of types that this type depends on
 */
function extractDependencies(
  type: ts.Type,
  checker: ts.TypeChecker,
  allTypeNames: Set<string>,
  currentTypeName: string,
): Set<string> {
  const dependencies = new Set<string>();

  function visit(t: ts.Type) {
    // Check if this is a type alias reference
    if (t.aliasSymbol) {
      const aliasName = t.aliasSymbol.name;
      // Skip self-references and only add if it's a known type
      if (allTypeNames.has(aliasName) && aliasName !== currentTypeName) {
        dependencies.add(aliasName);
      }
    }

    // Check if it's a reference to another type
    if (t.symbol) {
      const symbolName = t.symbol.name;
      // Skip self-references and only add if it's a known type
      if (allTypeNames.has(symbolName) && symbolName !== currentTypeName) {
        dependencies.add(symbolName);
      }
    }

    // For union types, visit each constituent type
    if (t.isUnion()) {
      t.types.forEach(visit);
    }

    // For object types, visit property types
    if (t.flags & ts.TypeFlags.Object) {
      const properties = checker.getPropertiesOfType(t);
      properties.forEach((prop) => {
        const propType = checker.getTypeOfSymbolAtLocation(
          prop,
          prop.valueDeclaration!,
        );
        visit(propType);
      });

      // For type references (Array, etc.), visit type arguments
      const objectType = t as ts.ObjectType;
      if (objectType.objectFlags & ts.ObjectFlags.Reference) {
        const typeRef = objectType as ts.TypeReference;
        const typeArgs = checker.getTypeArguments(typeRef);
        typeArgs.forEach(visit);
      }
    }
  }

  visit(type);
  return dependencies;
}

/**
 * Compile a TypeScript file and extract all type aliases into a registry
 *
 * @param entryFile - Path to TypeScript file (e.g., "./index.ts")
 * @returns Registry of all discovered types
 */
export function compile(entryFile: string): TypeRegistry {
  // Create TypeScript program
  const program = ts.createProgram([entryFile], {
    target: ts.ScriptTarget.Latest,
    module: ts.ModuleKind.ESNext,
  });

  const sourceFile = program.getSourceFile(entryFile);
  if (!sourceFile) {
    throw new Error(`Could not load source file: ${entryFile}`);
  }

  const checker = program.getTypeChecker();
  const registry: TypeRegistry = {};

  // First pass: collect all type names
  const allTypeNames = new Set<string>();

  function collectTypeNames(node: ts.Node) {
    if (ts.isTypeAliasDeclaration(node)) {
      allTypeNames.add(node.name.text);
    }
    ts.forEachChild(node, collectTypeNames);
  }

  ts.forEachChild(sourceFile, collectTypeNames);

  // Second pass: build registry with dependencies
  function buildRegistry(node: ts.Node) {
    if (ts.isTypeAliasDeclaration(node)) {
      const typeName = node.name.text;
      const type = checker.getTypeAtLocation(node);
      const dependencies = extractDependencies(
        type,
        checker,
        allTypeNames,
        typeName,
      );

      const metadata: TypeMetadata = {
        name: typeName,
        node,
        type,
        dependencies,
      };

      registry[typeName] = metadata;
    }

    ts.forEachChild(node, buildRegistry);
  }

  ts.forEachChild(sourceFile, buildRegistry);

  return registry;
}
