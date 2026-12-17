import assert from "node:assert";
import { describe, test } from "node:test";
import { assertAst, parseExpression } from "./helpers.js";

/**
 * Tests for parsing Origami extensions to JavaScript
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

describe("parse Origami extensions", () => {
  describe("Reference", () => {
    test("simple identifier", () => {
      assertAst("a", { type: "Identifier", name: "a" });
    });

    test("identifier with mixed characters", () => {
      assertAst("_$var123", { type: "Identifier", name: "_$var123" });
    });

    test("identifier with characters that can't be used in JavaScript identifiers", () => {
      assertAst("package-lock.json", {
        type: "Identifier",
        name: "package-lock.json",
      });
    });

    test("identifier cannot start with digit", () => {
      assert.throws(() => {
        parseExpression("1var");
      });
    });

    test("reserved word is not an identifier", () => {
      const result = parseExpression("false");
      assert.strictEqual(result.type, "Literal");
      assert.strictEqual(result.value, false);
    });

    test("identifier can start with a reserved word", () => {
      assertAst("falseValue", { type: "Identifier", name: "falseValue" });
    });
  });
});
