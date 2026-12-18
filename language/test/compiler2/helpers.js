import assert from "node:assert";
import { parse } from "../../src/compiler2/parse2.js";

export function assertAst(source, expected, options) {
  const ast = parseExpression(source, options);
  assert.deepEqual(ast, expected);
}

export function assertAstShape(source, expected, options) {
  const ast = parseExpression(source, options);
  const shape = astShape(ast);
  assert.deepEqual(shape, expected);
}

// Returns a simplified shape of the AST for comparison in tests.
export function astShape(ast) {
  switch (ast.type) {
    case "ArrowFunctionExpression":
      return ["lambda", astShape(ast.body)];
    case "BinaryExpression":
      return [ast.operator, astShape(ast.left), astShape(ast.right)];
    case "CallExpression":
      return ["call", astShape(ast.callee), ...ast.arguments.map(astShape)];
    case "ConditionalExpression":
      return [
        "?:",
        astShape(ast.test),
        astShape(ast.consequent),
        astShape(ast.alternate),
      ];
    case "Identifier":
      return { type: "Reference", name: ast.name };
    case "Literal":
      return ast.value;
    case "LogicalExpression":
      return [ast.operator, astShape(ast.left), astShape(ast.right)];
    case "MemberExpression":
      const operator = ast.computed ? "[" : ".";
      return [operator, astShape(ast.object), astShape(ast.property)];
    case "NewExpression":
      return ["new", astShape(ast.callee), ...ast.arguments.map(astShape)];
    case "Reference":
      return { type: "Reference", name: ast.name };
    case "SequenceExpression":
      return [",", ...ast.expressions.map(astShape)];
    case "UnaryExpression":
      return [ast.operator, astShape(ast.argument)];
    default:
      throw new Error(`Unknown AST node type: ${ast.type}`);
  }
}

export function parseExpression(source, options) {
  return parse(source, { startRule: "Expression", ...options });
}
