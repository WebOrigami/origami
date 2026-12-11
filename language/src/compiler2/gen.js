/**
 * Code generator for the new Origami compiler.
 *
 * Converts an ESTree-compatible AST into an Origami instruction array.
 */

import { ops } from "../runtime/internal.js";

/**
 * Generate an instruction array from an AST.
 *
 * @param {any} node - An ESTree-compatible AST node
 * @param {{ globals?: any }} context
 * @returns {any} An Origami instruction array or value
 */
export default function gen(node, context = {}) {
  if (!node || typeof node !== "object") {
    throw new Error(
      `Expected an AST node, but got ${node === null ? "null" : typeof node}`,
    );
  }

  const generator = generators[node.type];
  if (!generator) {
    throw new Error(`Unknown AST node type: ${node.type}`);
  }

  return generator(node, context);
}

const generators = {
  ArrowFunctionExpression(node, context) {
    const { body } = node;
    const bodyCode = gen(body, context);
    return [ops.lambda, 0, [], bodyCode];
  },

  ArrayExpression(node, context) {
    const { elements } = node;
    const elementCodes = elements.map((element) => gen(element, context));
    return [ops.array, ...elementCodes];
  },

  BinaryExpression(node, context) {
    const { operator, left, right } = node;
    const binaryOps = {
      "!=": ops.notEqual,
      "!==": ops.notStrictEqual,
      "%": ops.remainder,
      "&": ops.bitwiseAnd,
      "*": ops.multiplication,
      "**": ops.exponentiation,
      "+": ops.addition,
      "-": ops.subtraction,
      "/": ops.division,
      "<": ops.lessThan,
      "<<": ops.shiftLeft,
      "<=": ops.lessThanOrEqual,
      "==": ops.equal,
      "===": ops.strictEqual,
      ">": ops.greaterThan,
      ">=": ops.greaterThanOrEqual,
      ">>": ops.shiftRightSigned,
      ">>>": ops.shiftRightUnsigned,
      "^": ops.bitwiseXor,
      "|": ops.bitwiseOr,
      in: ops.inOperator,
      instanceof: ops.instanceOf,
    };
    const binaryOp = binaryOps[operator];
    if (!binaryOp) {
      throw new Error(`Unsupported binary operator: ${operator}`);
    }
    const leftCode = gen(left, context);
    const rightCode = gen(right, context);
    return [binaryOp, leftCode, rightCode];
  },

  CallExpression(node, context) {
    const { callee, arguments: args } = node;
    const calleeCode = gen(callee, context);
    const argsCode = args.map((arg) => gen(arg, context));
    // TODO: For function calls with argument spreads, use ops.apply.
    return [calleeCode, ...argsCode];
  },

  ConditionalExpression(node, context) {
    const { test, consequent, alternate } = node;
    // TODO: Implement standard JS short-circuiting by wrapping consequent and
    // alternate in ArrowFunctionExpression similar to LogicalExpression.
    // For now, preserve old compiler behavior for backward compat.
    const testCode = gen(test, context);
    const consequentCode = gen(consequent, context);
    const alternateCode = gen(alternate, context);
    return [ops.conditional, testCode, consequentCode, alternateCode];
  },

  Identifier(node, context) {
    const { name } = node;
    const { globals = {} } = context;
    if (!(name in globals)) {
      throw new ReferenceError(`${name} is not defined`);
    }
    return globals[name];
  },

  Literal(node, context) {
    return node.value;
  },

  MemberExpression(node, context) {
    const { object, property, computed } = node;
    const objectCode = gen(object, context);
    const propertyCode = computed ? gen(property, context) : property.name;
    return [ops.property, objectCode, propertyCode];
  },

  LogicalExpression(node, context) {
    const { operator, left, right } = node;
    const logicalOps = {
      "&&": ops.logicalAnd,
      "??": ops.nullishCoalescing,
      "||": ops.logicalOr,
    };
    const logicalOp = logicalOps[operator];
    if (!logicalOp) {
      throw new Error(`Unsupported logical operator: ${operator}`);
    }
    const leftCode = gen(left, context);
    const rightCode = gen(right, context);
    return [logicalOp, leftCode, rightCode];
  },

  SequenceExpression(node, context) {
    const { expressions } = node;
    const codes = expressions.map((expr) => gen(expr, context));
    return [ops.comma, ...codes];
  },

  UnaryExpression(node, context) {
    const { operator, argument } = node;
    const unaryOps = {
      "!": ops.logicalNot,
      "+": ops.unaryPlus,
      "-": ops.unaryMinus,
      "~": ops.bitwiseNot,
      typeof: ops.typeOf,
      void: ops.voidOp,
    };
    const unaryOp = unaryOps[operator];
    if (!unaryOp) {
      throw new Error(`Unsupported unary operator: ${operator}`);
    }
    const argCode = gen(argument, context);
    return [unaryOp, argCode];
  },
};
