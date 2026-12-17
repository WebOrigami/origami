import assert from "node:assert";
import { describe, test } from "node:test";
import { expression } from "../../src/compiler2/compile2.js";
import jsGlobals from "../../src/project/jsGlobals.js";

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
  assertJsEquivalence("literals", {
    false: "false",
    integer: "42",
    null: "null",
    true: "true",
    undefined: "undefined",
    zero: "0",
    "binary lowercase": "0b1010",
    "hexadecimal lowercase": "0xff",
    "hexadecimal uppercase": "0XFF",
    "large numbers": "999999999",
    "numeric separator in decimal": "1_000_000",
    "numeric separator in hexadecimal": "0xff_ff",
    "octal lowercase": "0o755",
    "single-quoted string": "'hello'",
    "double-quoted string": '"hello"',
    "empty string": "''",
    "string with escape": "'hello\\nworld'",
  });

  assertJsEquivalence("comma operator", {
    "single expression": "42",
    "two expressions": "1, 2",
    "three expressions": "1, 2, 3",
    "comma with arithmetic": "1 + 2, 3 * 4",
    "comma with conditional": "true ? 1 : 2, 3",
  });

  assertJsEquivalence("math", {
    "addition and subtraction chained": "10 + 5 - 3",
    "addition and subtraction, left associative": "2 - 1 + 3",
    "division chaining, left associative": "24 / 2 / 3",
    exponentiation: "2 ** 3",
    "exponentiation right associative": "2 ** 3 ** 2",
    "exponentiation higher precedence than multiplication": "2 * 3 ** 2",
    modulo: "10 % 3",
    "multiplication and division, left associative": "20 * 3 / 2",
    "multiplication before addition": "1 + 2 * 3 + 4",
    "multiplication before subtraction": "10 - 2 * 3",
    "parentheses override precedence": "(2 + 3) * 4",
    "parentheses with subtraction": "10 - (2 + 3)",
    "parenthesized groups on both sides": "(1 + 2) * (3 + 4)",
    "subtraction chaining, left associative": "10 - 2 - 3",
    "unary before binary": "-2 + 3",
    "unary before multiplication": "-3 * 4",
    "unary in multiplicative position": "2 * -3",
    "unary plus with binary": "+2 + 3",
    "unary plus with multiplication": "+3 * 4",
    "unary stacking (right associative)": "- + 5",
  });

  assertJsEquivalence("equality", {
    "strict equality true": "2 === 2",
    "strict equality false": "2 === 3",
    "strict inequality true": "2 !== 3",
    "strict inequality false": "2 !== 2",
    "loose equality true": "2 == 2",
    "loose equality false": "2 == 3",
    "loose inequality true": "2 != 3",
    "loose inequality false": "2 != 2",
    "equality with addition": "1 + 1 === 2",
    "equality chained": "1 === 1 === 1",
  });

  assertJsEquivalence("logical AND", {
    "both true": "true && true",
    "first false": "false && true",
    "second false": "true && false",
    "both false": "false && false",
    "with values": "1 && 2",
    "chained (left associative)": "true && true && true",
  });

  assertJsEquivalence("logical OR", {
    "both true": "true || true",
    "first false": "false || true",
    "second false": "true || false",
    "both false": "false || false",
    "with values": "1 || 2",
    "chained (left associative)": "false || false || true",
  });

  assertJsEquivalence("nullish coalescing", {
    "null with value": "null ?? 42",
    "undefined with value": "undefined ?? 42",
    "value with null": "42 ?? null",
    "value with undefined": "42 ?? undefined",
    "both values": "1 ?? 2",
    "chained (left associative)": "null ?? undefined ?? 42",
  });

  assertJsEquivalence("conditional (ternary)", {
    "true condition": "true ? 1 : 2",
    "false condition": "false ? 1 : 2",
    "with equality test": "2 === 2 ? 1 : 0",
    "with arithmetic": "1 + 1 > 1 ? 2 * 3 : 4 / 2",
    "nested in consequent": "true ? (false ? 1 : 2) : 3",
    "nested in alternate": "false ? 1 : (true ? 2 : 3)",
  });

  assertJsEquivalence("relational", {
    "less than true": "2 < 3",
    "less than false": "3 < 2",
    "greater than true": "3 > 2",
    "greater than false": "2 > 3",
    "less than or equal true": "2 <= 3",
    "less than or equal false": "3 <= 2",
    "greater than or equal true": "3 >= 2",
    "greater than or equal false": "2 >= 3",
    "relational with arithmetic": "1 + 1 < 3",
    "relational chained": "1 < 2 < 3",
  });

  assertJsEquivalence("bitwise", {
    "bitwise AND": "5 & 3",
    "bitwise OR": "5 | 3",
    "bitwise XOR": "5 ^ 3",
    "left shift": "5 << 1",
    "right shift": "5 >> 1",
    "unsigned right shift": "5 >>> 1",
    "shift with arithmetic": "1 + 1 << 2",
    "bitwise AND chained": "7 & 5 & 3",
  });

  assertJsEquivalence("parenthesized expressions", {
    "simple parenthesized literal": "(42)",
    "parenthesized addition": "(2 + 3)",
    "nested parentheses": "((42))",
  });

  assertJsEquivalence("unary operator spacing", {
    "unary minus without space": "-42",
    "unary plus without space": "+42",
    "mixed unary operators without spaces": "-+5",
    "unary minus with complex expression (no space)": "-2 * 3",
  });

  assertJsEquivalence("logical NOT", {
    "logical NOT on number": "!0",
    "double logical NOT": "!!1",
  });

  assertJsEquivalence("bitwise NOT", {
    "bitwise NOT on number": "~42",
    "double bitwise NOT": "~~42",
  });

  assertJsEquivalence("typeof", {
    "typeof on number": "typeof 42",
    "typeof on arithmetic": "typeof (1 + 2)",
  });

  assertJsEquivalence("void", {
    "void on number": "void 0",
    "void on expression": "void (1 + 2)",
  });

  describe("identifier", () => {
    test("resolves global identifier to its value", async () => {
      return assertCompile({ text: "a", globals: { a: 42 } }, 42);
    });

    test("resolves string global identifier", async () => {
      return assertCompile(
        { text: "greeting", globals: { greeting: "Hello" } },
        "Hello",
      );
    });

    test("identifier in arithmetic expression", async () => {
      return assertCompile({ text: "a + b", globals: { a: 10, b: 5 } }, 15);
    });

    test("identifier with other globals available", async () => {
      return assertCompile(
        { text: "x", globals: { x: 100, y: 200, z: 300 } },
        100,
      );
    });

    test("throws ReferenceError for undefined identifier", async () => {
      assert.throws(() => {
        expression("unknownVar");
      }, ReferenceError);
    });
  });

  assertJsEquivalence("member access (dot notation)", {
    "constant property": "Math.PI",
    "nested property access": "Object.prototype.constructor",
    "property of function": "parseInt.length",
  });

  assertJsEquivalence("function calls", {
    "function with single argument": "parseInt('42')",
    "function with multiple arguments": "parseInt('42', 10)",
    "method call": "String.fromCharCode(65)",
    "function indirection": "(parseInt)('42')",
    "function indirection with multiple arguments": "(parseInt)('42', 10)",
    "method indirection": "(String.fromCharCode)(65)",
  });

  assertJsEquivalence("member access and chaining", {
    "property then method": "Math.PI.toFixed(2)",
  });

  assertJsEquivalence("optional chaining", {
    "optional property access on null": "null?.b",
    "optional property access on undefined": "undefined?.b",
    "optional function call": "(() => 42)?.()",
    "optional call with arguments": "((x) => x * 2)?.(21)",
    "optional call with undefined function": "Math.foo?.()",
  });

  assertJsEquivalence("array literals", {
    "empty array": "[]",
    "array with single element": "[42]",
    "array with multiple elements": "[1, 2, 3]",
    "array with trailing comma": "[1, 2, 3,]",
    "array with mixed types": "[1, 'hello', true, null]",
    "array with expressions": "[1 + 2, 3 * 4]",
    "nested arrays": "[[1, 2], [3, 4]]",
  });

  // Can't do deepEqual for sparse arrays with holes
  describe("array literals with sparse arrays", () => {
    test("sparse array with single hole", async () => {
      return assertCompile("[1, , 3]", [1, undefined, 3]);
    });

    test("sparse array with multiple holes", async () => {
      return assertCompile("[1, , , 4]", [1, undefined, undefined, 4]);
    });

    test("array with leading hole", async () => {
      return assertCompile("[, 2]", [undefined, 2]);
    });
  });

  describe("array literals with identifiers", () => {
    test("array with identifier references", async () => {
      return assertCompile(
        { text: "[a, b, 3]", globals: { a: 10, b: 20 } },
        [10, 20, 3],
      );
    });
  });

  assertJsEquivalence("array spreads", {
    "spread array literal": "[...[1, 2]]",
    "spread with preceding element": "[0, ...[1, 2]]",
    "spread with following element": "[...[1, 2], 3]",
    "multiple spreads": "[...[1], ...[2], 3]",
  });

  describe("array spreads with identifiers", () => {
    test("spread with identifier", async () => {
      return assertCompile(
        { text: "[...arr, 4]", globals: { arr: [1, 2, 3] } },
        [1, 2, 3, 4],
      );
    });
  });

  assertJsEquivalence("arrow functions", {
    "no parameters": "(() => 42)()",
    "no parameters with expression": "(() => 1 + 2)()",
    "single parameter": "((a) => a)(5)",
    "single parameter with arithmetic": "((a) => a + 1)(10)",
    "multiple parameters": "((a, b) => a + b)(3, 4)",
    "three parameters": "((a, b, c) => a + b + c)(1, 2, 3)",
    "parameter with conditional": "((x) => x > 0 ? x : -x)(-5)",
    "parameter with member access": "((str) => str.length)('hello')",
    "parameters with logical AND": "((a, b) => a && b)(true, false)",
    "parameters with logical OR": "((a, b) => a || b)(false, 42)",
    "nested in array": "[(() => 1)(), (() => 2)()]",
    "arithmetic with multiple params": "((a, b, c) => a * 2 + b - c)(5, 3, 1)",
    "shorthand single parameter": "(x => x)(5)",
    "shorthand with arithmetic": "(x => x * 2)(3)",
    "shorthand with conditional": "(n => n > 0 ? n : -n)(-7)",
    "shorthand with member access": "(s => s.length)('test')",
  });

  assertJsEquivalence("function call spreads", {
    "spread array literal": "((arr) => arr.length)(...[1, 2, 3])",
    "spread with preceding argument": "((a, b) => a + b)(1, ...[2])",
    "spread with following argument": "((a, b) => a + b)(...[1], 2)",
    "multiple spreads": "((a, b, c) => a + b + c)(...[1], ...[2], 3)",
  });

  assertJsEquivalence("new expressions", {
    "new Object": "new Object() instanceof Object",
    "new Array": "new Array() instanceof Array",
    "new Date": "new Date() instanceof Date",
    "new Date without parentheses": "new Date instanceof Date",
  });

  assertJsEquivalence("relational operators", {
    instanceof: "123 instanceof Number === false",
    "instanceof with constructor": "new Date() instanceof Date === true",
    "in operator": "'length' in [] === true",
    "in operator false": "'foo' in ['bar'] === false",
  });

  assertJsEquivalence("object literals", {
    "empty object": "({})",
    "single property": "({ a: 42 })",
    "multiple properties": "({ a: 1, b: 2, c: 3 })",
    "mixed value types": '({ x: "hello", y: 42, z: true, w: null })',
    "expression values": "({ a: 1 + 2, b: 3 * 4 })",
    "nested objects": "({ a: { x: 1, y: 2 }, b: { x: 3, y: 4 } })",
    "string keys": '({ "foo": 1, "bar": 2 })',
    "numeric keys": "({ 1: 'one', 2: 'two' })",
    "trailing comma": "({ a: 1, b: 2, })",
  });

  describe("object literals with identifiers", () => {
    test("object with identifier values", async () => {
      return assertCompile(
        { text: "{ a: x, b: y, c: z }", globals: { x: 10, y: 20, z: 30 } },
        { a: 10, b: 20, c: 30 },
      );
    });

    test("object with shorthand properties", async () => {
      return assertCompile(
        { text: "{ a: 1, b, c }", globals: { b: 2, c: 3 } },
        { a: 1, b: 2, c: 3 },
      );
    });
  });

  assertJsEquivalence("computed property names", {
    "computed number key": "({ [1 + 1]: 'two' })",
    "computed string key": "({ ['a' + 'b']: 42 })",
    "multiple computed keys": "({ [1]: 'one', [2]: 'two', [3]: 'three' })",
    "mixed computed and literal": "({ a: 1, [2]: 'two', b: 3 })",
    "computed key with complex expression": "({ [1 + 2 * 3]: 'result' })",
  });

  assertJsEquivalence("template literals", {
    "empty template": "``",
    "simple template": "`hello`",
    "template with single expression": "`hello ${42}`",
    "template with expression and text": "`result: ${1 + 2}`",
    "template with multiple expressions": "`a ${1} b ${2} c`",
    "template with expression at start": "`${5} world`",
    "template with expression at end": "`hello ${10}`",
    "template with identifier": "({ text: `value is ${42}` }.text)",
  });

  // TODO once Origami tagged template literals accept a standard { raw: strings }
  // object.
  // assertJsEquivalence("tagged template literals", {
  //   "simple tagged template with String.raw": "String.raw`hello`",
  //   "String.raw with single expression": "String.raw`hello ${42}`",
  //   "String.raw with multiple expressions": "String.raw`a ${1} b ${2} c`",
  //   "String.raw with backslash": "String.raw`line1\\nline2`",
  // });

  describe("tagged template literals", () => {
    test("tagged template with substitutions using hack tag", async () => {
      // The old Origami compiler passed strings array directly to tag
      // functions. This hack function converts it to the standard { raw:
      // strings } object format and then calls String.raw, allowing us to test
      // tagged template code generation.
      const hack = (strings, ...values) =>
        String.raw({ raw: strings }, ...values);

      await assertCompile(
        { text: "hack`a ${1} b ${2} c`", globals: { hack } },
        "a 1 b 2 c",
      );
    });
  });

  assertJsEquivalence("function parameters: rest parameters", {
    "simple rest parameter": "((...args) => args)(1, 2, 3)",
    "rest parameter with head": "((head, ...tail) => [head, tail])(1, 2, 3)",
    "function length with rest parameter":
      "((...args) => args.length)(1, 2, 3)",
    "function length with head and rest": "((x, ...rest) => x)(1, 2, 3)",
  });

  assertJsEquivalence("function parameters: array destructuring", {
    "simple array destructuring": "(([a, b]) => a + b)([10, 20])",
    "array destructuring with extraction":
      "(([a, b, c]) => a * b + c)([2, 3, 4])",
    "array destructuring with hole": "(([a, , c]) => a + c)([1, 2, 3])",
    "nested array destructuring": "(([[a, b]]) => a + b)([[10, 20]])",
    "array destructuring with rest":
      "(([a, b, ...rest]) => a + b + rest[0])([1, 2, 3, 4])",
  });

  assertJsEquivalence("function parameters: default values", {
    "simple default parameter": "((a = 42) => a)()",
    "default parameter with argument": "((a = 42) => a)(10)",
    "multiple default parameters": "((a = 1, b = 2) => a + b)()",
    "mixed required and default": "((a, b = 20) => a + b)(10)",
    "array destructuring with defaults": "(([a = 1, b = 2]) => a + b)([])",
    "array destructuring with partial defaults":
      "(([a = 1, b = 2]) => a + b)([10])",
  });

  assertJsEquivalence("function parameters: object destructuring", {
    "simple object destructuring": "(({ a, b }) => a + b)({ a: 10, b: 20 })",
    "object destructuring with renaming":
      "(({ a: x, b: y }) => x + y)({ a: 10, b: 20 })",
    "object destructuring with defaults": "(({ a = 1, b = 2 }) => a + b)({})",
    "object destructuring with partial defaults":
      "(({ a = 1, b = 2 }) => a + b)({ a: 10 })",
  });

  assertJsEquivalence("function parameters: nested destructuring", {
    "nested array in object destructuring":
      "(({ x: [a, b] }) => a + b)({ x: [10, 20] })",
    "nested object in array destructuring":
      "(([{ a, b }]) => a + b)([{ a: 10, b: 20 }])",
    "deeply nested object destructuring":
      "(({ x: { a, b } }) => a + b)({ x: { a: 10, b: 20 } })",
  });

  assertJsEquivalence("function parameters: combined features", {
    "array destructuring with default pattern":
      "(([a, b] = [1, 2]) => a + b)()",
    "array destructuring default override":
      "(([a, b] = [1, 2]) => a + b)([10, 20])",
    "object destructuring with default pattern":
      "(({ a = 1, b = 2 } = {}) => a + b)()",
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

    test("rejects empty input", () => {
      assert.throws(() => {
        expression("");
      });
    });
  });

  describe("async arrow functions", () => {
    test("async with parenthesized params compiles", async () => {
      // async keyword is parsed but ignored; just verify it compiles and runs
      const fnFactory = expression("async (a) => a + 1", {
        globals: jsGlobals,
      });
      const fn = await fnFactory();
      const result = await fn(5);
      assert.strictEqual(result, 6);
    });

    test("async with single param compiles", async () => {
      const fnFactory = expression("async x => x * 2", { globals: jsGlobals });
      const fn = await fnFactory();
      const result = await fn(10);
      assert.strictEqual(result, 20);
    });

    test("async with no params compiles", async () => {
      const fnFactory = expression("async () => 42", { globals: jsGlobals });
      const fn = await fnFactory();
      const result = await fn();
      assert.strictEqual(result, 42);
    });

    test("async with destructured params compiles", async () => {
      const fnFactory = expression("async ([a, b]) => a + b", {
        globals: jsGlobals,
      });
      const fn = await fnFactory();
      const result = await fn([1, 2]);
      assert.strictEqual(result, 3);
    });

    test("async with rest params compiles", async () => {
      const fnFactory = expression("async (...args) => args.length", {
        globals: jsGlobals,
      });
      const fn = await fnFactory();
      const result = await fn("x", "y");
      assert.strictEqual(result, 2);
    });
  });

  describe("await expressions", () => {
    test("await on literal is dropped", async () => {
      return assertCompile("await 42", 42);
    });

    test("await in async arrow function", async () => {
      const fnFactory = expression("async () => await 42", {
        globals: jsGlobals,
      });
      const fn = await fnFactory();
      const result = await fn();
      assert.strictEqual(result, 42);
    });

    test("await with function call", async () => {
      return assertCompile(
        { text: "await fn()", globals: { fn: () => 55 } },
        55,
      );
    });
  });

  describe("source as object", () => {
    test("accepts source as object with text property", () => {
      return assertCompile({ text: "5 + 10" }, 15);
    });
  });
});

// Assert evaluated result is both the expected result and the same as what
// JavaScript would produce.
async function assertCompile(source, expected) {
  const sourceObj = typeof source === "string" ? { text: source } : source;
  const globals = sourceObj.globals
    ? { ...jsGlobals, ...sourceObj.globals }
    : jsGlobals;
  const fn = expression(sourceObj.text, { globals });
  const result = await fn();
  assert.deepEqual(result, expected);
}

// Assert that each of the given labeled source strings in `tests` evaluates to the same result
// in Origami as it does in JavaScript.
function assertJsEquivalence(suiteName, tests) {
  describe(suiteName, async () => {
    for (const label in tests) {
      const source = tests[label];
      test(label, async () => assertCompile(source, eval(source)));
    }
  });
}
