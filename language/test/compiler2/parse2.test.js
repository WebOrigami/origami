import assert from "node:assert";
import { describe, test } from "node:test";
import { parse } from "../../src/compiler2/parse2.js";

/**
 * Parser tests
 *
 * As covered in language/src/compiler2/ReadMe.md:
 *
 * - Tests here should focus on the specific logic covered by the parser.
 * - Since tests for primitive terms like `DecimalIntegerLiteral` cover integer
 *   parsing, higher-level terms like `AdditiveExpression` should assume that
 *   basic integer parsing works.
 * - Some basic tests check the full AST, so the remaining tests can assert
 *   selected properties of an AST instead of checking full deep equality.
 */

describe("parse2", () => {
  describe("BinaryExpression", () => {
    test("addition with spaces", () => {
      assertParseExpression("2 + 3", {
        type: "BinaryExpression",
        operator: "+",
        left: { type: "Literal", value: 2, raw: "2" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("addition with multiple digits", () => {
      assertParseExpression("42 + 100", {
        type: "BinaryExpression",
        operator: "+",
        left: { type: "Literal", value: 42, raw: "42" },
        right: { type: "Literal", value: 100, raw: "100" },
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

  describe("MultiplicativeExpression", () => {
    test("multiplication with spaces", () => {
      assertParseExpression("2 * 3", {
        type: "BinaryExpression",
        operator: "*",
        left: { type: "Literal", value: 2, raw: "2" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("multiplication with multiple digits", () => {
      assertParseExpression("42 * 100", {
        type: "BinaryExpression",
        operator: "*",
        left: { type: "Literal", value: 42, raw: "42" },
        right: { type: "Literal", value: 100, raw: "100" },
      });
    });

    test("requires space before *", () => {
      assert.throws(() => {
        parseExpression("2* 3");
      });
    });

    test("requires space after *", () => {
      assert.throws(() => {
        parseExpression("2 *3");
      });
    });

    test("requires spaces around *", () => {
      assert.throws(() => {
        parseExpression("2*3");
      });
    });

    test("respects operator precedence (multiplication before addition)", () => {
      assertParseExpression("2 + 3 * 4", {
        type: "BinaryExpression",
        operator: "+",
        left: { type: "Literal", value: 2, raw: "2" },
        right: {
          type: "BinaryExpression",
          operator: "*",
          left: { type: "Literal", value: 3, raw: "3" },
          right: { type: "Literal", value: 4, raw: "4" },
        },
      });
    });

    test("nested multiplication (left associative)", () => {
      assertParseExpression("2 * 3 * 4", {
        type: "BinaryExpression",
        operator: "*",
        left: {
          type: "BinaryExpression",
          operator: "*",
          left: { type: "Literal", value: 2, raw: "2" },
          right: { type: "Literal", value: 3, raw: "3" },
        },
        right: { type: "Literal", value: 4, raw: "4" },
      });
    });

    test("division with spaces", () => {
      assertParseExpression("6 / 2", {
        type: "BinaryExpression",
        operator: "/",
        left: { type: "Literal", value: 6, raw: "6" },
        right: { type: "Literal", value: 2, raw: "2" },
      });
    });

    test("division with multiple digits", () => {
      assertParseExpression("100 / 10", {
        type: "BinaryExpression",
        operator: "/",
        left: { type: "Literal", value: 100, raw: "100" },
        right: { type: "Literal", value: 10, raw: "10" },
      });
    });

    test("chained division (left associative)", () => {
      assertParseExpression("24 / 2 / 3", {
        type: "BinaryExpression",
        operator: "/",
        left: {
          type: "BinaryExpression",
          operator: "/",
          left: { type: "Literal", value: 24, raw: "24" },
          right: { type: "Literal", value: 2, raw: "2" },
        },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("requires space before /", () => {
      assert.throws(() => {
        parseExpression("6/ 2");
      });
    });

    test("requires space after /", () => {
      assert.throws(() => {
        parseExpression("6 /2");
      });
    });

    test("requires spaces around /", () => {
      assert.throws(() => {
        parseExpression("6/2");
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

  describe("parenthesized expressions", () => {
    test("simple parenthesized literal", () => {
      assertParseExpression("( 42 )", {
        type: "Literal",
        value: 42,
        raw: "42",
      });
    });

    test("parenthesized addition", () => {
      assertParseExpression("( 2 + 3 )", {
        type: "BinaryExpression",
        operator: "+",
        left: { type: "Literal", value: 2, raw: "2" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("parentheses affect precedence (addition before multiplication)", () => {
      assertParseExpression("( 2 + 3 ) * 4", {
        type: "BinaryExpression",
        operator: "*",
        left: {
          type: "BinaryExpression",
          operator: "+",
          left: { type: "Literal", value: 2, raw: "2" },
          right: { type: "Literal", value: 3, raw: "3" },
        },
        right: { type: "Literal", value: 4, raw: "4" },
      });
    });

    test("nested parentheses", () => {
      assertParseExpression("( ( 42 ) )", {
        type: "Literal",
        value: 42,
        raw: "42",
      });
    });

    test("complex expression with multiple parenthesized groups", () => {
      assertParseExpression("( 1 + 2 ) * ( 3 + 4 )", {
        type: "BinaryExpression",
        operator: "*",
        left: {
          type: "BinaryExpression",
          operator: "+",
          left: { type: "Literal", value: 1, raw: "1" },
          right: { type: "Literal", value: 2, raw: "2" },
        },
        right: {
          type: "BinaryExpression",
          operator: "+",
          left: { type: "Literal", value: 3, raw: "3" },
          right: { type: "Literal", value: 4, raw: "4" },
        },
      });
    });
  });

  describe("whitespace handling", () => {
    test("space character", () => {
      assertParseExpression("2 + 3", {
        type: "BinaryExpression",
        operator: "+",
        left: { type: "Literal", value: 2, raw: "2" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("tab character", () => {
      assertParseExpression("2\t+\t3", {
        type: "BinaryExpression",
        operator: "+",
        left: { type: "Literal", value: 2, raw: "2" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("newline character", () => {
      assertParseExpression("2\n+\n3", {
        type: "BinaryExpression",
        operator: "+",
        left: { type: "Literal", value: 2, raw: "2" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("carriage return character", () => {
      assertParseExpression("2\r+\r3", {
        type: "BinaryExpression",
        operator: "+",
        left: { type: "Literal", value: 2, raw: "2" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("mixed whitespace types", () => {
      assertParseExpression("2 \t\n + \r 3", {
        type: "BinaryExpression",
        operator: "+",
        left: { type: "Literal", value: 2, raw: "2" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("no whitespace inside parentheses", () => {
      assertParseExpression("(42)", {
        type: "Literal",
        value: 42,
        raw: "42",
      });
    });

    test("various whitespace inside parentheses", () => {
      assertParseExpression("(\t\n42\r )", {
        type: "Literal",
        value: 42,
        raw: "42",
      });
    });
  });

  describe("UnaryExpression", () => {
    test("unary minus on literal with space", () => {
      assertParseExpression("- 42", {
        type: "UnaryExpression",
        operator: "-",
        argument: { type: "Literal", value: 42, raw: "42" },
      });
    });

    test("unary minus on literal without space", () => {
      assertParseExpression("-42", {
        type: "UnaryExpression",
        operator: "-",
        argument: { type: "Literal", value: 42, raw: "42" },
      });
    });

    test("unary minus on expression", () => {
      assertParseExpression("- 2 + 3", {
        type: "BinaryExpression",
        operator: "+",
        left: {
          type: "UnaryExpression",
          operator: "-",
          argument: { type: "Literal", value: 2, raw: "2" },
        },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("double negation with spaces", () => {
      assertParseExpression("- - 5", {
        type: "UnaryExpression",
        operator: "-",
        argument: {
          type: "UnaryExpression",
          operator: "-",
          argument: { type: "Literal", value: 5, raw: "5" },
        },
      });
    });

    test("double negation without spaces", () => {
      assertParseExpression("--5", {
        type: "UnaryExpression",
        operator: "-",
        argument: {
          type: "UnaryExpression",
          operator: "-",
          argument: { type: "Literal", value: 5, raw: "5" },
        },
      });
    });

    test("unary minus with multiplication", () => {
      assertParseExpression("- 2 * 3", {
        type: "BinaryExpression",
        operator: "*",
        left: {
          type: "UnaryExpression",
          operator: "-",
          argument: { type: "Literal", value: 2, raw: "2" },
        },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("unary minus with parenthesized expression", () => {
      assertParseExpression("- (2 + 3)", {
        type: "UnaryExpression",
        operator: "-",
        argument: {
          type: "BinaryExpression",
          operator: "+",
          left: { type: "Literal", value: 2, raw: "2" },
          right: { type: "Literal", value: 3, raw: "3" },
        },
      });
    });

    test("unary plus on literal with space", () => {
      assertParseExpression("+ 42", {
        type: "UnaryExpression",
        operator: "+",
        argument: { type: "Literal", value: 42, raw: "42" },
      });
    });

    test("unary plus on literal without space", () => {
      assertParseExpression("+42", {
        type: "UnaryExpression",
        operator: "+",
        argument: { type: "Literal", value: 42, raw: "42" },
      });
    });

    test("unary plus with expression", () => {
      assertParseExpression("+ 2 + 3", {
        type: "BinaryExpression",
        operator: "+",
        left: {
          type: "UnaryExpression",
          operator: "+",
          argument: { type: "Literal", value: 2, raw: "2" },
        },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("mixed unary operators with spaces", () => {
      assertParseExpression("- + 5", {
        type: "UnaryExpression",
        operator: "-",
        argument: {
          type: "UnaryExpression",
          operator: "+",
          argument: { type: "Literal", value: 5, raw: "5" },
        },
      });
    });

    test("mixed unary operators without spaces", () => {
      assertParseExpression("-+5", {
        type: "UnaryExpression",
        operator: "-",
        argument: {
          type: "UnaryExpression",
          operator: "+",
          argument: { type: "Literal", value: 5, raw: "5" },
        },
      });
    });
  });

  describe("unary operator spacing", () => {
    test("unary minus with various spacing", () => {
      assertParseExpression("-42", {
        type: "UnaryExpression",
        operator: "-",
        argument: { type: "Literal", value: 42, raw: "42" },
      });
    });

    test("unary plus with various spacing", () => {
      assertParseExpression("+42", {
        type: "UnaryExpression",
        operator: "+",
        argument: { type: "Literal", value: 42, raw: "42" },
      });
    });

    test("unary minus with tab", () => {
      assertParseExpression("-\t42", {
        type: "UnaryExpression",
        operator: "-",
        argument: { type: "Literal", value: 42, raw: "42" },
      });
    });

    test("unary minus with newline", () => {
      assertParseExpression("-\n42", {
        type: "UnaryExpression",
        operator: "-",
        argument: { type: "Literal", value: 42, raw: "42" },
      });
    });
  });

  describe("subtraction", () => {
    test("subtraction with spaces", () => {
      assertParseExpression("10 - 3", {
        type: "BinaryExpression",
        operator: "-",
        left: { type: "Literal", value: 10, raw: "10" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("chained subtraction (left associative)", () => {
      assertParseExpression("10 - 2 - 3", {
        type: "BinaryExpression",
        operator: "-",
        left: {
          type: "BinaryExpression",
          operator: "-",
          left: { type: "Literal", value: 10, raw: "10" },
          right: { type: "Literal", value: 2, raw: "2" },
        },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("subtraction vs unary minus", () => {
      assertParseExpression("5 - - 2", {
        type: "BinaryExpression",
        operator: "-",
        left: {
          type: "Literal",
          value: 5,
          raw: "5",
        },
        right: {
          type: "UnaryExpression",
          operator: "-",
          argument: { type: "Literal", value: 2, raw: "2" },
        },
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
