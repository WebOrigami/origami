import assert from "node:assert";
import { describe, test } from "node:test";
import gen from "../../src/compiler2/gen.js";
import * as ops from "../../src/runtime/ops.js";

describe("code generator", () => {
  describe("DecimalIntegerLiteral", () => {
    test("generates a single digit", () => {
      assertGenerate(
        {
          type: "Literal",
          value: 5,
          raw: "5",
        },
        5,
      );
    });

    test("generates multiple digits", () => {
      assertGenerate(
        {
          type: "Literal",
          value: 42,
          raw: "42",
        },
        42,
      );
    });

    test("generates zero", () => {
      assertGenerate(
        {
          type: "Literal",
          value: 0,
          raw: "0",
        },
        0,
      );
    });
  });

  describe("BinaryExpression", () => {
    test("generates addition of two literals", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "+",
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
        [ops.addition, 2, 3],
      );
    });

    test("generates addition with multiple digit operands", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "+",
          left: {
            type: "Literal",
            value: 42,
            raw: "42",
          },
          right: {
            type: "Literal",
            value: 100,
            raw: "100",
          },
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
          operator: "-",
          left: {
            type: "Literal",
            value: 5,
            raw: "5",
          },
          right: {
            type: "Literal",
            value: 3,
            raw: "3",
          },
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
        [ops.multiplication, 2, 3],
      );
    });

    test("generates multiplication with multiple digit operands", () => {
      assertGenerate(
        {
          type: "BinaryExpression",
          operator: "*",
          left: {
            type: "Literal",
            value: 42,
            raw: "42",
          },
          right: {
            type: "Literal",
            value: 100,
            raw: "100",
          },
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
          left: {
            type: "Literal",
            value: 2,
            raw: "2",
          },
          right: {
            type: "BinaryExpression",
            operator: "*",
            left: {
              type: "Literal",
              value: 3,
              raw: "3",
            },
            right: {
              type: "Literal",
              value: 4,
              raw: "4",
            },
          },
        },
        [ops.addition, 2, [ops.multiplication, 3, 4]],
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
});

function assertGenerate(ast, expected) {
  const result = gen(ast);
  assert.deepEqual(result, expected);
}
