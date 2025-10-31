import ts from "typescript";
import type { Type } from "arktype";

// Array method names to exclude from object property extraction
const ARRAY_METHOD_NAMES = new Set([
  "length",
  "toString",
  "toLocaleString",
  "pop",
  "push",
  "concat",
  "join",
  "reverse",
  "shift",
  "slice",
  "sort",
  "splice",
  "unshift",
  "indexOf",
  "lastIndexOf",
  "every",
  "some",
  "forEach",
  "map",
  "filter",
  "reduce",
  "reduceRight",
  "find",
  "findIndex",
  "fill",
  "copyWithin",
  "entries",
  "keys",
  "values",
  "includes",
  "flatMap",
  "flat",
  "at",
  "findLast",
  "findLastIndex",
  "toReversed",
  "toSorted",
  "toSpliced",
  "with",
]);

/**
 * Check if a property should be included as an object property
 */
function isOwnProperty(prop: ts.Symbol): boolean {
  const name = prop.name;
  return !(
    !isNaN(Number(name)) || // Numeric indices
    ARRAY_METHOD_NAMES.has(name) || // Array methods
    name.startsWith("__@") // Symbol properties
  );
}

/**
 * Check if type is a boolean union (true | false)
 */
function isBooleanUnion(type: ts.UnionType): boolean {
  return (
    type.types.length === 2 &&
    type.types.every((t) => t.flags & ts.TypeFlags.BooleanLiteral)
  );
}

/**
 * Handle tuple types
 */
function handleTuple(
  type: ts.Type,
  checker: ts.TypeChecker,
  cache: Map<string, Type<any>>,
): any[] | null {
  const properties = checker.getPropertiesOfType(type);
  const numericProps = properties
    .filter((prop) => !isNaN(Number(prop.name)))
    .sort((a, b) => Number(a.name) - Number(b.name));

  if (numericProps.length === 0) return null;

  return numericProps.map((prop) => {
    const propType = checker.getTypeOfPropertyOfType(type, prop.name);
    return propType ? convertType(propType, checker, cache) : "unknown";
  });
}

/**
 * Handle Record<K, V> types by parsing type string
 */
function handleRecordType(typeString: string): any | null {
  const match = typeString.match(/Record<(.+),\s*(.+)>/);
  if (!match) return null;

  const keyTypeStr = match[1]!.trim();
  const valueTypeStr = match[2]!.trim();

  // For string keys, use index signature notation
  if (keyTypeStr === "string") {
    return { "[string]": valueTypeStr };
  }

  return `Record<${keyTypeStr}, ${valueTypeStr}>`;
}

/**
 * Handle array type references
 */
function handleArrayReference(
  typeRef: ts.TypeReference,
  checker: ts.TypeChecker,
  cache: Map<string, Type<any>>,
): any | null {
  const symbol = typeRef.symbol || typeRef.aliasSymbol;
  if (!symbol || symbol.name !== "Array") return null;

  const typeArgs = checker.getTypeArguments(typeRef);
  if (!typeArgs || typeArgs.length === 0) return "unknown[]";

  const elementType = convertType(typeArgs[0]!, checker, cache);

  // For object element types, return as array notation
  if (typeof elementType === "object" && !Array.isArray(elementType)) {
    return [elementType];
  }

  return `${elementType}[]`;
}

/**
 * Handle Record type references
 */
function handleRecordReference(
  typeRef: ts.TypeReference,
  checker: ts.TypeChecker,
  cache: Map<string, Type<any>>,
): any | null {
  const symbol = typeRef.symbol || typeRef.aliasSymbol;
  if (!symbol || symbol.name !== "Record") return null;

  const typeArgs = checker.getTypeArguments(typeRef);
  if (!typeArgs || typeArgs.length < 2) return null;

  const [keyType, valueType] = typeArgs;
  const key = convertType(keyType!, checker, cache);
  const value = convertType(valueType!, checker, cache);

  if (key === "string") {
    return { "[string]": value };
  }

  return `Record<${key}, ${value}>`;
}

