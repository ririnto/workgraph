import type { ESTree, Context, Scope, Span } from "@oxlint/plugins";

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
const frameworks = new Set(["node:test"]);

const registrationCallee = (node: ESTree.Node): ESTree.Node | undefined => {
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

const registration = (
  node: ESTree.Node,
  context: Context
): string | undefined => {
  const callee = registrationCallee(node);
  if (callee?.type === "Identifier") {
    let scope: Scope | null = context.sourceCode.getScope(callee);
    while (scope) {
      const variable = scope.variables.find(({ name }) => name === callee.name);
      if (variable) {
        const definition =
          variable.defs.length === 1 ? variable.defs[0] : undefined;
        const specifier = definition?.node;
        const source = definition?.parent;
        if (
          definition?.type === "ImportBinding" &&
          specifier?.type === "ImportSpecifier" &&
          source?.type === "ImportDeclaration" &&
          frameworks.has(source.source.value) &&
          specifier.imported.type === "Identifier" &&
          registrations.has(specifier.imported.name)
        ) {
          return specifier.imported.name;
        }
        return undefined;
      }
      scope = scope.upper;
    }
  }
  return undefined;
};

export const siblingGaps = (
  node: ESTree.Node,
  context: Context
): SourceRange[] => {
  const { parent } = node;
  const call = parent?.parent;
  const suite =
    node.type === "BlockStatement" &&
    parent !== undefined &&
    parent !== null &&
    isFunctionNode(parent) &&
    call?.type === "CallExpression" &&
    call.arguments.includes(parent) &&
    ["describe", "suite"].some((name) => name === registration(call, context));
  const gaps: SourceRange[] = [];
  if (node.type === "Program" || (node.type === "BlockStatement" && suite)) {
    for (const [index, statement] of node.body.entries()) {
      const previous = node.body[index - 1];
      if (
        previous?.type === "ExpressionStatement" &&
        statement.type === "ExpressionStatement" &&
        registration(previous.expression, context) !== undefined &&
        registration(statement.expression, context) !== undefined
      ) {
        gaps.push({ end: statement.start, start: previous.end });
      }
    }
  }
  return gaps;
};
