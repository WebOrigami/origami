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

/**
 * Collect all accesses in a MemberExpression chain.
 * Returns { object, accesses } where accesses is an array of
 * { property, computed, optional } objects.
 */
function collectMemberAccesses(node) {
  if (node.type !== "MemberExpression") {
    return { object: node, accesses: [] };
  }

  const { object, accesses } = collectMemberAccesses(node.object);
  accesses.push({
    property: node.property,
    computed: node.computed,
    optional: node.optional,
  });
  return { object, accesses };
}

/**
 * Build the lambda body that applies a chain of accesses to __optional__.
 * When an optional access is encountered (after the first one), the remaining accesses
 * are wrapped in a nested ops.optional call.
 * @param {Array} accesses - Array of { property, computed, optional }
 */
function buildAccessChain(accesses) {
  if (accesses.length === 0) {
    return [[ops.params, 0], 0]; // just return the parameter
  }

  if (accesses.length === 1) {
    // Single access - just apply it
    const access = accesses[0];
    const propertyCode = access.computed
      ? gen(access.property, {})
      : access.property.name;
    return [ops.property, [[ops.params, 0], 0], propertyCode];
  }

  // Multiple accesses
  const firstAccess = accesses[0];
  const firstPropertyCode = firstAccess.computed
    ? gen(firstAccess.property, {})
    : firstAccess.property.name;
  
  let result = [ops.property, [[ops.params, 0], 0], firstPropertyCode];

  for (let i = 1; i < accesses.length; i++) {
    const access = accesses[i];
    const propertyCode = access.computed
      ? gen(access.property, {})
      : access.property.name;

    if (access.optional) {
      // For optional access, wrap in nested ops.optional
      return [
        ops.optional,
        result,
        [
          ops.lambda,
          1,
          [["__optional__", [[ops.params, 0], 0]]],
          buildAccessChain(accesses.slice(i)),
        ],
      ];
    } else {
      result = [ops.property, result, propertyCode];
    }
  }

  return result;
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
    const { object, accesses } = collectMemberAccesses(node);

    if (accesses.length === 0) {
      // Just the base object, no member access
      return gen(object, context);
    }

    // Check if there's any optional access
    const hasOptional = accesses.some((access) => access.optional);

    if (!hasOptional) {
      // No optional access, generate normally
      let result = gen(object, context);
      for (const access of accesses) {
        const propertyCode = access.computed
          ? gen(access.property, context)
          : access.property.name;
        result = [ops.property, result, propertyCode];
      }
      return result;
    }

    // Has optional access(es) - use optional chaining
    const baseCode = gen(object, context);
    const lambdaBody = buildAccessChain(accesses);

    return [
      ops.optional,
      baseCode,
      [
        ops.lambda,
        1,
        [["__optional__", [[ops.params, 0], 0]]],
        lambdaBody,
      ],
    ];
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
