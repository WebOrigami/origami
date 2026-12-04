import assert from "node:assert";
import { describe, test } from "node:test";
import { parse } from "../../src/compiler2/parse2.js";

describe("parse2", () => {
  describe("BinaryExpression", () => {
    test("addition with spaces", () => {
      assertParseExpression("2 + 3", {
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
      });
    });

    test("addition with multiple digits", () => {
      assertParseExpression("42 + 100", {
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
      });
    });

    test("requires space before +", () => {
      assert.throws(() => {
        parseExpression("2+ 3");
      });
    });

    test("requires space after +", () => {
      assert.throws(() => {
        parseExpression("2 +3");
      });
    });

    test("requires spaces around +", () => {
      assert.throws(() => {
        parseExpression("2+3");
      });
    });
  });

  describe("DecimalIntegerLiteral", () => {
    test("single digit", () => {
      assertParseExpression("5", {
        type: "Literal",
        value: 5,
        raw: "5",
      });
    });

    test("multiple digits", () => {
      assertParseExpression("42", {
        type: "Literal",
        value: 42,
        raw: "42",
      });
    });

    test("zero", () => {
      assertParseExpression("0", {
        type: "Literal",
        value: 0,
        raw: "0",
      });
    });

    test("large numbers", () => {
      assertParseExpression("999999999", {
        type: "Literal",
        value: 999999999,
        raw: "999999999",
      });
    });

    test("rejects non-numeric input", () => {
      assert.throws(() => {
        parseExpression("abc");
      });
    });

    test("rejects empty input", () => {
      assert.throws(() => {
        parseExpression("");
      });
    });

    test("rejects decimal numbers", () => {
      assert.throws(() => {
        parseExpression("3.14");
      });
    });
  });
});

function parseExpression(source) {
  return parse(source, { startRule: "Expression" });
}

function assertParseExpression(source, expected) {
  const ast = parseExpression(source);
  assert.deepEqual(ast, expected);
}
