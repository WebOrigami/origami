import assert from "node:assert";
import { describe, test } from "node:test";
import gen from "../../src/compiler2/gen.js";
import * as ops from "../../src/runtime/ops.js";

// Sample globals
const globals = {
  a: 1,
  b: 2,
  message: "Hello",
};

/**
 * Code generator tests
 *
 * As covered in language/src/compiler2/ReadMe.md:
 *
 * - Tests here should focus on the specific logic covered during code gen.
 * - Once the basic handling (e.g., associativity) of an AST node like
 *   `BinaryExpression` have been covered for one binary operator, tests for the
 *   other operators can generally just confirm that the appropriate op is
 *   output.
 * - Unless necessary, these tests omit unnecessary AST details like raw
 *   literals or source locations.
 */
describe("code generator", () => {
  describe("NumericLiteral", () => {
    test("integer value", () => {
      assertGen({ type: "Literal", value: 42 }, 42);
    });

    test("decimal with fraction", () => {
      assertGen({ type: "Literal", value: 3.14 }, 3.14);
    });

    test("decimal with leading digits", () => {
      assertGen({ type: "Literal", value: 10.5 }, 10.5);
    });

    test("decimal with trailing digits", () => {
      assertGen({ type: "Literal", value: 0.5 }, 0.5);
    });

    test("exponential notation", () => {
      assertGen({ type: "Literal", value: 1.5e2 }, 150);
    });

    test("exponential with negative exponent", () => {
      assertGen({ type: "Literal", value: 1e-2 }, 0.01);
    });

    test("decimal without leading digits", () => {
      assertGen({ type: "Literal", value: 0.123 }, 0.123);
    });
  });

  describe("BooleanLiteral", () => {
    test("true", () => {
      assertGen({ type: "Literal", value: true }, true);
    });

    test("false", () => {
      assertGen({ type: "Literal", value: false }, false);
    });
  });

  describe("NullLiteral", () => {
    test("null", () => {
      assertGen({ type: "Literal", value: null }, null);
    });
  });

  describe("UndefinedLiteral", () => {
    test("undefined", () => {
      assertGen({ type: "Literal", value: undefined }, undefined);
    });
  });

  describe("Identifier", () => {
    test("resolves global to its value", () => {
      assertGen({ type: "Identifier", name: "a" }, 1);
    });

    test("resolves another global to its value", () => {
      assertGen({ type: "Identifier", name: "message" }, "Hello");
    });

    test("throws ReferenceError for undefined identifier", () => {
      assert.throws(
        () => {
          gen({ type: "Identifier", name: "undefinedVar" }, { globals });
        },
        ReferenceError,
        "undefinedVar is not defined",
      );
    });

    test("throws ReferenceError when globals not provided", () => {
      assert.throws(
        () => {
          gen({ type: "Identifier", name: "a" }, {});
        },
        ReferenceError,
        "a is not defined",
      );
    });
  });

  describe("ArrayExpression", () => {
    test("empty array", () => {
      assertGen({ type: "ArrayExpression", elements: [] }, [ops.array]);
    });

    test("array with single element", () => {
      assertGen(
        {
          type: "ArrayExpression",
          elements: [{ type: "Literal", value: 42 }],
        },
        [ops.array, 42],
      );
    });

    test("array with multiple elements", () => {
      assertGen(
        {
          type: "ArrayExpression",
          elements: [
            { type: "Literal", value: 1 },
            { type: "Literal", value: 2 },
            { type: "Literal", value: 3 },
          ],
        },
        [ops.array, 1, 2, 3],
      );
    });

    test("sparse array with hole", () => {
      assertGen(
        {
          type: "ArrayExpression",
          elements: [
            { type: "Literal", value: 1 },
            { type: "Literal", value: undefined },
            { type: "Literal", value: 3 },
          ],
        },
        [ops.array, 1, undefined, 3],
      );
    });

    test("array with expressions", () => {
      assertGen(
        {
          type: "ArrayExpression",
          elements: [
            { type: "Literal", value: 1 },
            {
              type: "BinaryExpression",
              operator: "+",
              left: { type: "Literal", value: 2 },
              right: { type: "Literal", value: 3 },
            },
            { type: "Literal", value: 4 },
          ],
        },
        [ops.array, 1, [ops.addition, 2, 3], 4],
      );
    });
  });

  describe("CallExpression", () => {
    test("function call with no arguments", () => {
      assertGen(
        {
          type: "CallExpression",
          callee: { type: "Identifier", name: "a" },
          arguments: [],
        },
        [1],
      );
    });

    test("function call with single argument", () => {
      assertGen(
        {
          type: "CallExpression",
          callee: { type: "Identifier", name: "a" },
          arguments: [{ type: "Literal", value: 42 }],
        },
        [1, 42],
      );
    });

    test("function call with multiple arguments", () => {
      assertGen(
        {
          type: "CallExpression",
          callee: { type: "Identifier", name: "a" },
          arguments: [
            { type: "Literal", value: 1 },
            { type: "Literal", value: 2 },
          ],
        },
        [1, 1, 2],
      );
    });
  });

  describe("MemberExpression", () => {
    test("dot notation property access", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: { type: "Identifier", name: "a" },
          property: { type: "Identifier", name: "prop" },
        },
        [ops.property, 1, "prop"],
      );
    });

    test("bracket notation property access", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: { type: "Identifier", name: "a" },
          property: { type: "Literal", value: "key" },
          computed: true,
        },
        [ops.property, 1, "key"],
      );
    });

    test("bracket notation with numeric index", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: { type: "Identifier", name: "a" },
          property: { type: "Literal", value: 0 },
          computed: true,
        },
        [ops.property, 1, 0],
      );
    });

    test("optional property access", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: { type: "Identifier", name: "a" },
          property: { type: "Identifier", name: "prop" },
          optional: true,
        },
        [
          ops.optional,
          1,
          [
            ops.lambda,
            1,
            [["__optional__", [[ops.params, 0], 0]]],
            [
              ops.property,
              [[ops.params, 0], 0],
              "prop",
            ],
          ],
        ],
      );
    });

    test("optional property access followed by another property", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: {
            type: "MemberExpression",
            object: { type: "Identifier", name: "a" },
            property: { type: "Identifier", name: "b" },
            optional: true,
          },
          property: { type: "Identifier", name: "c" },
        },
        [
          ops.optional,
          1,
          [
            ops.lambda,
            1,
            [["__optional__", [[ops.params, 0], 0]]],
            [
              ops.property,
              [
                ops.property,
                [[ops.params, 0], 0],
                "b",
              ],
              "c",
            ],
          ],
        ],
      );
    });

    test("optional computed property access", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: { type: "Identifier", name: "a" },
          property: { type: "Literal", value: "key" },
          computed: true,
          optional: true,
        },
        [
          ops.optional,
          1,
          [
            ops.lambda,
            1,
            [["__optional__", [[ops.params, 0], 0]]],
            [
              ops.property,
              [[ops.params, 0], 0],
              "key",
            ],
          ],
        ],
      );
    });

    test("chained optional property access", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: {
            type: "MemberExpression",
            object: { type: "Identifier", name: "a" },
            property: { type: "Identifier", name: "b" },
            optional: true,
          },
          property: { type: "Identifier", name: "c" },
          optional: true,
        },
        [
          ops.optional,
          1,
          [
            ops.lambda,
            1,
            [["__optional__", [[ops.params, 0], 0]]],
            [
              ops.optional,
              [
                ops.property,
                [[ops.params, 0], 0],
                "b",
              ],
              [
                ops.lambda,
                1,
                [["__optional__", [[ops.params, 0], 0]]],
                [
                  ops.property,
                  [[ops.params, 0], 0],
                  "c",
                ],
              ],
            ],
          ],
        ],
      );
    });
  });

  describe("ConditionalExpression", () => {
    test("conditional with literals", () => {
      assertGen(
        {
          type: "ConditionalExpression",
          test: { type: "Literal", value: true },
          consequent: { type: "Literal", value: 1 },
          alternate: { type: "Literal", value: 2 },
        },
        [ops.conditional, true, 1, 2],
      );
    });

    test("conditional with binary expressions", () => {
      assertGen(
        {
          type: "ConditionalExpression",
          test: {
            type: "BinaryExpression",
            operator: "===",
            left: { type: "Literal", value: 2 },
            right: { type: "Literal", value: 2 },
          },
          consequent: { type: "Literal", value: 1 },
          alternate: { type: "Literal", value: 0 },
        },
        [ops.conditional, [ops.strictEqual, 2, 2], 1, 0],
      );
    });

    test("conditional nested in consequent (right-associative)", () => {
      assertGen(
        {
          type: "ConditionalExpression",
          test: { type: "Literal", value: true },
          consequent: {
            type: "ConditionalExpression",
            test: { type: "Literal", value: false },
            consequent: { type: "Literal", value: 1 },
            alternate: { type: "Literal", value: 2 },
          },
          alternate: { type: "Literal", value: 3 },
        },
        [ops.conditional, true, [ops.conditional, false, 1, 2], 3],
      );
    });
  });

  describe("SequenceExpression", () => {
    test("two expressions", () => {
      assertGen(
        {
          type: "SequenceExpression",
          expressions: [
            { type: "Literal", value: 1 },
            { type: "Literal", value: 2 },
          ],
        },
        [ops.comma, 1, 2],
      );
    });

    test("three expressions", () => {
      assertGen(
        {
          type: "SequenceExpression",
          expressions: [
            { type: "Literal", value: 1 },
            { type: "Literal", value: 2 },
            { type: "Literal", value: 3 },
          ],
        },
        [ops.comma, 1, 2, 3],
      );
    });

    test("sequence with complex expressions", () => {
      assertGen(
        {
          type: "SequenceExpression",
          expressions: [
            {
              type: "BinaryExpression",
              operator: "+",
              left: { type: "Literal", value: 1 },
              right: { type: "Literal", value: 2 },
            },
            {
              type: "BinaryExpression",
              operator: "*",
              left: { type: "Literal", value: 3 },
              right: { type: "Literal", value: 4 },
            },
          ],
        },
        [ops.comma, [ops.addition, 1, 2], [ops.multiplication, 3, 4]],
      );
    });
  });

  describe("ArrowFunctionExpression", () => {
    test("zero-argument arrow function with literal", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [],
          body: { type: "Literal", value: 42 },
          expression: true,
        },
        [ops.lambda, 0, [], 42],
      );
    });

    test("zero-argument arrow function with expression", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Literal", value: 1 },
            right: { type: "Literal", value: 2 },
          },
          expression: true,
        },
        [ops.lambda, 0, [], [ops.addition, 1, 2]],
      );
    });
  });

  describe("BinaryExpression", () => {
    test("addition of two literals", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "+",
          left: { type: "Literal", value: 2 },
          right: { type: "Literal", value: 3 },
        },
        [ops.addition, 2, 3],
      );
    });

    test("nested addition (left associative)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "+",
          left: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Literal", value: 1 },
            right: { type: "Literal", value: 2 },
          },
          right: { type: "Literal", value: 3 },
        },
        [ops.addition, [ops.addition, 1, 2], 3],
      );
    });

    test("subtraction of two literals", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "-",
          left: { type: "Literal", value: 5 },
          right: { type: "Literal", value: 3 },
        },
        [ops.subtraction, 5, 3],
      );
    });

    test("nested subtraction (left associative)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "-",
          left: {
            type: "BinaryExpression",
            operator: "-",
            left: { type: "Literal", value: 10 },
            right: { type: "Literal", value: 3 },
          },
          right: { type: "Literal", value: 2 },
        },
        [ops.subtraction, [ops.subtraction, 10, 3], 2],
      );
    });
  });

  describe("ExponentiationExpression", () => {
    test("exponentiation of two literals", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "**",
          left: { type: "Literal", value: 2 },
          right: { type: "Literal", value: 3 },
        },
        [ops.exponentiation, 2, 3],
      );
    });

    test("nested exponentiation (right associative)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "**",
          left: { type: "Literal", value: 2 },
          right: {
            type: "BinaryExpression",
            operator: "**",
            left: { type: "Literal", value: 3 },
            right: { type: "Literal", value: 2 },
          },
        },
        [ops.exponentiation, 2, [ops.exponentiation, 3, 2]],
      );
    });

    test("exponentiation higher precedence than multiplication", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "*",
          left: { type: "Literal", value: 2 },
          right: {
            type: "BinaryExpression",
            operator: "**",
            left: { type: "Literal", value: 3 },
            right: { type: "Literal", value: 2 },
          },
        },
        [ops.multiplication, 2, [ops.exponentiation, 3, 2]],
      );
    });
  });

  describe("EqualityExpression", () => {
    test("strict equality", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "===",
          left: { type: "Literal", value: 2 },
          right: { type: "Literal", value: 2 },
        },
        [ops.strictEqual, 2, 2],
      );
    });

    test("strict inequality", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "!==",
          left: { type: "Literal", value: 2 },
          right: { type: "Literal", value: 3 },
        },
        [ops.notStrictEqual, 2, 3],
      );
    });

    test("loose equality", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "==",
          left: { type: "Literal", value: 2 },
          right: { type: "Literal", value: 2 },
        },
        [ops.equal, 2, 2],
      );
    });

    test("loose inequality", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "!=",
          left: { type: "Literal", value: 2 },
          right: { type: "Literal", value: 3 },
        },
        [ops.notEqual, 2, 3],
      );
    });

    test("nested equality (left associative)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "===",
          left: {
            type: "BinaryExpression",
            operator: "===",
            left: { type: "Literal", value: 1 },
            right: { type: "Literal", value: 1 },
          },
          right: { type: "Literal", value: 1 },
        },
        [ops.strictEqual, [ops.strictEqual, 1, 1], 1],
      );
    });
  });

  describe("LogicalExpression", () => {
    test("logical AND", () => {
      assertGen(
        {
          type: "LogicalExpression",
          operator: "&&",
          left: { type: "Literal", value: true },
          right: {
            type: "ArrowFunctionExpression",
            params: [],
            body: { type: "Literal", value: false },
            expression: true,
          },
        },
        [ops.logicalAnd, true, [ops.lambda, 0, [], false]],
      );
    });

    test("logical OR", () => {
      assertGen(
        {
          type: "LogicalExpression",
          operator: "||",
          left: { type: "Literal", value: true },
          right: {
            type: "ArrowFunctionExpression",
            params: [],
            body: { type: "Literal", value: false },
            expression: true,
          },
        },
        [ops.logicalOr, true, [ops.lambda, 0, [], false]],
      );
    });

    test("nullish coalescing", () => {
      assertGen(
        {
          type: "LogicalExpression",
          operator: "??",
          left: { type: "Literal", value: null },
          right: {
            type: "ArrowFunctionExpression",
            params: [],
            body: { type: "Literal", value: 42 },
            expression: true,
          },
        },
        [ops.nullishCoalescing, null, [ops.lambda, 0, [], 42]],
      );
    });

    test("nested logical AND (left associative)", () => {
      assertGen(
        {
          type: "LogicalExpression",
          operator: "&&",
          left: {
            type: "LogicalExpression",
            operator: "&&",
            left: { type: "Literal", value: true },
            right: {
              type: "ArrowFunctionExpression",
              params: [],
              body: { type: "Literal", value: false },
              expression: true,
            },
          },
          right: {
            type: "ArrowFunctionExpression",
            params: [],
            body: { type: "Literal", value: true },
            expression: true,
          },
        },
        [
          ops.logicalAnd,
          [ops.logicalAnd, true, [ops.lambda, 0, [], false]],
          [ops.lambda, 0, [], true],
        ],
      );
    });
  });

  describe("RelationalExpression", () => {
    test("less than", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "<",
          left: { type: "Literal", value: 2 },
          right: { type: "Literal", value: 3 },
        },
        [ops.lessThan, 2, 3],
      );
    });

    test("greater than", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: ">",
          left: { type: "Literal", value: 3 },
          right: { type: "Literal", value: 2 },
        },
        [ops.greaterThan, 3, 2],
      );
    });

    test("less than or equal", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "<=",
          left: { type: "Literal", value: 2 },
          right: { type: "Literal", value: 3 },
        },
        [ops.lessThanOrEqual, 2, 3],
      );
    });

    test("greater than or equal", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: ">=",
          left: { type: "Literal", value: 3 },
          right: { type: "Literal", value: 2 },
        },
        [ops.greaterThanOrEqual, 3, 2],
      );
    });

    test("nested relational (left associative)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "<",
          left: {
            type: "BinaryExpression",
            operator: "<",
            left: { type: "Literal", value: 1 },
            right: { type: "Literal", value: 2 },
          },
          right: { type: "Literal", value: 3 },
        },
        [ops.lessThan, [ops.lessThan, 1, 2], 3],
      );
    });
  });

  describe("BitwiseExpression", () => {
    test("bitwise AND", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "&",
          left: { type: "Literal", value: 5 },
          right: { type: "Literal", value: 3 },
        },
        [ops.bitwiseAnd, 5, 3],
      );
    });

    test("bitwise OR", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "|",
          left: { type: "Literal", value: 5 },
          right: { type: "Literal", value: 3 },
        },
        [ops.bitwiseOr, 5, 3],
      );
    });

    test("bitwise XOR", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "^",
          left: { type: "Literal", value: 5 },
          right: { type: "Literal", value: 3 },
        },
        [ops.bitwiseXor, 5, 3],
      );
    });

    test("left shift", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "<<",
          left: { type: "Literal", value: 5 },
          right: { type: "Literal", value: 1 },
        },
        [ops.shiftLeft, 5, 1],
      );
    });

    test("right shift (signed)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: ">>",
          left: { type: "Literal", value: 5 },
          right: { type: "Literal", value: 1 },
        },
        [ops.shiftRightSigned, 5, 1],
      );
    });

    test("right shift (unsigned)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: ">>>",
          left: { type: "Literal", value: 5 },
          right: { type: "Literal", value: 1 },
        },
        [ops.shiftRightUnsigned, 5, 1],
      );
    });

    test("chained bitwise AND (left associative)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "&",
          left: {
            type: "BinaryExpression",
            operator: "&",
            left: { type: "Literal", value: 1 },
            right: { type: "Literal", value: 2 },
          },
          right: { type: "Literal", value: 3 },
        },
        [ops.bitwiseAnd, [ops.bitwiseAnd, 1, 2], 3],
      );
    });
  });

  describe("MultiplicativeExpression", () => {
    test("multiplication of two literals", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "*",
          left: { type: "Literal", value: 2 },
          right: { type: "Literal", value: 3 },
        },
        [ops.multiplication, 2, 3],
      );
    });

    test("nested multiplication (left associative)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "*",
          left: {
            type: "BinaryExpression",
            operator: "*",
            left: { type: "Literal", value: 2 },
            right: { type: "Literal", value: 3 },
          },
          right: {
            type: "Literal",
            value: 4,
          },
        },
        [ops.multiplication, [ops.multiplication, 2, 3], 4],
      );
    });

    test("mixed addition and multiplication (respects precedence)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "+",
          left: { type: "Literal", value: 2 },
          right: {
            type: "BinaryExpression",
            operator: "*",
            left: { type: "Literal", value: 3 },
            right: { type: "Literal", value: 4 },
          },
        },
        [ops.addition, 2, [ops.multiplication, 3, 4]],
      );
    });

    test("division of two literals", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "/",
          left: { type: "Literal", value: 6 },
          right: { type: "Literal", value: 2 },
        },
        [ops.division, 6, 2],
      );
    });

    test("chained division (left associative)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "/",
          left: {
            type: "BinaryExpression",
            operator: "/",
            left: { type: "Literal", value: 24 },
            right: { type: "Literal", value: 2 },
          },
          right: { type: "Literal", value: 3 },
        },
        [ops.division, [ops.division, 24, 2], 3],
      );
    });

    test("mixed multiplication and division", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "*",
          left: { type: "Literal", value: 10 },
          right: {
            type: "BinaryExpression",
            operator: "/",
            left: { type: "Literal", value: 20 },
            right: { type: "Literal", value: 4 },
          },
        },
        [ops.multiplication, 10, [ops.division, 20, 4]],
      );
    });

    test("modulo of two literals", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "%",
          left: { type: "Literal", value: 10 },
          right: { type: "Literal", value: 3 },
        },
        [ops.remainder, 10, 3],
      );
    });

    test("chained modulo (left associative)", () => {
      assertGen(
        {
          type: "BinaryExpression",
          operator: "%",
          left: {
            type: "BinaryExpression",
            operator: "%",
            left: { type: "Literal", value: 10 },
            right: { type: "Literal", value: 3 },
          },
          right: { type: "Literal", value: 2 },
        },
        [ops.remainder, [ops.remainder, 10, 3], 2],
      );
    });
  });

  describe("error handling", () => {
    test("rejects unknown node types", () => {
      assert.throws(() => {
        gen({
          type: "UnknownNodeType",
        });
      }, /Unknown AST node type/);
    });

    test("rejects null node", () => {
      assert.throws(() => {
        gen(null);
      }, /Expected an AST node/);
    });

    test("rejects undefined node", () => {
      assert.throws(() => {
        gen(undefined);
      }, /Expected an AST node/);
    });

    test("rejects non-object values", () => {
      assert.throws(() => {
        gen("string");
      }, /Expected an AST node/);
    });
  });

  describe("UnaryExpression", () => {
    test("unary minus on literal", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "-",
          argument: { type: "Literal", value: 5 },
        },
        [ops.unaryMinus, 5],
      );
    });

    test("unary minus on binary expression", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "-",
          argument: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Literal", value: 2 },
            right: { type: "Literal", value: 3 },
          },
        },
        [ops.unaryMinus, [ops.addition, 2, 3]],
      );
    });

    test("double negation", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "-",
          argument: {
            type: "UnaryExpression",
            operator: "-",
            argument: { type: "Literal", value: 7 },
          },
        },
        [ops.unaryMinus, [ops.unaryMinus, 7]],
      );
    });

    test("unary plus on literal", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "+",
          argument: { type: "Literal", value: 5 },
        },
        [ops.unaryPlus, 5],
      );
    });

    test("mixed unary operators", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "-",
          argument: {
            type: "UnaryExpression",
            operator: "+",
            argument: { type: "Literal", value: 7 },
          },
        },
        [ops.unaryMinus, [ops.unaryPlus, 7]],
      );
    });

    test("logical NOT on literal", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "!",
          argument: { type: "Literal", value: 1 },
        },
        [ops.logicalNot, 1],
      );
    });

    test("bitwise NOT on literal", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "~",
          argument: { type: "Literal", value: 42 },
        },
        [ops.bitwiseNot, 42],
      );
    });

    test("typeof on literal", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "typeof",
          argument: { type: "Literal", value: 42 },
        },
        [ops.typeOf, 42],
      );
    });

    test("void on literal", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "void",
          argument: { type: "Literal", value: 0 },
        },
        [ops.voidOp, 0],
      );
    });

    test("stacked logical NOT", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "!",
          argument: {
            type: "UnaryExpression",
            operator: "!",
            argument: { type: "Literal", value: 1 },
          },
        },
        [ops.logicalNot, [ops.logicalNot, 1]],
      );
    });
  });
});

function assertGen(ast, expected) {
  const result = gen(ast, { globals });
  assert.deepEqual(result, expected);
}