/**
 * Handle regular object types (interfaces, type literals)
 */
function handleObjectType(
  type: ts.Type,
  checker: ts.TypeChecker,
  cache: Map<string, Type<any>>,
): any {
  const properties = checker.getPropertiesOfType(type);
  const ownProperties = properties.filter(isOwnProperty);

  if (ownProperties.length === 0) {
    return "object";
  }

  const schema: Record<string, any> = {};
  for (const prop of ownProperties) {
    const propType = checker.getTypeOfSymbolAtLocation(
      prop,
      prop.valueDeclaration!,
    );
    const isOptional = (prop.flags & ts.SymbolFlags.Optional) !== 0;
    const propName = isOptional ? `${prop.name}?` : prop.name;
    schema[propName] = convertType(propType, checker, cache);
  }

  return schema;
}

/**
 * Convert TypeScript type to ArkType schema syntax
 *
 * @param type - TypeScript type to convert
 * @param checker - TypeScript type checker
 * @param cache - Cache of already-converted types (for references)
 * @returns ArkType schema (string, object, or Type instance reference)
 */
export function convertType(
  type: ts.Type,
  checker: ts.TypeChecker,
  cache: Map<string, Type<any>>,
): any {
  // Check if this is a type alias reference that's already been converted
  if (type.aliasSymbol) {
    const aliasName = type.aliasSymbol.name;
    if (cache.has(aliasName)) {
      return cache.get(aliasName)!;
    }
  }

  // Also check the symbol name
  if (type.symbol) {
    const symbolName = type.symbol.name;
    if (cache.has(symbolName)) {
      return cache.get(symbolName)!;
    }
  }

  // Handle union types
  if (type.isUnion()) {
    if (isBooleanUnion(type as ts.UnionType)) {
      return "boolean";
    }

    const types = type.types.map((t) => convertType(t, checker, cache));

    // Check if any types are complex (non-string)
    const hasComplexType = types.some(
      (t) => typeof t === "object" || typeof t === "function",
    );

    if (hasComplexType) {
      // Can't represent complex unions in ArkType string format
      return "unknown";
    }

    return types.join(" | ");
  }

  // Handle literal types
  if (type.flags & ts.TypeFlags.StringLiteral) {
    return `'${(type as ts.StringLiteralType).value}'`;
  }

  if (type.flags & ts.TypeFlags.NumberLiteral) {
    return (type as ts.NumberLiteralType).value.toString();
  }

  // Handle primitive types
  if (type.flags & ts.TypeFlags.String) return "string";
  if (type.flags & ts.TypeFlags.Number) return "number";
  if (type.flags & ts.TypeFlags.Boolean) return "boolean";
  if (type.flags & ts.TypeFlags.BooleanLiteral) return "boolean";
  if (type.flags & ts.TypeFlags.Undefined) return "undefined";
  if (type.flags & ts.TypeFlags.Null) return "null";

  // Handle object types
  if (type.flags & ts.TypeFlags.Object) {
    const objectType = type as ts.ObjectType;
    const typeString = checker.typeToString(type);

    // Check for Record type by string pattern
    if (typeString.startsWith("Record<")) {
      const result = handleRecordType(typeString);
      if (result) return result;
    }

    // Check for tuple type
    if (
      (typeString.startsWith("[") && typeString.endsWith("]")) ||
      objectType.objectFlags & ts.ObjectFlags.Tuple
    ) {
      const result = handleTuple(type, checker, cache);
      if (result) return result;
    }

    // Handle type references (Array, Record, etc.)
    if (objectType.objectFlags & ts.ObjectFlags.Reference) {
      const typeRef = objectType as ts.TypeReference;

      // Try Array
      const arrayResult = handleArrayReference(typeRef, checker, cache);
      if (arrayResult) return arrayResult;

      // Try Record
      const recordResult = handleRecordReference(typeRef, checker, cache);
      if (recordResult) return recordResult;
    }

    // Handle regular object types
    return handleObjectType(type, checker, cache);
  }

  // Fallback
  return "unknown";
}
