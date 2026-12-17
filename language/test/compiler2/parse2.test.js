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
  describe("CommaExpression", () => {
    test("single expression (no comma)", () => {
      assertAstShape("42", 42);
    });

    test("two expressions", () => {
      assertAstShape("1, 2", [",", 1, 2]);
    });

    test("three expressions (left-associative)", () => {
      assertAstShape("1, 2, 3", [",", 1, 2, 3]);
    });

    test("comma with complex expressions", () => {
      assertAstShape("1 + 2, 3 * 4, 5 - 6", [
        ",",
        ["+", 1, 2],
        ["*", 3, 4],
        ["-", 5, 6],
      ]);
    });

    test("comma lower precedence than conditional", () => {
      assertAstShape("true ? 1 : 2, 3", [",", ["?:", true, 1, 2], 3]);
    });

    test("comma with parentheses", () => {
      assertAstShape("(1, 2), 3", [",", [",", 1, 2], 3]);
    });
  });

  describe("AdditiveExpression", () => {
    test("addition", () => {
      assertAst("2 + 3", {
        type: "BinaryExpression",
        operator: "+",
        left: { type: "Literal", value: 2, raw: "2" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("subtraction", () => {
      assertAst("10 - 3", {
        type: "BinaryExpression",
        operator: "-",
        left: { type: "Literal", value: 10, raw: "10" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("chained subtraction (left associative)", () => {
      assertAstShape("10 - 2 - 3", ["-", ["-", 10, 2], 3]);
    });

    test("subtraction vs unary minus", () => {
      assertAstShape("5 - - 2", ["-", 5, ["-", 2]]);
    });
  });

  describe("EqualityExpression", () => {
    test("strict equality", () => {
      assertAstShape("2 === 2", ["===", 2, 2]);
    });

    test("strict inequality", () => {
      assertAstShape("2 !== 3", ["!==", 2, 3]);
    });

    test("loose equality", () => {
      assertAstShape("2 == 2", ["==", 2, 2]);
    });

    test("loose inequality", () => {
      assertAstShape("2 != 3", ["!=", 2, 3]);
    });

    test("chained equality (left associative)", () => {
      assertAstShape("1 === 1 === 1", ["===", ["===", 1, 1], 1]);
    });

    test("equality lower precedence than addition", () => {
      assertAstShape("2 + 3 === 5", ["===", ["+", 2, 3], 5]);
    });

    test("equality and addition mixed", () => {
      assertAstShape("1 + 2 === 2 + 1", ["===", ["+", 1, 2], ["+", 2, 1]]);
    });
  });

  describe("LogicalANDExpression", () => {
    test("logical AND", () => {
      assertAstShape("true && false", ["&&", true, ["lambda", false]]);
    });

    test("logical AND chained (left associative)", () => {
      assertAstShape("true && false && true", [
        "&&",
        ["&&", true, ["lambda", false]],
        ["lambda", true],
      ]);
    });

    test("logical AND with equality", () => {
      assertAstShape("2 === 2 && 3 === 3", [
        "&&",
        ["===", 2, 2],
        ["lambda", ["===", 3, 3]],
      ]);
    });

    test("logical AND higher precedence than logical OR", () => {
      assertAstShape("true || false && false", [
        "||",
        true,
        ["lambda", ["&&", false, ["lambda", false]]],
      ]);
    });
  });

  describe("LogicalORExpression", () => {
    test("logical OR", () => {
      assertAstShape("true || false", ["||", true, ["lambda", false]]);
    });

    test("logical OR chained (left associative)", () => {
      assertAstShape("true || false || true", [
        "||",
        ["||", true, ["lambda", false]],
        ["lambda", true],
      ]);
    });

    test("logical OR lower precedence than logical AND", () => {
      assertAstShape("false && true || false && true", [
        "||",
        ["&&", false, ["lambda", true]],
        ["lambda", ["&&", false, ["lambda", true]]],
      ]);
    });
  });

  describe("NullishCoalescingExpression", () => {
    test("nullish coalescing with null", () => {
      assertAstShape("null ?? 42", ["??", null, ["lambda", 42]]);
    });

    test("nullish coalescing with undefined", () => {
      assertAstShape("undefined ?? 42", ["??", undefined, ["lambda", 42]]);
    });

    test("nullish coalescing chained (left associative)", () => {
      assertAstShape("null ?? undefined ?? 42", [
        "??",
        ["??", null, ["lambda", undefined]],
        ["lambda", 42],
      ]);
    });

    test("nullish coalescing higher precedence than logical AND", () => {
      assertAstShape("null ?? 1 && null ?? 2", [
        "&&",
        ["??", null, ["lambda", 1]],
        ["lambda", ["??", null, ["lambda", 2]]],
      ]);
    });
  });

  describe("ConditionalExpression", () => {
    test("conditional with literals", () => {
      assertAstShape("true ? 1 : 2", ["?:", true, 1, 2]);
    });

    test("conditional with equality", () => {
      assertAstShape("2 === 2 ? 1 : 0", ["?:", ["===", 2, 2], 1, 0]);
    });

    test("conditional nested in consequent (right-associative)", () => {
      assertAstShape("true ? (false ? 1 : 2) : 3", [
        "?:",
        true,
        ["?:", false, 1, 2],
        3,
      ]);
    });

    test("conditional nested in alternate (right-associative)", () => {
      assertAstShape("true ? 1 : (false ? 2 : 3)", [
        "?:",
        true,
        1,
        ["?:", false, 2, 3],
      ]);
    });

    test("conditional lower precedence than logical OR", () => {
      assertAstShape("true || false ? 1 : 2", [
        "?:",
        ["||", true, ["lambda", false]],
        1,
        2,
      ]);
    });

    test("logical OR lower precedence than conditional", () => {
      assertAstShape("true ? 1 : 2 || 3", [
        "?:",
        true,
        1,
        ["||", 2, ["lambda", 3]],
      ]);
    });
  });

  describe("RelationalExpression", () => {
    test("less than", () => {
      assertAstShape("2 < 3", ["<", 2, 3]);
    });

    test("greater than", () => {
      assertAstShape("3 > 2", [">", 3, 2]);
    });

    test("less than or equal", () => {
      assertAstShape("2 <= 3", ["<=", 2, 3]);
    });

    test("greater than or equal", () => {
      assertAstShape("3 >= 2", [">=", 3, 2]);
    });

    test("chained relational (left associative)", () => {
      assertAstShape("1 < 2 < 3", ["<", ["<", 1, 2], 3]);
    });

    test("relational lower precedence than addition", () => {
      assertAstShape("1 + 2 < 4", ["<", ["+", 1, 2], 4]);
    });

    test("relational higher precedence than equality", () => {
      assertAstShape("2 < 3 === 1", ["===", ["<", 2, 3], 1]);
    });
  });

  describe("BitwiseExpression", () => {
    test("bitwise AND", () => {
      assertAstShape("5 & 3", ["&", 5, 3]);
    });

    test("bitwise OR", () => {
      assertAstShape("5 | 3", ["|", 5, 3]);
    });

    test("bitwise XOR", () => {
      assertAstShape("5 ^ 3", ["^", 5, 3]);
    });

    test("left shift", () => {
      assertAstShape("5 << 1", ["<<", 5, 1]);
    });

    test("right shift (signed)", () => {
      assertAstShape("5 >> 1", [">>", 5, 1]);
    });

    test("right shift (unsigned)", () => {
      assertAstShape("5 >>> 1", [">>>", 5, 1]);
    });

    test("bitwise AND lower precedence than equality", () => {
      assertAstShape("5 & 3 === 1", ["&", 5, ["===", 3, 1]]);
    });

    test("bitwise XOR lower precedence than AND", () => {
      assertAstShape("5 & 3 ^ 2", ["^", ["&", 5, 3], 2]);
    });

    test("bitwise OR lower precedence than XOR", () => {
      assertAstShape("5 | 3 ^ 2", ["|", 5, ["^", 3, 2]]);
    });

    test("shift higher precedence than relational", () => {
      assertAstShape("5 << 1 < 10", ["<", ["<<", 5, 1], 10]);
    });

    test("shift lower precedence than addition", () => {
      assertAstShape("1 + 2 << 1", ["<<", ["+", 1, 2], 1]);
    });

    test("chained bitwise AND (left associative)", () => {
      assertAstShape("1 & 2 & 3", ["&", ["&", 1, 2], 3]);
    });
  });

  describe("BooleanLiteral", () => {
    test("true", () => {
      assertAst("true", { type: "Literal", value: true, raw: "true" });
    });

    test("false", () => {
      assertAst("false", { type: "Literal", value: false, raw: "false" });
    });
  });

  describe("NullLiteral", () => {
    test("null", () => {
      assertAst("null", { type: "Literal", value: null, raw: "null" });
    });
  });

  describe("UndefinedLiteral", () => {
    test("undefined", () => {
      assertAst("undefined", {
        type: "Literal",
        value: undefined,
        raw: "undefined",
      });
    });
  });

  describe("StringLiteral", () => {
    test("single-quoted empty string", () => {
      assertAst("''", { type: "Literal", value: "", raw: "''" });
    });

    test("double-quoted empty string", () => {
      assertAst('""', { type: "Literal", value: "", raw: '""' });
    });

    test("single-quoted string", () => {
      assertAst("'hello'", { type: "Literal", value: "hello", raw: "'hello'" });
    });

    test("double-quoted string", () => {
      assertAst('"hello"', { type: "Literal", value: "hello", raw: '"hello"' });
    });

    test("string with space", () => {
      assertAst("'hello world'", {
        type: "Literal",
        value: "hello world",
        raw: "'hello world'",
      });
    });

    test("escape sequence: newline", () => {
      assertAst("'hello\\nworld'", {
        type: "Literal",
        value: "hello\nworld",
        raw: "'hello\\nworld'",
      });
    });

    test("escape sequence: tab", () => {
      assertAst("'hello\\tworld'", {
        type: "Literal",
        value: "hello\tworld",
        raw: "'hello\\tworld'",
      });
    });

    test("escape sequence: backslash", () => {
      assertAst("'hello\\\\world'", {
        type: "Literal",
        value: "hello\\world",
        raw: "'hello\\\\world'",
      });
    });

    test("escape sequence: null", () => {
      assertAst("'hello\\0world'", {
        type: "Literal",
        value: "hello\0world",
        raw: "'hello\\0world'",
      });
    });

    test("escape sequence: carriage return", () => {
      assertAst("'hello\\rworld'", {
        type: "Literal",
        value: "hello\rworld",
        raw: "'hello\\rworld'",
      });
    });

    test("escape sequence: backspace", () => {
      assertAst("'hello\\bworld'", {
        type: "Literal",
        value: "hello\bworld",
        raw: "'hello\\bworld'",
      });
    });

    test("escape sequence: form feed", () => {
      assertAst("'hello\\fworld'", {
        type: "Literal",
        value: "hello\fworld",
        raw: "'hello\\fworld'",
      });
    });

    test("escape sequence: vertical tab", () => {
      assertAst("'hello\\vworld'", {
        type: "Literal",
        value: "hello\vworld",
        raw: "'hello\\vworld'",
      });
    });

    test("escape single quote in single-quoted string", () => {
      assertAst("'it\\'s'", {
        type: "Literal",
        value: "it's",
        raw: "'it\\'s'",
      });
    });

    test("escape double quote in double-quoted string", () => {
      assertAst('"say \\"hello\\""', {
        type: "Literal",
        value: 'say "hello"',
        raw: '"say \\"hello\\""',
      });
    });

    test("quote character when not escaped", () => {
      assertAst('"it\'s"', { type: "Literal", value: "it's", raw: '"it\'s"' });
    });

    test("multiple escape sequences", () => {
      assertAst("'line1\\nline2\\ttab'", {
        type: "Literal",
        value: "line1\nline2\ttab",
        raw: "'line1\\nline2\\ttab'",
      });
    });

    test("string with numbers", () => {
      assertAst("'123'", { type: "Literal", value: "123", raw: "'123'" });
    });

    test("string with special characters", () => {
      assertAst("'!@#$%^&*()'", {
        type: "Literal",
        value: "!@#$%^&*()",
        raw: "'!@#$%^&*()'",
      });
    });

    test("hex escape sequence", () => {
      assertAst("'\\x41'", { type: "Literal", value: "A", raw: "'\\x41'" });
    });

    test("hex escape sequence lowercase", () => {
      assertAst("'\\x61'", { type: "Literal", value: "a", raw: "'\\x61'" });
    });

    test("unicode escape sequence", () => {
      assertAst("'\\u0041'", { type: "Literal", value: "A", raw: "'\\u0041'" });
    });

    test("unicode escape sequence with emoji", () => {
      assertAst("'\\u263A'", { type: "Literal", value: "☺", raw: "'\\u263A'" });
    });

    test("unicode code point escape (ES6)", () => {
      assertAst("'\\u{1F600}'", {
        type: "Literal",
        value: "😀",
        raw: "'\\u{1F600}'",
      });
    });

    test("mixed escape sequences", () => {
      assertAst("'A\\x42C\\u0044'", {
        type: "Literal",
        value: "ABCD",
        raw: "'A\\x42C\\u0044'",
      });
    });
  });

  // These tests don't use assertAst() because RegExp objects can't be
  // deep-equal compared.
  describe("RegExpLiteral", () => {
    test("simple pattern", () => {
      const result = parseExpression("0 || /hello/");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "hello");
      assert.strictEqual(result.right.body.value.flags, "");
    });

    test("pattern with global flag", () => {
      const result = parseExpression("0 || /test/g");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "test");
      assert.strictEqual(result.right.body.value.flags, "g");
    });

    test("pattern with case-insensitive flag", () => {
      const result = parseExpression("0 || /test/i");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "test");
      assert.strictEqual(result.right.body.value.flags, "i");
    });

    test("pattern with multiline flag", () => {
      const result = parseExpression("0 || /test/m");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "test");
      assert.strictEqual(result.right.body.value.flags, "m");
    });

    test("pattern with multiple flags", () => {
      const result = parseExpression("0 || /test/gim");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "test");
      assert.strictEqual(result.right.body.value.flags, "gim");
    });

    test("pattern with dotall flag", () => {
      const result = parseExpression("0 || /test/s");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "test");
      assert.strictEqual(result.right.body.value.flags, "s");
    });

    test("pattern with unicode flag", () => {
      const result = parseExpression("0 || /test/u");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "test");
      assert.strictEqual(result.right.body.value.flags, "u");
    });

    test("pattern with sticky flag", () => {
      const result = parseExpression("0 || /test/y");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "test");
      assert.strictEqual(result.right.body.value.flags, "y");
    });

    test("pattern with all flags", () => {
      const result = parseExpression("0 || /test/gimsuy");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "test");
      assert.strictEqual(result.right.body.value.flags, "gimsuy");
    });

    test("pattern with character class", () => {
      const result = parseExpression("0 || /[a-z]+/");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "[a-z]+");
    });

    test("pattern with escaped slash", () => {
      const result = parseExpression("0 || /\\/path\\//");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "\\/path\\/");
    });

    test("pattern with escaped characters", () => {
      const result = parseExpression("0 || /\\d+\\.\\d+/");
      assert.strictEqual(result.type, "LogicalExpression");
      assert(result.right.body.value instanceof RegExp);
      assert.strictEqual(result.right.body.value.source, "\\d+\\.\\d+");
    });

    test("pattern with complex expression", () => {
      const result = parseExpression("2 + /test/");
      assert.strictEqual(result.type, "BinaryExpression");
      assert.strictEqual(result.operator, "+");
      assert.strictEqual(result.left.value, 2);
      assert(result.right.value instanceof RegExp);
      assert.strictEqual(result.right.value.source, "test");
    });

    test("pattern in grouping", () => {
      const result = parseExpression("(/test/)");
      assert.strictEqual(result.type, "Literal");
      assert(result.value instanceof RegExp);
      assert.strictEqual(result.value.source, "test");
    });
  });

  describe("TemplateLiteral", () => {
    test("empty template", () => {
      const ast = parseExpression("``");
      assert.strictEqual(ast.type, "TemplateLiteral");
      assert.strictEqual(ast.quasis.length, 1);
      assert.strictEqual(ast.quasis[0].value.raw, "");
      assert.deepStrictEqual(ast.expressions, []);
    });

    test("simple template without expressions", () => {
      const ast = parseExpression("`hello`");
      assert.strictEqual(ast.type, "TemplateLiteral");
      assert.strictEqual(ast.quasis.length, 1);
      assert.strictEqual(ast.quasis[0].value.raw, "hello");
      assert.deepStrictEqual(ast.expressions, []);
    });

    test("template with single expression", () => {
      const ast = parseExpression("`hello ${name}`");
      assert.strictEqual(ast.type, "TemplateLiteral");
      assert.strictEqual(ast.quasis.length, 2);
      assert.strictEqual(ast.quasis[0].value.raw, "hello ");
      assert.strictEqual(ast.quasis[1].value.raw, "");
      assert.strictEqual(ast.expressions.length, 1);
      assert.strictEqual(ast.expressions[0].type, "Identifier");
      assert.strictEqual(ast.expressions[0].name, "name");
    });

    test("template with expression before and after", () => {
      const ast = parseExpression("`foo ${x} bar`");
      assert.strictEqual(ast.type, "TemplateLiteral");
      assert.strictEqual(ast.quasis.length, 2);
      assert.strictEqual(ast.quasis[0].value.raw, "foo ");
      assert.strictEqual(ast.quasis[0].tail, false);
      assert.strictEqual(ast.quasis[1].value.raw, " bar");
      assert.strictEqual(ast.quasis[1].tail, true);
      assert.strictEqual(ast.expressions.length, 1);
      assert.strictEqual(ast.expressions[0].name, "x");
    });

    test("template with multiple expressions", () => {
      const ast = parseExpression("`a ${x} b ${y} c`");
      assert.strictEqual(ast.type, "TemplateLiteral");
      assert.strictEqual(ast.quasis.length, 3);
      assert.strictEqual(ast.quasis[0].value.raw, "a ");
      assert.strictEqual(ast.quasis[1].value.raw, " b ");
      assert.strictEqual(ast.quasis[2].value.raw, " c");
      assert.strictEqual(ast.expressions.length, 2);
      assert.strictEqual(ast.expressions[0].name, "x");
      assert.strictEqual(ast.expressions[1].name, "y");
    });

    test("template with expression at start", () => {
      const ast = parseExpression("`${x} world`");
      assert.strictEqual(ast.type, "TemplateLiteral");
      assert.strictEqual(ast.quasis.length, 2);
      assert.strictEqual(ast.quasis[0].value.raw, "");
      assert.strictEqual(ast.quasis[1].value.raw, " world");
      assert.strictEqual(ast.expressions.length, 1);
      assert.strictEqual(ast.expressions[0].name, "x");
    });

    test("template with complex expression", () => {
      const ast = parseExpression("`result: ${a + b}`");
      assert.strictEqual(ast.type, "TemplateLiteral");
      assert.strictEqual(ast.expressions.length, 1);
      assert.strictEqual(ast.expressions[0].type, "BinaryExpression");
      assert.strictEqual(ast.expressions[0].operator, "+");
    });
  });

  describe("TaggedTemplateLiteral", () => {
    test("simple tagged template", () => {
      const ast = parseExpression("tag`hello`");
      assert.strictEqual(ast.type, "TaggedTemplateExpression");
      assert.strictEqual(ast.tag.type, "Identifier");
      assert.strictEqual(ast.tag.name, "tag");
      assert.strictEqual(ast.quasi.type, "TemplateLiteral");
      assert.strictEqual(ast.quasi.quasis.length, 1);
      assert.strictEqual(ast.quasi.quasis[0].value.raw, "hello");
    });

    test("tagged template with expression", () => {
      const ast = parseExpression("tag`hello ${x}`");
      assert.strictEqual(ast.type, "TaggedTemplateExpression");
      assert.strictEqual(ast.tag.type, "Identifier");
      assert.strictEqual(ast.tag.name, "tag");
      assert.strictEqual(ast.quasi.type, "TemplateLiteral");
      assert.strictEqual(ast.quasi.quasis.length, 2);
      assert.strictEqual(ast.quasi.expressions.length, 1);
      assert.strictEqual(ast.quasi.expressions[0].name, "x");
    });

    test("tagged template with member expression tag", () => {
      const ast = parseExpression("obj.tag`template`");
      assert.strictEqual(ast.type, "TaggedTemplateExpression");
      assert.strictEqual(ast.tag.type, "MemberExpression");
      assert.strictEqual(ast.tag.object.name, "obj");
      assert.strictEqual(ast.tag.property.name, "tag");
      assert.strictEqual(ast.quasi.type, "TemplateLiteral");
    });

    test("tagged template with multiple expressions", () => {
      const ast = parseExpression("tag`a ${1} b ${2} c`");
      assert.strictEqual(ast.type, "TaggedTemplateExpression");
      assert.strictEqual(ast.quasi.quasis.length, 3);
      assert.strictEqual(ast.quasi.expressions.length, 2);
      assert.strictEqual(ast.quasi.expressions[0].value, 1);
      assert.strictEqual(ast.quasi.expressions[1].value, 2);
    });

    test("tagged template with call expression tag", () => {
      const ast = parseExpression("getTag()`template`");
      assert.strictEqual(ast.type, "TaggedTemplateExpression");
      assert.strictEqual(ast.tag.type, "CallExpression");
      assert.strictEqual(ast.tag.callee.name, "getTag");
      assert.strictEqual(ast.quasi.type, "TemplateLiteral");
    });
  });

  describe("NumericLiteral", () => {
    test("single digit", () => {
      assertAst("5", { type: "Literal", value: 5, raw: "5" });
    });

    test("multiple digits", () => {
      assertAstShape("42", 42);
    });

    test("zero", () => {
      assertAstShape("0", 0);
    });

    test("large numbers", () => {
      assertAstShape("999999999", 999999999);
    });

    test("decimal with digits on both sides", () => {
      assertAst("3.14", {
        type: "Literal",
        value: 3.14,
        raw: "3.14",
      });
    });

    test("decimal with leading digits only", () => {
      assertAstShape("10.5", 10.5);
    });

    test("decimal with trailing digits only", () => {
      assertAstShape(".5", 0.5);
    });

    test("exponential notation", () => {
      assertAstShape("1.5e2", 150);
    });

    test("exponential notation with positive exponent", () => {
      assertAstShape("1e2", 100);
    });

    test("exponential notation with negative exponent", () => {
      assertAstShape("1e-2", 0.01);
    });

    test("exponential notation with positive sign", () => {
      assertAstShape("1e+2", 100);
    });

    test("hexadecimal lowercase", () => {
      assertAstShape("0xff", 255);
    });

    test("hexadecimal uppercase", () => {
      assertAstShape("0XFF", 255);
    });

    test("hexadecimal mixed case", () => {
      assertAstShape("0xAbCd", 43981);
    });

    test("hexadecimal single digit", () => {
      assertAstShape("0xa", 10);
    });

    test("octal lowercase", () => {
      assertAstShape("0o755", 493);
    });

    test("octal uppercase", () => {
      assertAstShape("0O755", 493);
    });

    test("octal single digit", () => {
      assertAstShape("0o7", 7);
    });

    test("binary lowercase", () => {
      assertAstShape("0b1010", 10);
    });

    test("binary uppercase", () => {
      assertAstShape("0B1010", 10);
    });

    test("binary single digit", () => {
      assertAstShape("0b1", 1);
    });

    test("BigInt decimal", () => {
      const ast = parseExpression("123n");
      assert.deepEqual(ast.value, BigInt(123));
      assert.equal(ast.raw, "123n");
    });

    test("BigInt hexadecimal", () => {
      const ast = parseExpression("0xffn");
      assert.deepEqual(ast.value, BigInt(255));
      assert.equal(ast.raw, "0xffn");
    });

    test("BigInt octal", () => {
      const ast = parseExpression("0o777n");
      assert.deepEqual(ast.value, BigInt(511));
      assert.equal(ast.raw, "0o777n");
    });

    test("BigInt binary", () => {
      const ast = parseExpression("0b1111n");
      assert.deepEqual(ast.value, BigInt(15));
      assert.equal(ast.raw, "0b1111n");
    });

    test("numeric separator in decimal", () => {
      assertAstShape("1_000_000", 1000000);
    });

    test("numeric separator in hexadecimal", () => {
      assertAstShape("0xff_ff", 65535);
    });

    test("numeric separator in octal", () => {
      assertAstShape("0o7_7_7", 511);
    });

    test("numeric separator in binary", () => {
      assertAstShape("0b1111_0000", 240);
    });

    test("rejects BigInt suffix on decimal with fraction", () => {
      assert.throws(() => {
        parseExpression("1.5n");
      });
    });

    test("rejects BigInt suffix on decimal with trailing fraction", () => {
      assert.throws(() => {
        parseExpression(".5n");
      });
    });

    test("rejects BigInt suffix on exponential notation", () => {
      assert.throws(() => {
        parseExpression("1e2n");
      });
    });

    test("rejects BigInt suffix on decimal with exponent", () => {
      assert.throws(() => {
        parseExpression("1.5e2n");
      });
    });
  });

  describe("ArrayLiteral", () => {
    test("empty array", () => {
      const ast = parseExpression("[]");
      assert.strictEqual(ast.type, "ArrayExpression");
      assert.deepStrictEqual(ast.elements, []);
    });

    test("array with single element", () => {
      const ast = parseExpression("[1]");
      assert.strictEqual(ast.type, "ArrayExpression");
      assert.strictEqual(ast.elements.length, 1);
      assert.strictEqual(ast.elements[0].value, 1);
    });

    test("array with multiple elements", () => {
      const ast = parseExpression("[1, 2, 3]");
      assert.strictEqual(ast.type, "ArrayExpression");
      assert.strictEqual(ast.elements.length, 3);
      assert.strictEqual(ast.elements[0].value, 1);
      assert.strictEqual(ast.elements[1].value, 2);
      assert.strictEqual(ast.elements[2].value, 3);
    });
  });

  describe("ArraySpread", () => {
    test("single spread element", () => {
      const ast = parseExpression("[...[1, 2]]");
      assert.strictEqual(ast.type, "ArrayExpression");
      assert.strictEqual(ast.elements.length, 1);
      assert.strictEqual(ast.elements[0].type, "SpreadElement");
      assert.strictEqual(ast.elements[0].argument.type, "ArrayExpression");
    });

    test("spread with preceding element", () => {
      const ast = parseExpression("[1, ...[2, 3]]");
      assert.strictEqual(ast.type, "ArrayExpression");
      assert.strictEqual(ast.elements.length, 2);
      assert.strictEqual(ast.elements[0].type, "Literal");
      assert.strictEqual(ast.elements[0].value, 1);
      assert.strictEqual(ast.elements[1].type, "SpreadElement");
    });

    test("spread with following element", () => {
      const ast = parseExpression("[...[1, 2], 3]");
      assert.strictEqual(ast.type, "ArrayExpression");
      assert.strictEqual(ast.elements.length, 2);
      assert.strictEqual(ast.elements[0].type, "SpreadElement");
      assert.strictEqual(ast.elements[1].type, "Literal");
      assert.strictEqual(ast.elements[1].value, 3);
    });

    test("multiple spreads", () => {
      const ast = parseExpression("[...[1], ...[2], 3]");
      assert.strictEqual(ast.type, "ArrayExpression");
      assert.strictEqual(ast.elements.length, 3);
      assert.strictEqual(ast.elements[0].type, "SpreadElement");
      assert.strictEqual(ast.elements[1].type, "SpreadElement");
      assert.strictEqual(ast.elements[2].type, "Literal");
    });

    test("spread with identifier argument", () => {
      const ast = parseExpression("[...arr]");
      assert.strictEqual(ast.type, "ArrayExpression");
      assert.strictEqual(ast.elements[0].type, "SpreadElement");
      assert.strictEqual(ast.elements[0].argument.type, "Identifier");
      assert.strictEqual(ast.elements[0].argument.name, "arr");
    });

    test("spread with function call", () => {
      const ast = parseExpression("[...foo()]");
      assert.strictEqual(ast.type, "ArrayExpression");
      assert.strictEqual(ast.elements[0].type, "SpreadElement");
      assert.strictEqual(ast.elements[0].argument.type, "CallExpression");
    });
  });

  describe("ObjectLiteral", () => {
    test("empty object", () => {
      const ast = parseExpression("{}");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.deepStrictEqual(ast.properties, []);
    });

    test("object with single property", () => {
      const ast = parseExpression("{ a: 1 }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 1);
      assert.strictEqual(ast.properties[0].type, "Property");
      assert.strictEqual(ast.properties[0].key, "a");
      assert.strictEqual(ast.properties[0].value.value, 1);
      assert.strictEqual(ast.properties[0].kind, "init");
    });

    test("object with multiple properties", () => {
      const ast = parseExpression("{ a: 1, b: 2 }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 2);
      assert.strictEqual(ast.properties[0].key, "a");
      assert.strictEqual(ast.properties[0].value.value, 1);
      assert.strictEqual(ast.properties[1].key, "b");
      assert.strictEqual(ast.properties[1].value.value, 2);
    });

    test("object with string keys", () => {
      const ast = parseExpression('{ "foo": 1, "bar": 2 }');
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 2);
      assert.strictEqual(ast.properties[0].key.value, "foo");
      assert.strictEqual(ast.properties[1].key.value, "bar");
    });

    test("object with numeric keys", () => {
      const ast = parseExpression("{ 1: 'one', 2: 'two' }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 2);
      assert.strictEqual(ast.properties[0].key.value, 1);
      assert.strictEqual(ast.properties[1].key.value, 2);
    });

    test("object with trailing comma", () => {
      const ast = parseExpression("{ a: 1, b: 2, }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 2);
    });

    test("object with expression values", () => {
      const ast = parseExpression("{ a: 1 + 2 }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties[0].value.type, "BinaryExpression");
      assert.strictEqual(ast.properties[0].value.operator, "+");
    });

    test("nested objects", () => {
      const ast = parseExpression("{ a: { x: 1 } }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties[0].value.type, "ObjectExpression");
      assert.strictEqual(ast.properties[0].value.properties.length, 1);
    });

    test("computed property with expression", () => {
      const ast = parseExpression("{ [1 + 1]: 'two' }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties[0].key.type, "ComputedPropertyName");
      assert.strictEqual(
        ast.properties[0].key.expression.type,
        "BinaryExpression",
      );
      assert.strictEqual(ast.properties[0].key.expression.operator, "+");
    });

    test("computed property with string concatenation", () => {
      const ast = parseExpression('{ ["a" + "b"]: 42 }');
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties[0].key.type, "ComputedPropertyName");
      assert.strictEqual(
        ast.properties[0].key.expression.type,
        "BinaryExpression",
      );
      assert.strictEqual(ast.properties[0].key.expression.operator, "+");
    });

    test("mixed literal and computed properties", () => {
      const ast = parseExpression("{ a: 1, [1 + 1]: 2, b: 3 }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 3);
      assert.strictEqual(ast.properties[0].key, "a");
      assert.strictEqual(ast.properties[1].key.type, "ComputedPropertyName");
      assert.strictEqual(ast.properties[2].key, "b");
    });

    test("shorthand properties", () => {
      const ast = parseExpression("{ a, b }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 2);
      assert.strictEqual(ast.properties[0].key, "a");
      assert.strictEqual(ast.properties[1].key, "b");
    });
  });

  describe("ObjectSpread", () => {
    test("single spread element", () => {
      const ast = parseExpression("{ ...obj }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 1);
      assert.strictEqual(ast.properties[0].type, "SpreadElement");
      assert.strictEqual(ast.properties[0].argument.type, "Identifier");
      assert.strictEqual(ast.properties[0].argument.name, "obj");
    });

    test("spread with preceding property", () => {
      const ast = parseExpression("{ a: 1, ...obj }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 2);
      assert.strictEqual(ast.properties[0].type, "Property");
      assert.strictEqual(ast.properties[0].key, "a");
      assert.strictEqual(ast.properties[1].type, "SpreadElement");
      assert.strictEqual(ast.properties[1].argument.name, "obj");
    });

    test("spread with following property", () => {
      const ast = parseExpression("{ ...obj, b: 2 }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 2);
      assert.strictEqual(ast.properties[0].type, "SpreadElement");
      assert.strictEqual(ast.properties[1].type, "Property");
      assert.strictEqual(ast.properties[1].key, "b");
    });

    test("multiple spreads", () => {
      const ast = parseExpression("{ ...obj1, ...obj2 }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 2);
      assert.strictEqual(ast.properties[0].type, "SpreadElement");
      assert.strictEqual(ast.properties[0].argument.name, "obj1");
      assert.strictEqual(ast.properties[1].type, "SpreadElement");
      assert.strictEqual(ast.properties[1].argument.name, "obj2");
    });

    test("spread with identifier argument", () => {
      const ast = parseExpression("{ ...x }");
      assert.strictEqual(ast.properties[0].argument.type, "Identifier");
      assert.strictEqual(ast.properties[0].argument.name, "x");
    });

    test("spread with function call", () => {
      const ast = parseExpression("{ ...foo() }");
      assert.strictEqual(ast.properties[0].argument.type, "CallExpression");
      assert.strictEqual(ast.properties[0].argument.callee.name, "foo");
    });
  });

  describe("MultiplicativeExpression", () => {
    test("multiplication", () => {
      assertAst("2 * 3", {
        type: "BinaryExpression",
        operator: "*",
        left: { type: "Literal", value: 2, raw: "2" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("respects operator precedence (multiplication before addition)", () => {
      assertAstShape("2 + 3 * 4", ["+", 2, ["*", 3, 4]]);
    });

    test("nested multiplication (left associative)", () => {
      assertAstShape("2 * 3 * 4", ["*", ["*", 2, 3], 4]);
    });

    test("division", () => {
      assertAst("6 / 2", {
        type: "BinaryExpression",
        operator: "/",
        left: { type: "Literal", value: 6, raw: "6" },
        right: { type: "Literal", value: 2, raw: "2" },
      });
    });

    test("chained division (left associative)", () => {
      assertAstShape("24 / 2 / 3", ["/", ["/", 24, 2], 3]);
    });

    test("modulo", () => {
      assertAstShape("10 % 3", ["%", 10, 3]);
    });

    test("modulo same precedence as division", () => {
      assertAstShape("10 % 3 / 2", ["/", ["%", 10, 3], 2]);
    });

    test("modulo chained (left associative)", () => {
      assertAstShape("10 % 3 % 2", ["%", ["%", 10, 3], 2]);
    });
  });

  describe("ExponentiationExpression", () => {
    test("exponentiation", () => {
      assertAst("2 ** 3", {
        type: "BinaryExpression",
        operator: "**",
        left: { type: "Literal", value: 2, raw: "2" },
        right: { type: "Literal", value: 3, raw: "3" },
      });
    });

    test("right associative", () => {
      assertAstShape("2 ** 3 ** 2", ["**", 2, ["**", 3, 2]]);
    });

    test("higher precedence than multiplication", () => {
      assertAstShape("2 * 3 ** 2", ["*", 2, ["**", 3, 2]]);
    });

    test("higher precedence than division", () => {
      assertAstShape("12 / 2 ** 2", ["/", 12, ["**", 2, 2]]);
    });

    test("higher precedence than addition", () => {
      assertAstShape("2 + 3 ** 2", ["+", 2, ["**", 3, 2]]);
    });
  });

  describe("parenthesized expressions", () => {
    test("simple parenthesized literal", () => {
      assertAst("( 42 )", {
        type: "Literal",
        value: 42,
        raw: "42",
      });
    });

    test("parenthesized addition", () => {
      assertAstShape("( 2 + 3 )", ["+", 2, 3]);
    });

    test("parentheses affect precedence (addition before multiplication)", () => {
      assertAstShape("( 2 + 3 ) * 4", ["*", ["+", 2, 3], 4]);
    });

    test("nested parentheses", () => {
      assertAst("( ( 42 ) )", {
        type: "Literal",
        value: 42,
        raw: "42",
      });
    });

    test("complex expression with multiple parenthesized groups", () => {
      assertAstShape("( 1 + 2 ) * ( 3 + 4 )", ["*", ["+", 1, 2], ["+", 3, 4]]);
    });
  });

  describe("IdentifierReference", () => {
    test("simple identifier", () => {
      assertAst("a", { type: "Identifier", name: "a" });
    });

    test("identifier with underscore", () => {
      assertAst("_name", { type: "Identifier", name: "_name" });
    });

    test("identifier with dollar sign", () => {
      assertAst("$var", { type: "Identifier", name: "$var" });
    });

    test("identifier with numbers", () => {
      assertAst("var123", { type: "Identifier", name: "var123" });
    });

    test("identifier with mixed characters", () => {
      assertAst("_$var123", { type: "Identifier", name: "_$var123" });
    });

    test("identifier in arithmetic expression", () => {
      assertAstShape("a + 1", ["+", { type: "Identifier", name: "a" }, 1]);
    });

    test("multiple identifiers in expression", () => {
      const result = parseExpression("a + b");
      assert.strictEqual(result.type, "BinaryExpression");
      assert.strictEqual(result.operator, "+");
      assert.strictEqual(result.left.type, "Identifier");
      assert.strictEqual(result.left.name, "a");
      assert.strictEqual(result.right.type, "Identifier");
      assert.strictEqual(result.right.name, "b");
    });

    test("identifier cannot start with digit", () => {
      assert.throws(() => {
        parseExpression("1var");
      });
    });

    test("reserved word false is not an identifier", () => {
      const result = parseExpression("false");
      assert.strictEqual(result.type, "Literal");
      assert.strictEqual(result.value, false);
    });

    test("reserved word true is not an identifier", () => {
      const result = parseExpression("true");
      assert.strictEqual(result.type, "Literal");
      assert.strictEqual(result.value, true);
    });

    test("reserved word null is not an identifier", () => {
      const result = parseExpression("null");
      assert.strictEqual(result.type, "Literal");
      assert.strictEqual(result.value, null);
    });

    test("reserved word undefined is not an identifier", () => {
      const result = parseExpression("undefined");
      assert.strictEqual(result.type, "Literal");
      assert.strictEqual(result.value, undefined);
    });

    test("message identifier", () => {
      assertAst("message", { type: "Identifier", name: "message" });
    });
  });

  test("spaces required around binary operators", () => {
    assert.throws(() => {
      parseExpression("2+ 3");
    });
    assert.throws(() => {
      parseExpression("2 +3");
    });
    assert.throws(() => {
      parseExpression("2+3");
    });
  });

  describe("UnaryExpression", () => {
    test("unary minus on literal with space", () => {
      assertAst("- 42", {
        type: "UnaryExpression",
        operator: "-",
        argument: { type: "Literal", value: 42, raw: "42" },
      });
    });

    test("unary minus on literal without space", () => {
      assertAstShape("-42", ["-", 42]);
    });

    test("unary minus on expression", () => {
      assertAstShape("- 2 + 3", ["+", ["-", 2], 3]);
    });

    test("double negation", () => {
      assertAstShape("- - 5", ["-", ["-", 5]]);
    });

    test("double negation without spaces", () => {
      assertAstShape("--5", ["-", ["-", 5]]);
    });

    test("unary minus with multiplication", () => {
      assertAstShape("- 2 * 3", ["*", ["-", 2], 3]);
    });

    test("unary minus with parenthesized expression", () => {
      assertAstShape("- (2 + 3)", ["-", ["+", 2, 3]]);
    });

    test("unary plus on literal with space", () => {
      assertAst("+ 42", {
        type: "UnaryExpression",
        operator: "+",
        argument: { type: "Literal", value: 42, raw: "42" },
      });
    });

    test("unary plus on literal without space", () => {
      assertAstShape("+42", ["+", 42]);
    });

    test("unary plus with expression", () => {
      assertAstShape("+ 2 + 3", ["+", ["+", 2], 3]);
    });

    test("mixed unary operators", () => {
      assertAstShape("- + 5", ["-", ["+", 5]]);
    });

    test("mixed unary operators without spaces", () => {
      assertAstShape("-+5", ["-", ["+", 5]]);
    });

    test("logical NOT on literal", () => {
      assertAstShape("! 1", ["!", 1]);
    });

    test("logical NOT without space", () => {
      assertAstShape("!1", ["!", 1]);
    });

    test("bitwise NOT on literal", () => {
      assertAstShape("~ 42", ["~", 42]);
    });

    test("bitwise NOT without space", () => {
      assertAstShape("~42", ["~", 42]);
    });

    test("typeof on literal", () => {
      assertAstShape("typeof 42", ["typeof", 42]);
    });

    test("typeof without space", () => {
      assertAstShape("typeof(42)", ["typeof", 42]);
    });

    test("void on literal", () => {
      assertAstShape("void 0", ["void", 0]);
    });

    test("void without space", () => {
      assertAstShape("void(0)", ["void", 0]);
    });

    test("stacked logical NOT (right associative)", () => {
      assertAstShape("! ! 1", ["!", ["!", 1]]);
    });

    test("logical NOT with binary expression", () => {
      assertAstShape("! (1 + 2)", ["!", ["+", 1, 2]]);
    });

    test("typeof with arithmetic", () => {
      assertAstShape("typeof 2 + 3", ["+", ["typeof", 2], 3]);
    });

    test("await on literal (await is dropped from AST)", () => {
      // await is a no-op in Origami; the AST should be just the argument
      assertAstShape("await 42", 42);
    });

    test("await in async arrow function", () => {
      const ast = parseExpression("async () => await x");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.body.type, "Identifier");
      assert.strictEqual(ast.body.name, "x");
    });
  });

  describe("NewExpression", () => {
    test("new with identifier and empty arguments", () => {
      assertAst("new a()", {
        type: "NewExpression",
        callee: { type: "Identifier", name: "a" },
        arguments: [],
      });
    });

    test("new with arguments", () => {
      assertAstShape("new a(42)", [
        "new",
        { type: "Identifier", name: "a" },
        42,
      ]);
    });

    test("new with multiple arguments", () => {
      assertAstShape("new a(1, 2, 3)", [
        "new",
        { type: "Identifier", name: "a" },
        1,
        2,
        3,
      ]);
    });

    test("new with member expression callee", () => {
      assertAstShape("new a.Constructor()", [
        "new",
        [
          ".",
          { type: "Identifier", name: "a" },
          { type: "Identifier", name: "Constructor" },
        ],
      ]);
    });

    test("new with computed member expression", () => {
      assertAstShape("new a[b]()", [
        "new",
        [
          "[",
          { type: "Identifier", name: "a" },
          { type: "Identifier", name: "b" },
        ],
      ]);
    });
  });

  describe("whitespace handling", () => {
    test("grammar accepts different whitespace types", () => {
      assertAstShape("2 \t\n + \r 3", ["+", 2, 3]);
    });

    test("no whitespace inside parentheses", () => {
      assertAstShape("(42)", 42);
    });

    test("various whitespace inside parentheses", () => {
      assertAstShape("(\t\n42\r )", 42);
    });
  });

  describe("MemberExpression and optional chaining", () => {
    test("dot notation property access", () => {
      assertAstShape("a.b", [
        ".",
        { type: "Identifier", name: "a" },
        { type: "Identifier", name: "b" },
      ]);
    });

    test("chained property access", () => {
      assertAstShape("a.b.c", [
        ".",
        [
          ".",
          { type: "Identifier", name: "a" },
          { type: "Identifier", name: "b" },
        ],
        { type: "Identifier", name: "c" },
      ]);
    });

    test("bracket notation property access", () => {
      assertAstShape("a[b]", [
        "[",
        { type: "Identifier", name: "a" },
        { type: "Identifier", name: "b" },
      ]);
    });

    test("optional property access", () => {
      const ast = parseExpression("a?.b");
      assert.strictEqual(ast.type, "ChainExpression");
      const expr = ast.expression;
      assert.strictEqual(expr.type, "MemberExpression");
      assert.strictEqual(expr.optional, true);
      assert.strictEqual(expr.property.name, "b");
    });

    test("optional property followed by regular property", () => {
      const ast = parseExpression("a?.b.c");
      assert.strictEqual(ast.type, "ChainExpression");
      const expr = ast.expression;
      assert.strictEqual(expr.type, "MemberExpression");
      assert.strictEqual(expr.optional, undefined);
      assert.strictEqual(expr.property.name, "c");
      assert.strictEqual(expr.object.optional, true);
      assert.strictEqual(expr.object.property.name, "b");
    });

    test("chained optional property access", () => {
      const ast = parseExpression("a?.b?.c");
      assert.strictEqual(ast.type, "ChainExpression");
      const expr = ast.expression;
      assert.strictEqual(expr.type, "MemberExpression");
      assert.strictEqual(expr.optional, true);
      assert.strictEqual(expr.property.name, "c");
      assert.strictEqual(expr.object.optional, true);
      assert.strictEqual(expr.object.property.name, "b");
    });

    test("optional computed property access", () => {
      const ast = parseExpression("a?.[b]");
      assert.strictEqual(ast.type, "ChainExpression");
      const expr = ast.expression;
      assert.strictEqual(expr.type, "MemberExpression");
      assert.strictEqual(expr.optional, true);
      assert.strictEqual(expr.computed, true);
    });

    test("optional function call", () => {
      const ast = parseExpression("func?.()");
      assert.strictEqual(ast.type, "ChainExpression");
      const expr = ast.expression;
      assert.strictEqual(expr.type, "CallExpression");
      assert.strictEqual(expr.optional, true);
      assert.deepStrictEqual(expr.arguments, []);
    });

    test("optional function call with arguments", () => {
      const ast = parseExpression("func?.(1, 2)");
      assert.strictEqual(ast.type, "ChainExpression");
      const expr = ast.expression;
      assert.strictEqual(expr.type, "CallExpression");
      assert.strictEqual(expr.optional, true);
      assert.strictEqual(expr.arguments.length, 2);
    });

    test("optional call on member expression", () => {
      const ast = parseExpression("obj.method?.()");
      assert.strictEqual(ast.type, "ChainExpression");
      const expr = ast.expression;
      assert.strictEqual(expr.type, "CallExpression");
      assert.strictEqual(expr.optional, true);
      assert.strictEqual(expr.callee.type, "MemberExpression");
      assert.strictEqual(expr.callee.property.name, "method");
    });
  });

  describe("ArrowFunctionExpression", () => {
    test("() => 42", () => {
      assertAstShape("() => 42", ["lambda", 42]);
    });

    test("() => 1 + 2", () => {
      assertAstShape("() => 1 + 2", ["lambda", ["+", 1, 2]]);
    });

    test("(a) => a", () => {
      const ast = parseExpression("(a) => a");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].name, "a");
      assert.strictEqual(ast.body.type, "Identifier");
      assert.strictEqual(ast.body.name, "a");
    });

    test("(a) => a + 1", () => {
      const ast = parseExpression("(a) => a + 1");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].name, "a");
      assert.strictEqual(ast.body.type, "BinaryExpression");
      assert.strictEqual(ast.body.operator, "+");
    });

    test("(a, b) => a + b", () => {
      const ast = parseExpression("(a, b) => a + b");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 2);
      assert.strictEqual(ast.params[0].name, "a");
      assert.strictEqual(ast.params[1].name, "b");
      assert.strictEqual(ast.body.type, "BinaryExpression");
      assert.strictEqual(ast.body.operator, "+");
    });

    test("(a, b, c) => a + b + c", () => {
      const ast = parseExpression("(a, b, c) => a + b + c");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 3);
      assert.strictEqual(ast.params[0].name, "a");
      assert.strictEqual(ast.params[1].name, "b");
      assert.strictEqual(ast.params[2].name, "c");
    });

    test("x => x (single param without parens)", () => {
      const ast = parseExpression("x => x");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].name, "x");
      assert.strictEqual(ast.body.type, "Identifier");
      assert.strictEqual(ast.body.name, "x");
    });

    test("x => x + 1 (single param without parens with expression)", () => {
      const ast = parseExpression("x => x + 1");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].name, "x");
      assert.strictEqual(ast.body.type, "BinaryExpression");
      assert.strictEqual(ast.body.operator, "+");
    });

    test("([a, b]) => a + b (array destructuring)", () => {
      const ast = parseExpression("([a, b]) => a + b");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 2);
      assert.strictEqual(ast.params[0].elements[0].type, "Identifier");
      assert.strictEqual(ast.params[0].elements[0].name, "a");
      assert.strictEqual(ast.params[0].elements[1].type, "Identifier");
      assert.strictEqual(ast.params[0].elements[1].name, "b");
      assert.strictEqual(ast.body.type, "BinaryExpression");
      assert.strictEqual(ast.body.operator, "+");
    });

    test("([a, , c]) => a + c (array destructuring with hole)", () => {
      const ast = parseExpression("([a, , c]) => a + c");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 3);
      assert.strictEqual(ast.params[0].elements[0].name, "a");
      assert.strictEqual(ast.params[0].elements[1], null);
      assert.strictEqual(ast.params[0].elements[2].name, "c");
    });

    test("([a]) => a (single element array destructuring)", () => {
      const ast = parseExpression("([a]) => a");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 1);
      assert.strictEqual(ast.params[0].elements[0].name, "a");
    });

    test("([]) => 42 (empty array destructuring)", () => {
      const ast = parseExpression("([]) => 42");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 0);
    });

    test("(a, [b, c]) => a + b + c (mixed simple and destructuring params)", () => {
      const ast = parseExpression("(a, [b, c]) => a + b + c");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 2);
      assert.strictEqual(ast.params[0].type, "Identifier");
      assert.strictEqual(ast.params[0].name, "a");
      assert.strictEqual(ast.params[1].type, "ArrayPattern");
      assert.strictEqual(ast.params[1].elements.length, 2);
      assert.strictEqual(ast.params[1].elements[0].name, "b");
      assert.strictEqual(ast.params[1].elements[1].name, "c");
    });

    test("([a, b], [c, d]) => a + b + c + d (multiple destructuring params)", () => {
      const ast = parseExpression("([a, b], [c, d]) => a + b + c + d");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 2);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 2);
      assert.strictEqual(ast.params[1].type, "ArrayPattern");
      assert.strictEqual(ast.params[1].elements.length, 2);
    });

    test("([[a, b]]) => a + b (nested array destructuring)", () => {
      const ast = parseExpression("([[a, b]]) => a + b");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 1);
      assert.strictEqual(ast.params[0].elements[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements[0].elements.length, 2);
      assert.strictEqual(ast.params[0].elements[0].elements[0].name, "a");
      assert.strictEqual(ast.params[0].elements[0].elements[1].name, "b");
    });

    test("(a = 1) => a (simple param with default)", () => {
      const ast = parseExpression("(a = 1) => a");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "AssignmentPattern");
      assert.strictEqual(ast.params[0].left.type, "Identifier");
      assert.strictEqual(ast.params[0].left.name, "a");
      assert.strictEqual(ast.params[0].right.type, "Literal");
      assert.strictEqual(ast.params[0].right.value, 1);
    });

    test("(a = 1, b = 2) => a + b (multiple params with defaults)", () => {
      const ast = parseExpression("(a = 1, b = 2) => a + b");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 2);
      assert.strictEqual(ast.params[0].type, "AssignmentPattern");
      assert.strictEqual(ast.params[0].left.name, "a");
      assert.strictEqual(ast.params[0].right.value, 1);
      assert.strictEqual(ast.params[1].type, "AssignmentPattern");
      assert.strictEqual(ast.params[1].left.name, "b");
      assert.strictEqual(ast.params[1].right.value, 2);
    });

    test("([a = 1, b = 2]) => a + b (array destructuring with defaults)", () => {
      const ast = parseExpression("([a = 1, b = 2]) => a + b");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 2);
      assert.strictEqual(ast.params[0].elements[0].type, "AssignmentPattern");
      assert.strictEqual(ast.params[0].elements[0].left.name, "a");
      assert.strictEqual(ast.params[0].elements[0].right.value, 1);
      assert.strictEqual(ast.params[0].elements[1].type, "AssignmentPattern");
      assert.strictEqual(ast.params[0].elements[1].left.name, "b");
      assert.strictEqual(ast.params[0].elements[1].right.value, 2);
    });

    test("([a = 1, , c = 3]) => a + c (destructuring with holes and defaults)", () => {
      const ast = parseExpression("([a = 1, , c = 3]) => a + c");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 3);
      assert.strictEqual(ast.params[0].elements[0].type, "AssignmentPattern");
      assert.strictEqual(ast.params[0].elements[0].left.name, "a");
      assert.strictEqual(ast.params[0].elements[1], null);
      assert.strictEqual(ast.params[0].elements[2].type, "AssignmentPattern");
      assert.strictEqual(ast.params[0].elements[2].left.name, "c");
    });

    test("(a, [b = 2]) => a + b (mixed simple and destructuring with defaults)", () => {
      const ast = parseExpression("(a, [b = 2]) => a + b");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 2);
      assert.strictEqual(ast.params[0].type, "Identifier");
      assert.strictEqual(ast.params[0].name, "a");
      assert.strictEqual(ast.params[1].type, "ArrayPattern");
      assert.strictEqual(ast.params[1].elements.length, 1);
      assert.strictEqual(ast.params[1].elements[0].type, "AssignmentPattern");
      assert.strictEqual(ast.params[1].elements[0].left.name, "b");
      assert.strictEqual(ast.params[1].elements[0].right.value, 2);
    });

    test("(a = 1 + 2) => a (default with expression)", () => {
      const ast = parseExpression("(a = 1 + 2) => a");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "AssignmentPattern");
      assert.strictEqual(ast.params[0].right.type, "BinaryExpression");
      assert.strictEqual(ast.params[0].right.operator, "+");
    });

    test("(...tail) => tail (rest parameter)", () => {
      const ast = parseExpression("(...tail) => tail");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "RestElement");
      assert.strictEqual(ast.params[0].argument.type, "Identifier");
      assert.strictEqual(ast.params[0].argument.name, "tail");
    });

    test("(head, ...tail) => head + tail (mixed simple and rest parameter)", () => {
      const ast = parseExpression("(head, ...tail) => head + tail");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 2);
      assert.strictEqual(ast.params[0].type, "Identifier");
      assert.strictEqual(ast.params[0].name, "head");
      assert.strictEqual(ast.params[1].type, "RestElement");
      assert.strictEqual(ast.params[1].argument.type, "Identifier");
      assert.strictEqual(ast.params[1].argument.name, "tail");
    });

    test("([a, b, ...rest]) => a + b (array destructuring with rest)", () => {
      const ast = parseExpression("([a, b, ...rest]) => a + b");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 3);
      assert.strictEqual(ast.params[0].elements[0].type, "Identifier");
      assert.strictEqual(ast.params[0].elements[0].name, "a");
      assert.strictEqual(ast.params[0].elements[1].type, "Identifier");
      assert.strictEqual(ast.params[0].elements[1].name, "b");
      assert.strictEqual(ast.params[0].elements[2].type, "RestElement");
      assert.strictEqual(ast.params[0].elements[2].argument.type, "Identifier");
      assert.strictEqual(ast.params[0].elements[2].argument.name, "rest");
    });

    test("([a, , ...rest]) => a + rest (array destructuring with hole and rest)", () => {
      const ast = parseExpression("([a, , ...rest]) => a + rest");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 3);
      assert.strictEqual(ast.params[0].elements[0].type, "Identifier");
      assert.strictEqual(ast.params[0].elements[0].name, "a");
      assert.strictEqual(ast.params[0].elements[1], null);
      assert.strictEqual(ast.params[0].elements[2].type, "RestElement");
      assert.strictEqual(ast.params[0].elements[2].argument.name, "rest");
    });

    test("({x, y}) => x + y (object destructuring)", () => {
      const ast = parseExpression("({x, y}) => x + y");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ObjectPattern");
      assert.strictEqual(ast.params[0].properties.length, 2);
      assert.strictEqual(ast.params[0].properties[0].type, "Property");
      assert.strictEqual(ast.params[0].properties[0].key.name, "x");
      assert.strictEqual(ast.params[0].properties[0].value.name, "x");
      assert.strictEqual(ast.params[0].properties[0].shorthand, true);
      assert.strictEqual(ast.params[0].properties[1].type, "Property");
      assert.strictEqual(ast.params[0].properties[1].key.name, "y");
      assert.strictEqual(ast.params[0].properties[1].value.name, "y");
      assert.strictEqual(ast.params[0].properties[1].shorthand, true);
    });

    test("({x: a, y: b}) => a + b (object destructuring with renaming)", () => {
      const ast = parseExpression("({x: a, y: b}) => a + b");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ObjectPattern");
      assert.strictEqual(ast.params[0].properties.length, 2);
      assert.strictEqual(ast.params[0].properties[0].key.name, "x");
      assert.strictEqual(ast.params[0].properties[0].value.name, "a");
      assert.strictEqual(ast.params[0].properties[0].shorthand, false);
      assert.strictEqual(ast.params[0].properties[1].key.name, "y");
      assert.strictEqual(ast.params[0].properties[1].value.name, "b");
      assert.strictEqual(ast.params[0].properties[1].shorthand, false);
    });

    test("({x = 1, y = 2}) => x + y (object destructuring with defaults)", () => {
      const ast = parseExpression("({x = 1, y = 2}) => x + y");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ObjectPattern");
      assert.strictEqual(ast.params[0].properties.length, 2);
      assert.strictEqual(ast.params[0].properties[0].type, "Property");
      assert.strictEqual(ast.params[0].properties[0].key.name, "x");
      assert.strictEqual(ast.params[0].properties[0].value.type, "AssignmentPattern");
      assert.strictEqual(ast.params[0].properties[0].value.left.name, "x");
      assert.strictEqual(ast.params[0].properties[0].value.right.value, 1);
      assert.strictEqual(ast.params[0].properties[1].type, "Property");
      assert.strictEqual(ast.params[0].properties[1].key.name, "y");
      assert.strictEqual(ast.params[0].properties[1].value.type, "AssignmentPattern");
      assert.strictEqual(ast.params[0].properties[1].value.left.name, "y");
      assert.strictEqual(ast.params[0].properties[1].value.right.value, 2);
    });

    test("({x, y, ...rest}) => x + y (object destructuring with rest)", () => {
      const ast = parseExpression("({x, y, ...rest}) => x + y");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ObjectPattern");
      assert.strictEqual(ast.params[0].properties.length, 3);
      assert.strictEqual(ast.params[0].properties[0].key.name, "x");
      assert.strictEqual(ast.params[0].properties[0].shorthand, true);
      assert.strictEqual(ast.params[0].properties[1].key.name, "y");
      assert.strictEqual(ast.params[0].properties[1].shorthand, true);
      assert.strictEqual(ast.params[0].properties[2].type, "RestElement");
      assert.strictEqual(ast.params[0].properties[2].argument.name, "rest");
    });

    test("(a, {x, y}) => a + x + y (mixed simple and object destructuring)", () => {
      const ast = parseExpression("(a, {x, y}) => a + x + y");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 2);
      assert.strictEqual(ast.params[0].type, "Identifier");
      assert.strictEqual(ast.params[0].name, "a");
      assert.strictEqual(ast.params[1].type, "ObjectPattern");
      assert.strictEqual(ast.params[1].properties.length, 2);
      assert.strictEqual(ast.params[1].properties[0].key.name, "x");
      assert.strictEqual(ast.params[1].properties[1].key.name, "y");
    });

    test("({x: [a, b]}) => a + b (nested array in object destructuring)", () => {
      const ast = parseExpression("({x: [a, b]}) => a + b");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ObjectPattern");
      assert.strictEqual(ast.params[0].properties.length, 1);
      assert.strictEqual(ast.params[0].properties[0].type, "Property");
      assert.strictEqual(ast.params[0].properties[0].key.name, "x");
      assert.strictEqual(ast.params[0].properties[0].value.type, "ArrayPattern");
      assert.strictEqual(ast.params[0].properties[0].value.elements.length, 2);
      assert.strictEqual(ast.params[0].properties[0].value.elements[0].name, "a");
      assert.strictEqual(ast.params[0].properties[0].value.elements[1].name, "b");
    });

    test("([{x, y}]) => x + y (nested object in array destructuring)", () => {
      const ast = parseExpression("([{x, y}]) => x + y");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 1);
      assert.strictEqual(ast.params[0].elements[0].type, "ObjectPattern");
      assert.strictEqual(ast.params[0].elements[0].properties.length, 2);
      assert.strictEqual(ast.params[0].elements[0].properties[0].key.name, "x");
      assert.strictEqual(ast.params[0].elements[0].properties[1].key.name, "y");
    });

    test("({x: {y, z}}) => y + z (deeply nested object destructuring)", () => {
      const ast = parseExpression("({x: {y, z}}) => y + z");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ObjectPattern");
      assert.strictEqual(ast.params[0].properties.length, 1);
      assert.strictEqual(ast.params[0].properties[0].key.name, "x");
      assert.strictEqual(ast.params[0].properties[0].value.type, "ObjectPattern");
      assert.strictEqual(ast.params[0].properties[0].value.properties.length, 2);
      assert.strictEqual(ast.params[0].properties[0].value.properties[0].key.name, "y");
      assert.strictEqual(ast.params[0].properties[0].value.properties[1].key.name, "z");
    });

    test("async (a) => a (async with parenthesized params)", () => {
      const ast = parseExpression("async (a) => a");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].name, "a");
    });

    test("async x => x (async with single param)", () => {
      const ast = parseExpression("async x => x");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].name, "x");
    });

    test("async () => 42 (async with no params)", () => {
      const ast = parseExpression("async () => 42");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 0);
    });

    test("async ([a, b]) => a + b (async with destructuring)", () => {
      const ast = parseExpression("async ([a, b]) => a + b");
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "ArrayPattern");
      assert.strictEqual(ast.params[0].elements.length, 2);
      assert.strictEqual(ast.params[0].elements[0].name, "a");
      assert.strictEqual(ast.params[0].elements[1].name, "b");
    });
  });

  describe("comments", () => {
    test("single-line comment", () => {
      assertAstShape("2 // comment\n+ 3", ["+", 2, 3]);
    });

    test("multi-line comment", () => {
      assertAstShape("2 /* comment */ + 3", ["+", 2, 3]);
    });

    test("multi-line comment with asterisks in content", () => {
      assertAstShape("2 /* outer * inner */ + 3", ["+", 2, 3]);
    });

    test("comment in parenthesized expression", () => {
      assertAstShape("(/* comment */ 42)", 42);
    });

    test("multiple comments", () => {
      assertAstShape("2 // first\n /* second */ + 3", ["+", 2, 3]);
    });
  });
});

