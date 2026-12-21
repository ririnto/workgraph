import type { ESTree, Context, Span } from "@oxlint/plugins";

export type SourceRange = Pick<Span, "start" | "end">;

type FunctionNode =
  | (ESTree.Function & {
      readonly type: "FunctionDeclaration" | "FunctionExpression";
    })
  | ESTree.ArrowFunctionExpression;

export const isFunctionNode = (node: ESTree.Node): node is FunctionNode =>
  node.type === "FunctionDeclaration" ||
  node.type === "FunctionExpression" ||
  node.type === "ArrowFunctionExpression";

const registrations = new Set([
  "describe",
  "test",
  "it",
  "suite",
  "before",
  "after",
  "beforeEach",
  "afterEach",
  "beforeAll",
  "afterAll"
]);

const registrationCallee = (
  expression: ESTree.Node
): ESTree.Expression | undefined => {
  const node =
    expression.type === "AwaitExpression" ? expression.argument : expression;
  if (node.type === "CallExpression") {
    let { callee } = node;
    if (
      callee.type === "CallExpression" &&
      callee.callee.type === "MemberExpression" &&
      !callee.callee.computed &&
      callee.callee.property.type === "Identifier" &&
      callee.callee.property.name === "each"
    ) {
      callee = callee.callee.object;
    }
    while (
      callee.type === "MemberExpression" &&
      !callee.computed &&
      callee.property.type === "Identifier" &&
      ["only", "skip", "todo"].includes(callee.property.name)
    ) {
      callee = callee.object;
    }
    return callee;
  }
  return undefined;
};

const runnerImport = (
  binding: ESTree.Expression,
  context: Context
): string | undefined => {
  if (binding.type !== "Identifier") {
    return undefined;
  }
  const definitions = context.sourceCode
    .getScope(binding)
    .references.find((ref) => ref.identifier === binding)?.resolved?.defs;
  const definition = definitions?.length === 1 ? definitions[0] : undefined;
  if (
    definition?.type !== "ImportBinding" ||
    definition.parent?.type !== "ImportDeclaration" ||
    definition.parent.source.value !== "node:test" ||
    definition.parent.importKind === "type"
  ) {
    return undefined;
  }
  const specifier = definition.node;
  if (specifier.type === "ImportNamespaceSpecifier") {
    return "*";
  }
  if (specifier.type === "ImportDefaultSpecifier") {
    return "test";
  }
  if (
    specifier.type === "ImportSpecifier" &&
    specifier.importKind !== "type" &&
    specifier.imported.type === "Identifier"
  ) {
    const { name } = specifier.imported;
    return name === "default" ? "test" : name;
  }
  return undefined;
};

const registration = (
  node: ESTree.Node,
  context: Context
): string | undefined => {
  const callee = registrationCallee(node);
  if (!callee) {
    return undefined;
  }
  let name: string | undefined;
  if (callee.type === "MemberExpression") {
    const runner = runnerImport(callee.object, context);
    if (
      (runner !== "*" && runner !== "test" && runner !== "it") ||
      callee.computed ||
      callee.property.type !== "Identifier"
    ) {
      return undefined;
    }
    ({ name } = callee.property);
  } else {
    name = runnerImport(callee, context);
  }
  return name !== undefined && registrations.has(name) ? name : undefined;
};

export const siblingGaps = (
  node: ESTree.Node,
  context: Context
): SourceRange[] => {
  if (node.type === "BlockStatement") {
    const { parent } = node;
    const call = parent.parent;
    const suite =
      isFunctionNode(parent) &&
      call?.type === "CallExpression" &&
      call.arguments.includes(parent) &&
      registration(call, context);
    if (suite !== "describe" && suite !== "suite") {
      return [];
    }
  } else if (node.type !== "Program") {
    return [];
  }
  const gaps: SourceRange[] = [];
  let previous: ESTree.ExpressionStatement | undefined;
  for (const statement of node.body) {
    if (
      statement.type !== "ExpressionStatement" ||
      registration(statement.expression, context) === undefined
    ) {
      previous = undefined;
    } else {
      if (previous) {
        gaps.push({ end: statement.start, start: previous.end });
      }
      previous = statement;
    }
  }
  return gaps;
};
