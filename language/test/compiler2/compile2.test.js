import assert from "node:assert";
import { describe, test } from "node:test";
import { expression } from "../../src/compiler2/compile2.js";
import * as ops from "../../src/runtime/ops.js";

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
        expression("2 - 3");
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
});

async function assertCompile(source, expected) {
  const fn = expression(source);
  const result = await fn();
  assert.strictEqual(result, expected);
}