function parseExpression(source) {
  return parse(source, { startRule: "Expression" });
}

function assertAst(source, expected) {
  const ast = parseExpression(source);
  assert.deepEqual(ast, expected);
}

function assertAstShape(source, expected) {
  const ast = parseExpression(source);
  const shape = astShape(ast);
  assert.deepEqual(shape, expected);
}

// Returns a simplified shape of the AST for comparison in tests.
function astShape(ast) {
  switch (ast.type) {
    case "ArrowFunctionExpression":
      return ["lambda", astShape(ast.body)];
    case "BinaryExpression":
      return [ast.operator, astShape(ast.left), astShape(ast.right)];
    case "CallExpression":
      return ["call", astShape(ast.callee), ...ast.arguments.map(astShape)];
    case "ConditionalExpression":
      return [
        "?:",
        astShape(ast.test),
        astShape(ast.consequent),
        astShape(ast.alternate),
      ];
    case "Identifier":
      return { type: "Identifier", name: ast.name };
    case "Literal":
      return ast.value;
    case "LogicalExpression":
      return [ast.operator, astShape(ast.left), astShape(ast.right)];
    case "MemberExpression":
      const operator = ast.computed ? "[" : ".";
      return [operator, astShape(ast.object), astShape(ast.property)];
    case "NewExpression":
      return ["new", astShape(ast.callee), ...ast.arguments.map(astShape)];
    case "SequenceExpression":
      return [",", ...ast.expressions.map(astShape)];
    case "UnaryExpression":
      return [ast.operator, astShape(ast.argument)];
    default:
      throw new Error(`Unknown AST node type: ${ast.type}`);
  }
}
