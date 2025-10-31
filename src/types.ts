import ts from "typescript";

/**
 * Metadata about a TypeScript type alias
 */
export interface TypeMetadata {
  /** Name of the type */
  name: string;

  /** Original AST node from TypeScript */
  node: ts.TypeAliasDeclaration;

  /** Resolved TypeScript type */
  type: ts.Type;

  /** Names of other types this type depends on */
  dependencies: Set<string>;
}

/**
 * Registry containing all discovered types from a TypeScript file
 * Key: type name
 * Value: type metadata
 */
export type TypeRegistry = Record<string, TypeMetadata>;
