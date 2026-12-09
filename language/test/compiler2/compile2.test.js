import assert from "node:assert";
import { describe, test } from "node:test";
import { expression } from "../../src/compiler2/compile2.js";
import * as ops from "../../src/runtime/ops.js";

/**
 * End-to-end compile+run evaluation tests for JavaScript language equivalence
 * in Origami. Separate tests cover Origami-specific extensions or deviations.
 *
 * These tests generally rely on using JavaScript `eval()` to compare Origami's
 * evaluation with JavaScript.
 *
 * These tests assume that full behavior of each individual op (e.g.,
 * ops.addition) is separately and sufficiently tested, so these tests focus on
 * basic end-to-end elements (numbers evaluate as expected, the `+` operator
 * works end-to-end) and representative combinations.
 */

describe("compile2", () => {
  describe("literals", () => {
    test("simple decimal literal", () => {
      return assertCompile("42", 42);
    });

    test("zero", () => {
      return assertCompile("0", 0);
    });

    test("large numbers", () => {
      return assertCompile("999999999", 999999999);
    });
  });

  describe("addition", () => {
    test("addition of two literals", () => {
      return assertCompile("2 + 3", 5);
    });

    test("addition with multiple digit operands", () => {
      return assertCompile("42 + 100", 142);
    });

    test("nested addition (left associative)", () => {
      return assertCompile("1 + 2 + 3", 6);
    });
  });

  describe("multiplication", () => {
    test("simple multiplication", () => {
      return assertCompile("2 * 3", 6);
    });

    test("multiplication with multiple digits", () => {
      return assertCompile("42 * 100", 4200);
    });

    test("nested multiplication (left associative)", () => {
      return assertCompile("2 * 3 * 4", 24);
    });
  });

  describe("division", () => {
    test("simple division", () => {
      return assertCompile("6 / 2", 3);
    });

    test("division with multiple digits", () => {
      return assertCompile("100 / 10", 10);
    });

    test("chained division (left associative)", () => {
      return assertCompile("24 / 2 / 3", 4);
    });

    test("mixed multiplication and division (left-to-right)", () => {
      return assertCompile("20 * 3 / 2", 30);
    });
  });

  describe("operator precedence", () => {
    test("respects operator precedence (multiplication before addition)", () => {
      return assertCompile("2 + 3 * 4", 14);
    });

    test("mixed operators with precedence", () => {
      return assertCompile("1 + 2 * 3 + 4", 11);
    });
  });

  describe("parenthesized expressions", () => {
    test("simple parenthesized literal", () => {
      return assertCompile("(42)", 42);
    });

    test("parenthesized addition", () => {
      return assertCompile("(2 + 3)", 5);
    });

    test("parentheses override precedence (addition before multiplication)", () => {
      return assertCompile("(2 + 3) * 4", 20);
    });

    test("nested parentheses", () => {
      return assertCompile("((42))", 42);
    });

    test("complex expression with multiple parenthesized groups", () => {
      return assertCompile("(1 + 2) * (3 + 4)", 21);
    });
  });

  describe("compilation errors", () => {
    test("rejects invalid syntax", () => {
      assert.throws(() => {
        expression("not a valid expression");
      });
    });

    test("rejects binary operators without spaces", () => {
      assert.throws(() => {
        expression("2+3");
      });
    });

    test("rejects unsupported operators", () => {
      assert.throws(() => {
        expression("2 % 3");
      });
    });

    test("rejects empty input", () => {
      assert.throws(() => {
        expression("");
      });
    });

    test("rejects decimal numbers", () => {
      assert.throws(() => {
        expression("3.14");
      });
    });
  });

  describe("instruction array generation", () => {
    test("simple addition", () => {
      const fn = expression("2 + 3");
      const expectedCode = [ops.addition, 2, 3];
      assert.deepEqual(fn.code, expectedCode);
    });

    test("nested addition", () => {
      const fn = expression("1 + 2 + 3");
      const expectedCode = [ops.addition, [ops.addition, 1, 2], 3];
      assert.deepEqual(fn.code, expectedCode);
    });

    test("single literal", () => {
      const fn = expression("42");
      assert.strictEqual(fn.code, 42);
    });
  });

  describe("source as object", () => {
    test("accepts source as object with text property", () => {
      return assertCompile({ text: "5 + 10" }, 15);
    });
  });

  describe("unary minus", () => {
    test("simple negation", () => {
      return assertCompile("- 42", -42);
    });

    test("negation of single digit", () => {
      return assertCompile("- 1", -1);
    });

    test("double negation", () => {
      return assertCompile("- - 5", 5);
    });

    test("negation with addition", () => {
      return assertCompile("- 2 + 3", 1);
    });

    test("negation with multiplication", () => {
      return assertCompile("- 3 * 4", -12);
    });

    test("negation with parenthesized expression", () => {
      return assertCompile("- (2 + 3)", -5);
    });

    test("precedence: negation before multiplication", () => {
      return assertCompile("2 * - 3", -6);
    });
  });

  describe("unary plus", () => {
    test("unary plus on positive number", () => {
      return assertCompile("+ 42", 42);
    });

    test("unary plus on single digit", () => {
      return assertCompile("+ 7", 7);
    });

    test("double unary plus", () => {
      return assertCompile("+ + 5", 5);
    });

    test("unary plus with addition", () => {
      return assertCompile("+ 2 + 3", 5);
    });

    test("unary plus with multiplication", () => {
      return assertCompile("+ 3 * 4", 12);
    });

    test("unary plus with parenthesized expression", () => {
      return assertCompile("+ (2 + 3)", 5);
    });

    test("mixed unary operators", () => {
      return assertCompile("- + 5", -5);
    });

    test("mixed unary operators reversed", () => {
      return assertCompile("+ - 3", -3);
    });
  });

  describe("unary operator spacing", () => {
    test("unary minus without space", () => {
      return assertCompile("-42", -42);
    });

    test("unary plus without space", () => {
      return assertCompile("+42", 42);
    });

    test("mixed unary operators without spaces", () => {
      return assertCompile("-+5", -5);
    });

    test("unary minus with complex expression (no space)", () => {
      return assertCompile("-2 * 3", -6);
    });
  });

  describe("subtraction", () => {
    test("simple subtraction", () => {
      return assertCompile("42 - 10", 32);
    });

    test("subtraction of single digit", () => {
      return assertCompile("7 - 3", 4);
    });

    test("chained subtraction (left associative)", () => {
      return assertCompile("10 - 2 - 3", 5);
    });

    test("subtraction with addition", () => {
      return assertCompile("2 - 1 + 3", 4);
    });

    test("subtraction with multiplication", () => {
      return assertCompile("10 - 2 * 3", 4);
    });

    test("subtraction with parenthesized expression", () => {
      return assertCompile("10 - (2 + 3)", 5);
    });

    test("precedence: multiplication before subtraction", () => {
      return assertCompile("2 - 3 * 4", -10);
    });

    test("mixed addition and subtraction", () => {
      return assertCompile("10 + 5 - 3", 12);
    });
  });

  assertJsEquivalence("operator precedence", [
    "1 + 2 * 3 + 4",
    "20 * 3 / 2",
    "(2 + 3) * 4",
    "(1 + 2) * (3 + 4)",
  ]);
});

// Assert evaluated result is both the expected result and the same as what
// JavaScript would produce.
async function assertCompile(source, expected) {
  const text = typeof source === "string" ? source : source.text;
  const fn = expression(text);
  const result = await fn();
  assert.strictEqual(result, expected);
}

function assertJsEquivalence(suiteName, tests) {
  describe(suiteName, async () => {
    for (const source of tests) {
      test(source, async () => assertCompile(source, eval(source)));
    }
  });
}
