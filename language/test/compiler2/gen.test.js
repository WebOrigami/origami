import assert from "node:assert";
import { describe, test } from "node:test";
import gen from "../../src/compiler2/gen.js";
import * as ops from "../../src/runtime/ops.js";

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
 */

describe("code generator", () => {
  describe("DecimalIntegerLiteral", () => {
    test("generates a single digit", () => {
      assertGenerate({ type: "Literal", value: 5, raw: "5" }, 5);
    });

    test("generates multiple digits", () => {
      assertGenerate({ type: "Literal", value: 42, raw: "42" }, 42);
    });

    test("generates zero", () => {
      assertGenerate({ type: "Literal", value: 0, raw: "0" }, 0);
    });
  });

  describe("BinaryExpression", () => {
    test("generates addition of two literals", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "+",
          left: { type: "Literal", value: 2, raw: "2" },
          right: { type: "Literal", value: 3, raw: "3" },
        },
        [ops.addition, 2, 3],
      );
    });

    test("generates addition with multiple digit operands", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "+",
          left: { type: "Literal", value: 42, raw: "42" },
          right: { type: "Literal", value: 100, raw: "100" },
        },
        [ops.addition, 42, 100],
      );
    });

    test("generates nested addition (left associative)", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "+",
          left: {
            type: "BinaryExpression",
            operator: "+",
            left: {
              type: "Literal",
              value: 1,
              raw: "1",
            },
            right: {
              type: "Literal",
              value: 2,
              raw: "2",
            },
          },
          right: {
            type: "Literal",
            value: 3,
            raw: "3",
          },
        },
        [ops.addition, [ops.addition, 1, 2], 3],
      );
    });

    test("rejects unsupported binary operators", () => {
      assert.throws(() => {
        gen({
          type: "BinaryExpression",
          operator: "%",
          left: { type: "Literal", value: 5, raw: "5" },
          right: { type: "Literal", value: 3, raw: "3" },
        });
      }, /Unsupported binary operator/);
    });
  });

  describe("MultiplicativeExpression", () => {
    test("generates multiplication of two literals", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "*",
          left: { type: "Literal", value: 2, raw: "2" },
          right: { type: "Literal", value: 3, raw: "3" },
        },
        [ops.multiplication, 2, 3],
      );
    });

    test("generates multiplication with multiple digit operands", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "*",
          left: { type: "Literal", value: 42, raw: "42" },
          right: { type: "Literal", value: 100, raw: "100" },
        },
        [ops.multiplication, 42, 100],
      );
    });

    test("generates nested multiplication (left associative)", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "*",
          left: {
            type: "BinaryExpression",
            operator: "*",
            left: {
              type: "Literal",
              value: 2,
              raw: "2",
            },
            right: {
              type: "Literal",
              value: 3,
              raw: "3",
            },
          },
          right: {
            type: "Literal",
            value: 4,
            raw: "4",
          },
        },
        [ops.multiplication, [ops.multiplication, 2, 3], 4],
      );
    });

    test("generates mixed addition and multiplication (respects precedence)", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "+",
          left: { type: "Literal", value: 2, raw: "2" },
          right: {
            type: "BinaryExpression",
            operator: "*",
            left: { type: "Literal", value: 3, raw: "3" },
            right: { type: "Literal", value: 4, raw: "4" },
          },
        },
        [ops.addition, 2, [ops.multiplication, 3, 4]],
      );
    });

    test("generates division of two literals", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "/",
          left: { type: "Literal", value: 6, raw: "6" },
          right: { type: "Literal", value: 2, raw: "2" },
        },
        [ops.division, 6, 2],
      );
    });

    test("generates division with multiple digit operands", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "/",
          left: { type: "Literal", value: 100, raw: "100" },
          right: { type: "Literal", value: 10, raw: "10" },
        },
        [ops.division, 100, 10],
      );
    });

    test("generates chained division (left associative)", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "/",
          left: {
            type: "BinaryExpression",
            operator: "/",
            left: { type: "Literal", value: 24, raw: "24" },
            right: { type: "Literal", value: 2, raw: "2" },
          },
          right: { type: "Literal", value: 3, raw: "3" },
        },
        [ops.division, [ops.division, 24, 2], 3],
      );
    });

    test("generates mixed multiplication and division", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "*",
          left: { type: "Literal", value: 10, raw: "10" },
          right: {
            type: "BinaryExpression",
            operator: "/",
            left: { type: "Literal", value: 20, raw: "20" },
            right: { type: "Literal", value: 4, raw: "4" },
          },
        },
        [ops.multiplication, 10, [ops.division, 20, 4]],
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
    test("generates unary minus on literal", () => {
      assertGenerate(
        {
          type: "UnaryExpression",
          operator: "-",
          argument: { type: "Literal", value: 5, raw: "5" },
        },
        [ops.unaryMinus, 5],
      );
    });

    test("generates unary minus on binary expression", () => {
      assertGenerate(
        {
          type: "UnaryExpression",
          operator: "-",
          argument: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Literal", value: 2, raw: "2" },
            right: { type: "Literal", value: 3, raw: "3" },
          },
        },
        [ops.unaryMinus, [ops.addition, 2, 3]],
      );
    });

    test("generates double negation", () => {
      assertGenerate(
        {
          type: "UnaryExpression",
          operator: "-",
          argument: {
            type: "UnaryExpression",
            operator: "-",
            argument: { type: "Literal", value: 7, raw: "7" },
          },
        },
        [ops.unaryMinus, [ops.unaryMinus, 7]],
      );
    });

    test("rejects unsupported unary operators", () => {
      assert.throws(() => {
        gen({
          type: "UnaryExpression",
          operator: "!",
          argument: { type: "Literal", value: 5, raw: "5" },
        });
      }, /Unsupported unary operator/);
    });

    test("generates unary plus on literal", () => {
      assertGenerate(
        {
          type: "UnaryExpression",
          operator: "+",
          argument: { type: "Literal", value: 5, raw: "5" },
        },
        [ops.unaryPlus, 5],
      );
    });

    test("generates unary plus on binary expression", () => {
      assertGenerate(
        {
          type: "UnaryExpression",
          operator: "+",
          argument: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Literal", value: 2, raw: "2" },
            right: { type: "Literal", value: 3, raw: "3" },
          },
        },
        [ops.unaryPlus, [ops.addition, 2, 3]],
      );
    });

    test("generates mixed unary operators", () => {
      assertGenerate(
        {
          type: "UnaryExpression",
          operator: "-",
          argument: {
            type: "UnaryExpression",
            operator: "+",
            argument: { type: "Literal", value: 7, raw: "7" },
          },
        },
        [ops.unaryMinus, [ops.unaryPlus, 7]],
      );
    });
  });

  describe("subtraction", () => {
    test("generates subtraction of two literals", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "-",
          left: { type: "Literal", value: 10, raw: "10" },
          right: { type: "Literal", value: 3, raw: "3" },
        },
        [ops.subtraction, 10, 3],
      );
    });

    test("generates chained subtraction (left associative)", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "-",
          left: {
            type: "BinaryExpression",
            operator: "-",
            left: { type: "Literal", value: 10, raw: "10" },
            right: { type: "Literal", value: 2, raw: "2" },
          },
          right: { type: "Literal", value: 3, raw: "3" },
        },
        [ops.subtraction, [ops.subtraction, 10, 2], 3],
      );
    });

    test("generates mixed addition and subtraction", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "-",
          left: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Literal", value: 10, raw: "10" },
            right: { type: "Literal", value: 5, raw: "5" },
          },
          right: { type: "Literal", value: 3, raw: "3" },
        },
        [ops.subtraction, [ops.addition, 10, 5], 3],
      );
    });
  });
});

function assertGenerate(ast, expected) {
  const result = gen(ast);
  assert.deepEqual(result, expected);
}
