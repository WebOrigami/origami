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
 * @returns {any} An Origami instruction array or value
 */
export default function gen(node) {
  if (!node || typeof node !== "object") {
    throw new Error(
      `Expected an AST node, but got ${node === null ? "null" : typeof node}`,
    );
  }

  const generator = generators[node.type];
  if (!generator) {
    throw new Error(`Unknown AST node type: ${node.type}`);
  }

  return generator(node);
}

const generators = {
  BinaryExpression(node) {
    const { operator, left, right } = node;
    const binaryOps = {
      "!=": ops.notEqual,
      "!==": ops.notStrictEqual,
      "%": ops.remainder,
      "&": ops.bitwiseAnd,
      "**": ops.exponentiation,
      "^": ops.bitwiseXor,
      "*": ops.multiplication,
      "+": ops.addition,
      "-": ops.subtraction,
      "/": ops.division,
      "<": ops.lessThan,
      "<<": ops.shiftLeft,
      "<=": ops.lessThanOrEqual,
      "==": ops.equal,
      "===": ops.strictEqual,
      ">": ops.greaterThan,
      ">>": ops.shiftRightSigned,
      ">>>": ops.shiftRightUnsigned,
      ">=": ops.greaterThanOrEqual,
      "in": ops.inOperator,
      "instanceof": ops.instanceOf,
      "|": ops.bitwiseOr,
    };
    const binaryOp = binaryOps[operator];
    if (!binaryOp) {
      throw new Error(`Unsupported binary operator: ${operator}`);
    }
    const leftCode = gen(left);
    const rightCode = gen(right);
    return [binaryOp, leftCode, rightCode];
  },

  Literal(node) {
    const { value } = node;
    return value;
  },

  UnaryExpression(node) {
    const { operator, argument } = node;
    const unaryOps = {
      "+": ops.unaryPlus,
      "-": ops.unaryMinus,
      "!": ops.logicalNot,
      "~": ops.bitwiseNot,
      "typeof": ops.typeOf,
      "void": ops.voidOp,
    };
    const unaryOp = unaryOps[operator];
    if (!unaryOp) {
      throw new Error(`Unsupported unary operator: ${operator}`);
    }
    const argCode = gen(argument);
    return [unaryOp, argCode];
  },
};
