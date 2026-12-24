import assert from "node:assert";
import { describe, test } from "node:test";
import gen from "../../src/compiler2/gen.js";
import * as ops from "../../src/runtime/ops.js";

// Sample globals
const globals = {
  a: "A",
  b: "B",
  fn: () => true,
  "https:": () => true,
  Math: {
    PI: Math.PI,
  },
  message: "Hello",
  more: {},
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
    test("42", () => {
      assertGen({ type: "Literal", value: 42 }, 42);
    });

    test("3.14", () => {
      assertGen({ type: "Literal", value: 3.14 }, 3.14);
    });

    test("10.5", () => {
      assertGen({ type: "Literal", value: 10.5 }, 10.5);
    });

    test("0.5", () => {
      assertGen({ type: "Literal", value: 0.5 }, 0.5);
    });

    test("1.5e2", () => {
      assertGen({ type: "Literal", value: 1.5e2 }, 150);
    });

    test("1e-2", () => {
      assertGen({ type: "Literal", value: 1e-2 }, 0.01);
    });

    test("0.123", () => {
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

  describe("TemplateLiteral", () => {
    test("empty template", () => {
      assertGen(
        {
          type: "TemplateLiteral",
          quasis: [
            {
              type: "TemplateElement",
              value: { raw: "", cooked: "" },
              tail: true,
            },
          ],
          expressions: [],
        },
        [ops.templateText, [ops.literal, [""]]],
      );
    });

    test("template without expressions", () => {
      assertGen(
        {
          type: "TemplateLiteral",
          quasis: [
            {
              type: "TemplateElement",
              value: { raw: "hello", cooked: "hello" },
              tail: true,
            },
          ],
          expressions: [],
        },
        [ops.templateText, [ops.literal, ["hello"]]],
      );
    });

    test("template with single expression", () => {
      assertGen(
        {
          type: "TemplateLiteral",
          quasis: [
            {
              type: "TemplateElement",
              value: { raw: "hello ", cooked: "hello " },
              tail: false,
            },
            {
              type: "TemplateElement",
              value: { raw: "", cooked: "" },
              tail: true,
            },
          ],
          expressions: [{ type: "Literal", value: 42 }],
        },
        [ops.templateText, [ops.literal, ["hello ", ""]], 42],
      );
    });

    test("template with multiple expressions", () => {
      assertGen(
        {
          type: "TemplateLiteral",
          quasis: [
            {
              type: "TemplateElement",
              value: { raw: "a ", cooked: "a " },
              tail: false,
            },
            {
              type: "TemplateElement",
              value: { raw: " b ", cooked: " b " },
              tail: false,
            },
            {
              type: "TemplateElement",
              value: { raw: " c", cooked: " c" },
              tail: true,
            },
          ],
          expressions: [
            { type: "Literal", value: 1 },
            { type: "Literal", value: 2 },
          ],
        },
        [ops.templateText, [ops.literal, ["a ", " b ", " c"]], 1, 2],
      );
    });

    test("template with identifier expression", () => {
      assertGen(
        {
          type: "TemplateLiteral",
          quasis: [
            {
              type: "TemplateElement",
              value: { raw: "foo ", cooked: "foo " },
              tail: false,
            },
            {
              type: "TemplateElement",
              value: { raw: " bar", cooked: " bar" },
              tail: true,
            },
          ],
          expressions: [{ type: "Reference", name: "a" }],
        },
        [ops.templateText, [ops.literal, ["foo ", " bar"]], "A"],
      );
    });

    test("template with binary expression", () => {
      assertGen(
        {
          type: "TemplateLiteral",
          quasis: [
            {
              type: "TemplateElement",
              value: { raw: "result: ", cooked: "result: " },
              tail: false,
            },
            {
              type: "TemplateElement",
              value: { raw: "", cooked: "" },
              tail: true,
            },
          ],
          expressions: [
            {
              type: "BinaryExpression",
              operator: "+",
              left: { type: "Literal", value: 1 },
              right: { type: "Literal", value: 2 },
            },
          ],
        },
        [
          ops.templateText,
          [ops.literal, ["result: ", ""]],
          [ops.addition, 1, 2],
        ],
      );
    });
  });

  describe("TaggedTemplateExpression", () => {
    test("simple tagged template", () => {
      assertGen(
        {
          type: "TaggedTemplateExpression",
          tag: { type: "Reference", name: "a" },
          quasi: {
            type: "TemplateLiteral",
            quasis: [
              {
                type: "TemplateElement",
                value: { raw: "hello", cooked: "hello" },
                tail: true,
              },
            ],
            expressions: [],
          },
        },
        ["A", [ops.literal, ["hello"]]],
      );
    });

    test("tagged template with expression", () => {
      assertGen(
        {
          type: "TaggedTemplateExpression",
          tag: { type: "Reference", name: "a" },
          quasi: {
            type: "TemplateLiteral",
            quasis: [
              {
                type: "TemplateElement",
                value: { raw: "hello ", cooked: "hello " },
                tail: false,
              },
              {
                type: "TemplateElement",
                value: { raw: "", cooked: "" },
                tail: true,
              },
            ],
            expressions: [{ type: "Literal", value: 42 }],
          },
        },
        ["A", [ops.literal, ["hello ", ""]], 42],
      );
    });

    test("tagged template with member expression tag", () => {
      assertGen(
        {
          type: "TaggedTemplateExpression",
          tag: {
            type: "MemberExpression",
            object: { type: "Reference", name: "message" },
            property: { type: "Identifier", name: "tag" },
            computed: false,
          },
          quasi: {
            type: "TemplateLiteral",
            quasis: [
              {
                type: "TemplateElement",
                value: { raw: "hi", cooked: "hi" },
                tail: true,
              },
            ],
            expressions: [],
          },
        },
        [
          [ops.property, "Hello", "tag"],
          [ops.literal, ["hi"]],
        ],
      );
    });

    test("tagged template with call expression tag", () => {
      assertGen(
        {
          type: "TaggedTemplateExpression",
          tag: {
            type: "CallExpression",
            callee: { type: "Reference", name: "a" },
            arguments: [],
          },
          quasi: {
            type: "TemplateLiteral",
            quasis: [
              {
                type: "TemplateElement",
                value: { raw: "text", cooked: "text" },
                tail: true,
              },
            ],
            expressions: [],
          },
        },
        [["A"], [ops.literal, ["text"]]],
      );
    });
  });

  describe("Reference", () => {
    test("a", () => {
      assertGen({ type: "Reference", name: "a" }, "A");
    });

    test("more/", () => {
      assertGen({ type: "Reference", name: "more/" }, {});
    });

    // Global reference
    test("Math.PI", () => {
      assertGen({ type: "Reference", name: "Math.PI" }, [
        ops.property,
        globals.Math,
        "PI",
      ]);
    });

    // Parameter reference
    test("file.txt", () => {
      assertGen({ type: "Reference", name: "file.txt" }, [
        ops.scope,
        "test.ori/_refs",
        "file.txt",
      ]);
    });

    // Inherited object key reference
    test("{ a: 1, b: a }", () => {
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "Property",
              key: "a",
              value: { type: "Literal", value: 1 },
              init: true,
            },
            {
              type: "Property",
              key: "b",
              value: { type: "Reference", name: "a" },
              init: true,
            },
          ],
        },
        [ops.object, null, ["a", 1], ["b", [[ops.inherited, 0], "a"]]],
      );
    });

    // Avoid local recursion when referencing a property key that is currently
    // being defined
    test("{ a: a }", () => {
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "Property",
              key: "a",
              value: { type: "Reference", name: "a" },
              init: true,
            },
          ],
        },
        [ops.object, null, ["a", "A"]],
      );
    });
  });

  describe("PathExpression", () => {
    test("a/b/c", () => {
      assertGen(
        {
          type: "PathExpression",
          head: { type: "Reference", name: "a" },
          keys: ["b/", "c"],
        },
        ["A", "b/", "c"],
      );
    });

    // Single slash after expression implies unpack
    test("a()/", () => {
      assertGen(
        {
          type: "PathExpression",
          head: {
            type: "CallExpression",
            callee: { type: "Reference", name: "a" },
            arguments: [],
          },
          keys: [],
        },
        [ops.unpack, ["A"]],
      );
    });

    // Trailing slash at end of path generates ops.path
    test("a/b/", () => {
      assertGen(
        {
          type: "PathExpression",
          head: { type: "Reference", name: "a" },
          keys: ["b/"],
        },
        [ops.path, "A", "b/"],
      );
    });

    // Generated code for the `post/title` gets optimized a bit
    test("post => post/title", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [{ type: "Identifier", name: "post" }],
          body: {
            type: "PathExpression",
            head: { type: "Reference", name: "post" },
            keys: ["title"],
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [["post", [[ops.params, 0], 0]]],
          [[ops.params, 0], [ops.literal, "post"], "title"],
        ],
      );
    });
  });

  describe("ArrayExpression", () => {
    test("[]", () => {
      assertGen({ type: "ArrayExpression", elements: [] }, [ops.array]);
    });

    test("[42]", () => {
      assertGen(
        {
          type: "ArrayExpression",
          elements: [{ type: "Literal", value: 42 }],
        },
        [ops.array, 42],
      );
    });

    test("[1, 2, 3]", () => {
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

    test("[1, , 3]", () => {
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

    test("[1, 2 + 3, 4]", () => {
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

    test("[...[1, 2]]", () => {
      assertGen(
        {
          type: "ArrayExpression",
          elements: [
            {
              type: "SpreadElement",
              argument: {
                type: "ArrayExpression",
                elements: [
                  { type: "Literal", value: 1 },
                  { type: "Literal", value: 2 },
                ],
              },
            },
          ],
        },
        [ops.flat, [ops.array, 1, 2]],
      );
    });

    test("[1, ...[2, 3]]", () => {
      assertGen(
        {
          type: "ArrayExpression",
          elements: [
            { type: "Literal", value: 1 },
            {
              type: "SpreadElement",
              argument: {
                type: "ArrayExpression",
                elements: [
                  { type: "Literal", value: 2 },
                  { type: "Literal", value: 3 },
                ],
              },
            },
          ],
        },
        [ops.flat, [ops.array, 1], [ops.array, 2, 3]],
      );
    });

    test("[...[1], 2, ...[3]]", () => {
      assertGen(
        {
          type: "ArrayExpression",
          elements: [
            {
              type: "SpreadElement",
              argument: {
                type: "ArrayExpression",
                elements: [{ type: "Literal", value: 1 }],
              },
            },
            { type: "Literal", value: 2 },
            {
              type: "SpreadElement",
              argument: {
                type: "ArrayExpression",
                elements: [{ type: "Literal", value: 3 }],
              },
            },
          ],
        },
        [ops.flat, [ops.array, 1], [ops.array, 2], [ops.array, 3]],
      );
    });
  });

  describe("ObjectExpression", () => {
    test("{}", () => {
      assertGen({ type: "ObjectExpression", properties: [] }, [
        ops.object,
        null,
      ]);
    });

    test("{ a: 42 }", () => {
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "Property",
              kind: "init",
              key: "a",
              value: { type: "Literal", value: 42 },
            },
          ],
        },
        [ops.object, null, ["a", 42]],
      );
    });

    test("{ a: 1, b: 2 }", () => {
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "Property",
              kind: "init",
              key: "a",
              value: { type: "Literal", value: 1 },
            },
            {
              type: "Property",
              kind: "init",
              key: "b",
              value: { type: "Literal", value: 2 },
            },
          ],
        },
        [ops.object, null, ["a", 1], ["b", 2]],
      );
    });

    test('{ x: "hello", y: 42, z: true }', () => {
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "Property",
              kind: "init",
              key: "x",
              value: { type: "Literal", value: "hello" },
            },
            {
              type: "Property",
              kind: "init",
              key: "y",
              value: { type: "Literal", value: 42 },
            },
            {
              type: "Property",
              kind: "init",
              key: "z",
              value: { type: "Literal", value: true },
            },
          ],
        },
        [ops.object, null, ["x", "hello"], ["y", 42], ["z", true]],
      );
    });

    test("{ a: 1 + 2 }", () => {
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "Property",
              kind: "init",
              key: "a",
              value: {
                type: "BinaryExpression",
                operator: "+",
                left: { type: "Literal", value: 1 },
                right: { type: "Literal", value: 2 },
              },
            },
          ],
        },
        [ops.object, null, ["a", [ops.addition, 1, 2]]],
      );
    });

    test('{ [1 + 1]: "two" }', () => {
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "Property",
              kind: "init",
              key: {
                type: "ComputedPropertyName",
                expression: {
                  type: "BinaryExpression",
                  operator: "+",
                  left: { type: "Literal", value: 1 },
                  right: { type: "Literal", value: 1 },
                },
              },
              value: { type: "Literal", value: "two" },
            },
          ],
        },
        [ops.object, null, [[ops.addition, 1, 1], "two"]],
      );
    });

    test('{ a: 1, [2 + 2]: "four", b: 3 }', () => {
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "Property",
              kind: "init",
              key: "a",
              value: { type: "Literal", value: 1 },
            },
            {
              type: "Property",
              kind: "init",
              key: {
                type: "ComputedPropertyName",
                expression: {
                  type: "BinaryExpression",
                  operator: "+",
                  left: { type: "Literal", value: 2 },
                  right: { type: "Literal", value: 2 },
                },
              },
              value: { type: "Literal", value: "four" },
            },
            {
              type: "Property",
              kind: "init",
              key: "b",
              value: { type: "Literal", value: 3 },
            },
          ],
        },
        [ops.object, null, ["a", 1], [[ops.addition, 2, 2], "four"], ["b", 3]],
      );
    });

    test("{ ...a }", () => {
      // A single spread expression turns into an unpack
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "SpreadElement",
              argument: { type: "Reference", name: "a" },
            },
          ],
        },
        [ops.unpack, "A"],
      );
    });

    test("{ a: 1, ...{ b: 2 } }", () => {
      // Spreads with an object literal inlines the literal's properties
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "Property",
              kind: "init",
              key: "a",
              value: { type: "Literal", value: 1 },
            },
            {
              type: "SpreadElement",
              argument: {
                type: "ObjectExpression",
                properties: [
                  {
                    type: "Property",
                    kind: "init",
                    key: "b",
                    value: { type: "Literal", value: 2 },
                  },
                ],
              },
            },
          ],
        },
        [ops.object, null, ["a", 1], ["b", 2]],
      );
    });

    // Spread with expression
    test("{ a: 1, ...more, c: 2 }", () => {
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "Property",
              kind: "init",
              key: "a",
              value: { type: "Literal", value: 1 },
            },
            {
              type: "SpreadElement",
              argument: { type: "Reference", name: "more" },
            },
            {
              type: "Property",
              kind: "init",
              key: "c",
              value: { type: "Literal", value: 2 },
            },
          ],
        },
        [
          ops.reparent,
          [
            [
              ops.object,
              null,
              ["a", 1],
              ["c", 2],
              [
                "_result",
                [
                  ops.merge,
                  [
                    ops.object,
                    null,
                    ["a", [ops.getter, [[ops.inherited, 1], "a"]]],
                  ],
                  globals.more,
                  [
                    ops.object,
                    null,
                    ["c", [ops.getter, [[ops.inherited, 1], "c"]]],
                  ],
                ],
              ],
            ],
            "_result",
          ],
        ],
      );
    });

    describe("ObjectLiteral getters", () => {
      // Literal value is inlined
      test("{ a = 1 }", () => {
        assertGen(
          {
            type: "ObjectExpression",
            properties: [
              {
                type: "Property",
                kind: "get",
                key: "a",
                value: { type: "Literal", value: 1 },
              },
            ],
          },
          [ops.object, null, ["a", 1]],
        );
      });
    });

    // Complex value becomes getter
    test("{ a = fn(true) }", () => {
      assertGen(
        {
          type: "ObjectExpression",
          properties: [
            {
              type: "Property",
              kind: "get",
              key: "a",
              value: {
                type: "CallExpression",
                callee: { type: "Reference", name: "fn" },
                arguments: [{ type: "Literal", value: true }],
              },
            },
          ],
        },
        [ops.object, null, ["a", [ops.getter, [globals.fn, true]]]],
      );
    });

    describe("non-enumerated properties", () => {
      test("{ (a): 1 }", () => {
        assertGen(
          {
            type: "ObjectExpression",
            properties: [
              {
                type: "Property",
                kind: "init",
                key: "a",
                value: { type: "Literal", value: 1 },
                enumerated: false,
              },
            ],
          },
          [ops.object, null, ["(a)", 1]],
        );
      });
    });
  });

  describe("CallExpression", () => {
    test("a()", () => {
      assertGen(
        {
          type: "CallExpression",
          callee: { type: "Reference", name: "a" },
          arguments: [],
        },
        ["A"],
      );
    });

    test("a(42)", () => {
      assertGen(
        {
          type: "CallExpression",
          callee: { type: "Reference", name: "a" },
          arguments: [{ type: "Literal", value: 42 }],
        },
        ["A", 42],
      );
    });

    test("a(1, 2)", () => {
      assertGen(
        {
          type: "CallExpression",
          callee: { type: "Reference", name: "a" },
          arguments: [
            { type: "Literal", value: 1 },
            { type: "Literal", value: 2 },
          ],
        },
        ["A", 1, 2],
      );
    });

    test("a(...[1, 2])", () => {
      assertGen(
        {
          type: "CallExpression",
          callee: { type: "Reference", name: "a" },
          arguments: [
            {
              type: "SpreadElement",
              argument: {
                type: "ArrayExpression",
                elements: [
                  { type: "Literal", value: 1 },
                  { type: "Literal", value: 2 },
                ],
              },
            },
          ],
        },
        [ops.apply, "A", [ops.flat, [ops.array, 1, 2]]],
      );
    });

    test("a(1, ...[2, 3])", () => {
      assertGen(
        {
          type: "CallExpression",
          callee: { type: "Reference", name: "a" },
          arguments: [
            { type: "Literal", value: 1 },
            {
              type: "SpreadElement",
              argument: {
                type: "ArrayExpression",
                elements: [
                  { type: "Literal", value: 2 },
                  { type: "Literal", value: 3 },
                ],
              },
            },
          ],
        },
        [ops.apply, "A", [ops.flat, [ops.array, 1], [ops.array, 2, 3]]],
      );
    });

    test("a(...[1], ...[2], 3)", () => {
      assertGen(
        {
          type: "CallExpression",
          callee: { type: "Reference", name: "a" },
          arguments: [
            {
              type: "SpreadElement",
              argument: {
                type: "ArrayExpression",
                elements: [{ type: "Literal", value: 1 }],
              },
            },
            {
              type: "SpreadElement",
              argument: {
                type: "ArrayExpression",
                elements: [{ type: "Literal", value: 2 }],
              },
            },
            { type: "Literal", value: 3 },
          ],
        },
        [
          ops.apply,
          "A",
          [ops.flat, [ops.array, 1], [ops.array, 2], [ops.array, 3]],
        ],
      );
    });
  });

  describe("MemberExpression", () => {
    test("a.prop", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: { type: "Reference", name: "a" },
          property: { type: "Identifier", name: "prop" },
        },
        [ops.property, "A", "prop"],
      );
    });

    test(`a["key"]`, () => {
      assertGen(
        {
          type: "MemberExpression",
          object: { type: "Reference", name: "a" },
          property: { type: "Literal", value: "key" },
          computed: true,
        },
        [ops.property, "A", "key"],
      );
    });

    test("a[0]", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: { type: "Reference", name: "a" },
          property: { type: "Literal", value: 0 },
          computed: true,
        },
        [ops.property, "A", 0],
      );
    });

    test("a?.prop", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: { type: "Reference", name: "a" },
          property: { type: "Identifier", name: "prop" },
          optional: true,
        },
        [
          ops.optional,
          "A",
          [
            ops.lambda,
            1,
            [["__optional__", [[ops.params, 0], 0]]],
            [
              ops.property,
              [
                [ops.params, 0],
                [ops.literal, "__optional__"],
              ],
              "prop",
            ],
          ],
        ],
      );
    });

    test("a?.b.c", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: {
            type: "MemberExpression",
            object: { type: "Reference", name: "a" },
            property: { type: "Identifier", name: "b" },
            optional: true,
          },
          property: { type: "Identifier", name: "c" },
        },
        [
          ops.optional,
          "A",
          [
            ops.lambda,
            1,
            [["__optional__", [[ops.params, 0], 0]]],
            [
              ops.property,
              [
                ops.property,
                [
                  [ops.params, 0],
                  [ops.literal, "__optional__"],
                ],
                "b",
              ],
              "c",
            ],
          ],
        ],
      );
    });

    test(`a?.["key"]`, () => {
      assertGen(
        {
          type: "MemberExpression",
          object: { type: "Reference", name: "a" },
          property: { type: "Literal", value: "key" },
          computed: true,
          optional: true,
        },
        [
          ops.optional,
          "A",
          [
            ops.lambda,
            1,
            [["__optional__", [[ops.params, 0], 0]]],
            [
              ops.property,
              [
                [ops.params, 0],
                [ops.literal, "__optional__"],
              ],
              "key",
            ],
          ],
        ],
      );
    });

    test("a?.b?.c", () => {
      assertGen(
        {
          type: "MemberExpression",
          object: {
            type: "MemberExpression",
            object: { type: "Reference", name: "a" },
            property: { type: "Identifier", name: "b" },
            optional: true,
          },
          property: { type: "Identifier", name: "c" },
          optional: true,
        },
        [
          ops.optional,
          "A",
          [
            ops.lambda,
            1,
            [["__optional__", [[ops.params, 0], 0]]],
            [
              ops.optional,
              [
                ops.property,
                [
                  [ops.params, 0],
                  [ops.literal, "__optional__"],
                ],
                "b",
              ],
              [
                ops.lambda,
                1,
                [["__optional__", [[ops.params, 0], 0]]],
                [
                  ops.property,
                  [
                    [ops.params, 0],
                    [ops.literal, "__optional__"],
                  ],
                  "c",
                ],
              ],
            ],
          ],
        ],
      );
    });
  });

  describe("NewExpression", () => {
    test("new a()", () => {
      assertGen(
        {
          type: "NewExpression",
          callee: { type: "Reference", name: "a" },
          arguments: [],
        },
        [ops.construct, "A"],
      );
    });

    test("new a(42)", () => {
      assertGen(
        {
          type: "NewExpression",
          callee: { type: "Reference", name: "a" },
          arguments: [{ type: "Literal", value: 42 }],
        },
        [ops.construct, "A", 42],
      );
    });

    test("new a(1, 2)", () => {
      assertGen(
        {
          type: "NewExpression",
          callee: { type: "Reference", name: "a" },
          arguments: [
            { type: "Literal", value: 1 },
            { type: "Literal", value: 2 },
          ],
        },
        [ops.construct, "A", 1, 2],
      );
    });

    test("new a.Constructor()", () => {
      assertGen(
        {
          type: "NewExpression",
          callee: { type: "Reference", name: "a.Constructor" },
          arguments: [],
        },
        [ops.construct, [ops.property, "A", "Constructor"]],
      );
    });
  });

  describe("ConditionalExpression", () => {
    test("true ? 1 : 2", () => {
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

    test("2 === 2 ? 1 : 0", () => {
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

    test("true ? (false ? 1 : 2) : 3", () => {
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
    test("1, 2", () => {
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

    test("1, 2, 3", () => {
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

    test("1 + 2, 3 * 4, 5", () => {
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
    test("() => 42", () => {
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

    test("() => 1 + 2", () => {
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

    test("(a) => a", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [{ type: "Identifier", name: "a" }],
          body: { type: "Reference", name: "a" },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [["a", [[ops.params, 0], 0]]],
          [
            [ops.params, 0],
            [ops.literal, "a"],
          ],
        ],
      );
    });

    test("(a) => a + 1", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [{ type: "Identifier", name: "a" }],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "a" },
            right: { type: "Literal", value: 1 },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [["a", [[ops.params, 0], 0]]],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "a"],
            ],
            1,
          ],
        ],
      );
    });

    test("(a = 1) => a (simple assignment pattern with default)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "AssignmentPattern",
              left: { type: "Identifier", name: "a" },
              right: { type: "Literal", value: 1 },
            },
          ],
          body: { type: "Reference", name: "a" },
          expression: true,
        },
        [
          ops.lambda,
          0,
          [["a", [ops.defaultValue, [[ops.params, 0], 0], 1]]],
          [
            [ops.params, 0],
            [ops.literal, "a"],
          ],
        ],
      );
    });

    test("([a, b] = [1, 2]) => a + b (array destructuring with default)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "AssignmentPattern",
              left: {
                type: "ArrayPattern",
                elements: [
                  { type: "Identifier", name: "a" },
                  { type: "Identifier", name: "b" },
                ],
              },
              right: {
                type: "ArrayExpression",
                elements: [
                  { type: "Literal", value: 1 },
                  { type: "Literal", value: 2 },
                ],
              },
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "a" },
            right: { type: "Reference", name: "b" },
          },
          expression: true,
        },
        [
          ops.lambda,
          0,
          [
            [
              "__temp0__",
              [ops.defaultValue, [[ops.params, 0], 0], [ops.array, 1, 2]],
            ],
            ["a", [[[ops.inherited, 0], "__temp0__"], 0]],
            ["b", [[[ops.inherited, 0], "__temp0__"], 1]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "a"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "b"],
            ],
          ],
        ],
      );
    });

    test("(a, b) => a + b", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            { type: "Identifier", name: "a" },
            { type: "Identifier", name: "b" },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "a" },
            right: { type: "Reference", name: "b" },
          },
          expression: true,
        },
        [
          ops.lambda,
          2,
          [
            ["a", [[ops.params, 0], 0]],
            ["b", [[ops.params, 0], 1]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "a"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "b"],
            ],
          ],
        ],
      );
    });

    test("([a, b]) => a + b", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "ArrayPattern",
              elements: [
                { type: "Identifier", name: "a" },
                { type: "Identifier", name: "b" },
              ],
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "a" },
            right: { type: "Reference", name: "b" },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [
            ["a", [[[ops.params, 0], 0], 0]],
            ["b", [[[ops.params, 0], 0], 1]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "a"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "b"],
            ],
          ],
        ],
      );
    });

    test("([a, , c]) => a + c (with hole)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "ArrayPattern",
              elements: [
                { type: "Identifier", name: "a" },
                null,
                { type: "Identifier", name: "c" },
              ],
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "a" },
            right: { type: "Reference", name: "c" },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [
            ["a", [[[ops.params, 0], 0], 0]],
            ["c", [[[ops.params, 0], 0], 2]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "a"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "c"],
            ],
          ],
        ],
      );
    });

    test("(a, [b, c]) => a + b + c (mixed)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            { type: "Identifier", name: "a" },
            {
              type: "ArrayPattern",
              elements: [
                { type: "Identifier", name: "b" },
                { type: "Identifier", name: "c" },
              ],
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: {
              type: "BinaryExpression",
              operator: "+",
              left: { type: "Reference", name: "a" },
              right: { type: "Reference", name: "b" },
            },
            right: { type: "Reference", name: "c" },
          },
          expression: true,
        },
        [
          ops.lambda,
          2,
          [
            ["a", [[ops.params, 0], 0]],
            ["b", [[[ops.params, 0], 1], 0]],
            ["c", [[[ops.params, 0], 1], 1]],
          ],
          [
            ops.addition,
            [
              ops.addition,
              [
                [ops.params, 0],
                [ops.literal, "a"],
              ],
              [
                [ops.params, 0],
                [ops.literal, "b"],
              ],
            ],
            [
              [ops.params, 0],
              [ops.literal, "c"],
            ],
          ],
        ],
      );
    });

    test("([[a, b]]) => a + b (nested)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "ArrayPattern",
              elements: [
                {
                  type: "ArrayPattern",
                  elements: [
                    { type: "Identifier", name: "a" },
                    { type: "Identifier", name: "b" },
                  ],
                },
              ],
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "a" },
            right: { type: "Reference", name: "b" },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [
            ["a", [[[[ops.params, 0], 0], 0], 0]],
            ["b", [[[[ops.params, 0], 0], 0], 1]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "a"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "b"],
            ],
          ],
        ],
      );
    });

    test("(...tail) => tail (rest parameter)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "RestElement",
              argument: { type: "Identifier", name: "tail" },
            },
          ],
          body: { type: "Reference", name: "tail" },
          expression: true,
        },
        [
          ops.lambda,
          0,
          [["tail", [[[ops.params, 0], "slice"], 0]]],
          [
            [ops.params, 0],
            [ops.literal, "tail"],
          ],
        ],
      );
    });

    test("(head, ...tail) => head + tail (mixed simple and rest)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            { type: "Identifier", name: "head" },
            {
              type: "RestElement",
              argument: { type: "Identifier", name: "tail" },
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "head" },
            right: { type: "Reference", name: "tail" },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [
            ["head", [[ops.params, 0], 0]],
            ["tail", [[[ops.params, 0], "slice"], 1]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "head"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "tail"],
            ],
          ],
        ],
      );
    });

    test("([a, b, ...rest]) => a + b (array destructuring with rest)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "ArrayPattern",
              elements: [
                { type: "Identifier", name: "a" },
                { type: "Identifier", name: "b" },
                {
                  type: "RestElement",
                  argument: { type: "Identifier", name: "rest" },
                },
              ],
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "a" },
            right: { type: "Reference", name: "b" },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [
            ["a", [[[ops.params, 0], 0], 0]],
            ["b", [[[ops.params, 0], 0], 1]],
            ["rest", [[[[ops.params, 0], 0], "slice"], 2]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "a"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "b"],
            ],
          ],
        ],
      );
    });

    test("({a, b: c}) => a + c (object destructuring)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "ObjectPattern",
              properties: [
                {
                  type: "Property",
                  kind: "init",
                  key: { type: "Identifier", name: "a" },
                  value: { type: "Identifier", name: "a" },
                  shorthand: true,
                },
                {
                  type: "Property",
                  kind: "init",
                  key: { type: "Identifier", name: "b" },
                  value: { type: "Identifier", name: "c" },
                  shorthand: false,
                },
              ],
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "a" },
            right: { type: "Reference", name: "c" },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [
            ["a", [[[ops.params, 0], 0], "a"]],
            ["c", [[[ops.params, 0], 0], "b"]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "a"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "c"],
            ],
          ],
        ],
      );
    });

    test("({x = 1, y = 2}) => x + y (object destructuring with defaults)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "ObjectPattern",
              properties: [
                {
                  type: "Property",
                  kind: "init",
                  key: { type: "Identifier", name: "x" },
                  value: {
                    type: "AssignmentPattern",
                    left: { type: "Identifier", name: "x" },
                    right: { type: "Literal", value: 1 },
                  },
                  shorthand: true,
                },
                {
                  type: "Property",
                  kind: "init",
                  key: { type: "Identifier", name: "y" },
                  value: {
                    type: "AssignmentPattern",
                    left: { type: "Identifier", name: "y" },
                    right: { type: "Literal", value: 2 },
                  },
                  shorthand: true,
                },
              ],
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "x" },
            right: { type: "Reference", name: "y" },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [
            ["x", [ops.defaultValue, [[[ops.params, 0], 0], "x"], 1]],
            ["y", [ops.defaultValue, [[[ops.params, 0], 0], "y"], 2]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "x"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "y"],
            ],
          ],
        ],
      );
    });

    test("({x, y, ...rest}) => x + y (object destructuring with rest)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "ObjectPattern",
              properties: [
                {
                  type: "Property",
                  kind: "init",
                  key: { type: "Identifier", name: "x" },
                  value: { type: "Identifier", name: "x" },
                  shorthand: true,
                },
                {
                  type: "Property",
                  kind: "init",
                  key: { type: "Identifier", name: "y" },
                  value: { type: "Identifier", name: "y" },
                  shorthand: true,
                },
                {
                  type: "RestElement",
                  argument: { type: "Identifier", name: "rest" },
                },
              ],
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "x" },
            right: { type: "Reference", name: "y" },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [
            ["x", [[[ops.params, 0], 0], "x"]],
            ["y", [[[ops.params, 0], 0], "y"]],
            [
              "rest",
              [ops.paramRest, [[ops.params, 0], 0], [ops.array, "x", "y"]],
            ],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "x"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "y"],
            ],
          ],
        ],
      );
    });

    test("({x: [a, b]}) => a + b (nested array in object destructuring)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "ObjectPattern",
              properties: [
                {
                  type: "Property",
                  kind: "init",
                  key: { type: "Identifier", name: "x" },
                  value: {
                    type: "ArrayPattern",
                    elements: [
                      { type: "Identifier", name: "a" },
                      { type: "Identifier", name: "b" },
                    ],
                  },
                  shorthand: false,
                },
              ],
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "a" },
            right: { type: "Reference", name: "b" },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [
            ["a", [[[[ops.params, 0], 0], "x"], 0]],
            ["b", [[[[ops.params, 0], 0], "x"], 1]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "a"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "b"],
            ],
          ],
        ],
      );
    });

    test("([{x, y}]) => x + y (nested object in array destructuring)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "ArrayPattern",
              elements: [
                {
                  type: "ObjectPattern",
                  properties: [
                    {
                      type: "Property",
                      kind: "init",
                      key: { type: "Identifier", name: "x" },
                      value: { type: "Identifier", name: "x" },
                      shorthand: true,
                    },
                    {
                      type: "Property",
                      kind: "init",
                      key: { type: "Identifier", name: "y" },
                      value: { type: "Identifier", name: "y" },
                      shorthand: true,
                    },
                  ],
                },
              ],
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "x" },
            right: { type: "Reference", name: "y" },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [
            ["x", [[[[ops.params, 0], 0], 0], "x"]],
            ["y", [[[[ops.params, 0], 0], 0], "y"]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "x"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "y"],
            ],
          ],
        ],
      );
    });

    test("({x: {y, z}}) => y + z (deeply nested object destructuring)", () => {
      assertGen(
        {
          type: "ArrowFunctionExpression",
          params: [
            {
              type: "ObjectPattern",
              properties: [
                {
                  type: "Property",
                  kind: "init",
                  key: { type: "Identifier", name: "x" },
                  value: {
                    type: "ObjectPattern",
                    properties: [
                      {
                        type: "Property",
                        kind: "init",
                        key: { type: "Identifier", name: "y" },
                        value: { type: "Identifier", name: "y" },
                        shorthand: true,
                      },
                      {
                        type: "Property",
                        kind: "init",
                        key: { type: "Identifier", name: "z" },
                        value: { type: "Identifier", name: "z" },
                        shorthand: true,
                      },
                    ],
                  },
                  shorthand: false,
                },
              ],
            },
          ],
          body: {
            type: "BinaryExpression",
            operator: "+",
            left: { type: "Reference", name: "y" },
            right: { type: "Reference", name: "z" },
          },
          expression: true,
        },
        [
          ops.lambda,
          1,
          [
            ["y", [[[[ops.params, 0], 0], "x"], "y"]],
            ["z", [[[[ops.params, 0], 0], "x"], "z"]],
          ],
          [
            ops.addition,
            [
              [ops.params, 0],
              [ops.literal, "y"],
            ],
            [
              [ops.params, 0],
              [ops.literal, "z"],
            ],
          ],
        ],
      );
    });
  });

  describe("BinaryExpression", () => {
    test("2 + 3", () => {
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

    test("1 + 2 + 3", () => {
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

    test("5 - 2", () => {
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

    test("10 - 3 - 2", () => {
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
    test("2 ** 3", () => {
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

    test("2 ** 3 ** 2", () => {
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

    test("2 * 3 ** 2", () => {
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
    test("1 === 1", () => {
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

    test("1 !== 2", () => {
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

    test("1 == 1", () => {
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

    test("1 != 2", () => {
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

    test("1 === 1 === 1", () => {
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
    test("true && false", () => {
      assertGen(
        {
          type: "LogicalExpression",
          operator: "&&",
          left: { type: "Literal", value: true },
          right: { type: "Literal", value: false },
        },
        [ops.logicalAnd, true, [ops.lambda, 0, [], false]],
      );
    });

    test("true || false", () => {
      assertGen(
        {
          type: "LogicalExpression",
          operator: "||",
          left: { type: "Literal", value: true },
          right: { type: "Literal", value: false },
        },
        [ops.logicalOr, true, [ops.lambda, 0, [], false]],
      );
    });

    test("null ?? 42", () => {
      assertGen(
        {
          type: "LogicalExpression",
          operator: "??",
          left: { type: "Literal", value: null },
          right: { type: "Literal", value: 42 },
        },
        [ops.nullishCoalescing, null, [ops.lambda, 0, [], 42]],
      );
    });

    test("true && false && true", () => {
      assertGen(
        {
          type: "LogicalExpression",
          operator: "&&",
          left: {
            type: "LogicalExpression",
            operator: "&&",
            left: { type: "Literal", value: true },
            right: { type: "Literal", value: false },
          },
          right: {
            type: "Literal",
            value: true,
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
    test("2 < 3", () => {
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

    test("3 > 2", () => {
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

    test("2 <= 3", () => {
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

    test("3 >= 2", () => {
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

    test("1 < 2 < 3", () => {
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
    test("5 & 3", () => {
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

    test("5 | 3", () => {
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

    test("5 ^ 3", () => {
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

    test("5 << 1", () => {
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

    test("5 >> 1", () => {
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

    test("5 >>> 1", () => {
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

    test("1 & 2 & 3", () => {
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
    test("2 * 3", () => {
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

    test("2 * 3 * 4", () => {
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

    test("2 + 3 * 4", () => {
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

    test("6 / 2", () => {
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

    test("24 / 2 / 3", () => {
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

    test("10 * (20 / 4)", () => {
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

    test("10 % 3", () => {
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

    test("10 % 3 % 2", () => {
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
    test("-5", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "-",
          argument: { type: "Literal", value: 5 },
        },
        [ops.unaryMinus, 5],
      );
    });

    test("-(2 + 3)", () => {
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

    test("--7", () => {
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

    test("+5", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "+",
          argument: { type: "Literal", value: 5 },
        },
        [ops.unaryPlus, 5],
      );
    });

    test("-(+7)", () => {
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

    test("!1", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "!",
          argument: { type: "Literal", value: 1 },
        },
        [ops.logicalNot, 1],
      );
    });

    test("~42", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "~",
          argument: { type: "Literal", value: 42 },
        },
        [ops.bitwiseNot, 42],
      );
    });

    test("typeof 42", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "typeof",
          argument: { type: "Literal", value: 42 },
        },
        [ops.typeOf, 42],
      );
    });

    test("void 0", () => {
      assertGen(
        {
          type: "UnaryExpression",
          operator: "void",
          argument: { type: "Literal", value: 0 },
        },
        [ops.voidOp, 0],
      );
    });

    test("!!1", () => {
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

  describe("UriLiteral", () => {
    test("https://example.com/path", () => {
      assertGen(
        {
          type: "UriLiteral",
          scheme: "https:",
          authority: { host: "example.com" },
          path: ["about/", "index.html"],
        },
        [
          globals["https:"],
          [ops.literal, "example.com"],
          [ops.literal, "about/"],
          [ops.literal, "index.html"],
        ],
      );
    });
  });

  describe("FileReference", () => {
    test("<path/to/file.txt>", () => {
      assertGen(
        {
          type: "FileReference",
          path: ["path/", "to/", "file.txt"],
        },
        [
          [ops.scope, "test.ori/_refs", "path/"],
          [ops.literal, "to/"],
          [ops.literal, "file.txt"],
        ],
      );
    });
  });

  describe("TemplateDocument", () => {
    test("substitutions with no front matter", () => {
      assertGen(
        {
          type: "TemplateDocument",
          front: null,
          template: {
            type: "TemplateLiteral",
            quasis: [
              { type: "TemplateElement", value: { raw: "Hello " } },
              { type: "TemplateElement", value: { raw: "!" } },
            ],
            expressions: [{ type: "Literal", value: "World" }],
          },
        },
        [ops.templateIndent, [ops.literal, ["Hello ", "!"]], "World"],
      );
    });

    test("YAML front matter", () => {
      assertGen(
        {
          type: "TemplateDocument",
          front: {
            type: "DataElement",
            data: { key1: "value1", key2: "value2" },
          },
          template: {
            type: "TemplateLiteral",
            quasis: [
              { type: "TemplateElement", value: { raw: "Content " } },
              { type: "TemplateElement", value: { raw: "!" } },
            ],
            expressions: [{ type: "Literal", value: "here" }],
          },
        },
        [
          ops.object,
          null,
          ["key1", "value1"],
          ["key2", "value2"],
          [
            "_body",
            [ops.templateIndent, [ops.literal, ["Content ", "!"]], "here"],
          ],
        ],
      );
    });

    test("Origami front matter", () => {
      // Template document:

      // ---
      // {
      //   title: "Title"
      //   _body: _template()
      // }
      // ---
      // <h1>\${ title }</h1>

      assertGen(
        {
          type: "TemplateDocument",
          front: {
            type: "ObjectExpression",
            properties: [
              {
                type: "Property",
                key: "title",
                value: { type: "Literal", value: "Title" },
              },
              {
                type: "Property",
                key: "_body",
                value: {
                  type: "CallExpression",
                  callee: { type: "Reference", name: "_template" },
                  arguments: [],
                },
              },
            ],
          },
          template: {
            type: "TemplateLiteral",
            quasis: [
              { type: "TemplateElement", value: { raw: "<h1>" } },
              { type: "TemplateElement", value: { raw: "</h1>" } },
            ],
            expressions: [{ type: "Reference", name: "title" }],
          },
        },
        [
          ops.object,
          null,
          ["title", "Title"],
          [
            "_body",
            [
              [
                ops.templateIndent,
                [ops.literal, ["<h1>", "</h1>"]],
                [[ops.inherited, 0], "title"],
              ],
            ],
          ],
        ],
      );
    });
  });
});

function assertGen(ast, expected) {
  const cachePath = "test.ori";
  const result = gen(ast, { cachePath, globals });
  assert.deepEqual(result, expected);
}
