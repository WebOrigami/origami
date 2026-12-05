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
    if (operator === "+") {
      const leftCode = gen(left);
      const rightCode = gen(right);
      return [ops.addition, leftCode, rightCode];
    } else if (operator === "*") {
      const leftCode = gen(left);
      const rightCode = gen(right);
      return [ops.multiplication, leftCode, rightCode];
    } else {
      throw new Error(`Unsupported binary operator: ${operator}`);
    }
  },

  Literal(node) {
    const { value } = node;
    return value;
  },
};
