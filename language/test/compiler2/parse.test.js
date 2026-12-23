import assert from "node:assert";
import { describe, test } from "node:test";
import { assertAst, assertAstShape, parseExpression } from "./helpers.js";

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
  describe("double arrow in ArrowFunctionExpression", () => {
    test("simple arrow function", () => {
      assertAst("(x) ⇒ x", {
        type: "ArrowFunctionExpression",
        params: [{ type: "Identifier", name: "x" }],
        body: { type: "Reference", name: "x" },
        expression: true,
      });
    });
  });

  describe("ImplicitParenthesesCallExpression", () => {
    test("simple call", () => {
      assertAst(
        "fn arg",
        {
          type: "CallExpression",
          callee: { type: "Reference", name: "fn" },
          arguments: [{ type: "Reference", name: "arg" }],
        },
        { mode: "shell" },
      );
    });

    test("nested calls", () => {
      assertAst(
        "fn1 fn2 arg",
        {
          type: "CallExpression",
          callee: { type: "Reference", name: "fn1" },
          arguments: [
            {
              type: "CallExpression",
              callee: { type: "Reference", name: "fn2" },
              arguments: [{ type: "Reference", name: "arg" }],
            },
          ],
        },
        { mode: "shell" },
      );
    });
  });

  describe("newline as separator", () => {
    test("in array", () => {
      assertAst(
        "[1\n2\n3]",
        {
          type: "ArrayExpression",
          elements: [
            { type: "Literal", value: 1, raw: "1" },
            { type: "Literal", value: 2, raw: "2" },
            { type: "Literal", value: 3, raw: "3" },
          ],
        },
        { mode: "shell" },
      );
    });

    test("in object literal", () => {
      const ast = parseExpression("{ a: 1\nb: 2\nc: 3 }");
      assert.strictEqual(ast.type, "ObjectExpression");
      assert.strictEqual(ast.properties.length, 3);
      assert.strictEqual(ast.properties[0].key, "a");
      assert.strictEqual(ast.properties[0].value.value, 1);
      assert.strictEqual(ast.properties[1].key, "b");
      assert.strictEqual(ast.properties[1].value.value, 2);
      assert.strictEqual(ast.properties[2].key, "c");
      assert.strictEqual(ast.properties[2].value.value, 3);
    });
  });

  describe("ObjectLiteral extensions", () => {
    describe("keys can be file names", () => {
      test("simple file name keys", () => {
        const ast = parseExpression("{ package-lock.json: 1 }");
        assert.strictEqual(ast.type, "ObjectExpression");
        assert.strictEqual(ast.properties.length, 1);
        assert.strictEqual(ast.properties[0].key, "package-lock.json");
        assert.strictEqual(ast.properties[0].value.value, 1);
      });

      test("folder name with trailing slash", () => {
        const ast = parseExpression("{ folder/: {} }");
        assert.strictEqual(ast.type, "ObjectExpression");
        assert.strictEqual(ast.properties.length, 1);
        assert.strictEqual(ast.properties[0].key, "folder/");
        assert.strictEqual(ast.properties[0].value.type, "ObjectExpression");
      });
    });

    describe("getters", () => {
      test("getter with '='", () => {
        const ast = parseExpression("{ a = 1 }");
        assert.strictEqual(ast.type, "ObjectExpression");
        assert.strictEqual(ast.properties.length, 1);
        assert.strictEqual(ast.properties[0].key, "a");
        assert.strictEqual(ast.properties[0].kind, "get");
        assert.strictEqual(ast.properties[0].value.value, 1);
      });
    });

    describe("shorthand properties", () => {
      test("reference with slash", () => {
        const ast = parseExpression("{ assets/ }");
        assert.strictEqual(ast.type, "ObjectExpression");
        assert.strictEqual(ast.properties.length, 1);
        assert.strictEqual(ast.properties[0].key, "assets/");
        assert.strictEqual(ast.properties[0].shorthand, true);
        assert.strictEqual(ast.properties[0].value.type, "Reference");
        assert.strictEqual(ast.properties[0].value.name, "assets/");
      });

      test("path", () => {
        const ast = parseExpression("{ a/b/c }");
        assert.strictEqual(ast.type, "ObjectExpression");
        assert.strictEqual(ast.properties.length, 1);
        assert.strictEqual(ast.properties[0].key, "c");
        assert.strictEqual(ast.properties[0].shorthand, true);
        assert.strictEqual(ast.properties[0].value.type, "PathExpression");
        assert.strictEqual(ast.properties[0].value.head.type, "Reference");
        assert.strictEqual(ast.properties[0].value.head.name, "a/");
        assert.deepStrictEqual(ast.properties[0].value.keys, ["b/", "c"]);
      });

      test("Windows path", () => {
        const ast = parseExpression("{\n.\\path\\to\\file.txt\n}");
        assert.strictEqual(ast.type, "ObjectExpression");
        assert.strictEqual(ast.properties.length, 1);
        assert.strictEqual(ast.properties[0].key, "file.txt");
        assert.strictEqual(ast.properties[0].shorthand, true);
        assert.strictEqual(ast.properties[0].value.type, "FileReference");
        assert.deepStrictEqual(ast.properties[0].value.path, [
          "./",
          "path/",
          "to/",
          "file.txt",
        ]);
      });
    });

    describe("non-enumerated properties", () => {
      test("non-enumerated property", () => {
        const ast = parseExpression("{ (a): 1 }");
        assert.strictEqual(ast.type, "ObjectExpression");
        assert.strictEqual(ast.properties.length, 1);
        assert.strictEqual(ast.properties[0].key, "a");
        assert.strictEqual(ast.properties[0].enumerated, false);
        assert.strictEqual(ast.properties[0].value.value, 1);
      });
    });
  });

  describe("PathExpression", () => {
    test("simple path", () => {
      assertAst("a/b/c", {
        type: "PathExpression",
        head: { type: "Reference", name: "a/" },
        keys: ["b/", "c"],
      });
    });

    test("expression with path", () => {
      assertAst("(Origami.projectRoot())/src", {
        type: "PathExpression",
        head: {
          type: "CallExpression",
          callee: { type: "Reference", name: "Origami.projectRoot" },
          arguments: [],
        },
        keys: ["src"],
      });
    });
  });

  describe("PipelineExpression", () => {
    test("simple pipeline", () => {
      assertAst("a -> b -> c", {
        type: "CallExpression",
        callee: { type: "Reference", name: "c" },
        arguments: [
          {
            type: "CallExpression",
            callee: { type: "Reference", name: "b" },
            arguments: [{ type: "Reference", name: "a" }],
          },
        ],
      });
    });

    test("with single arrow character", () => {
      assertAst("a → (x) => x", {
        type: "CallExpression",
        callee: {
          type: "ArrowFunctionExpression",
          params: [{ type: "Identifier", name: "x" }],
          body: { type: "Reference", name: "x" },
          expression: true,
        },
        arguments: [{ type: "Reference", name: "a" }],
      });
    });
  });

  describe("Reference", () => {
    test("simple", () => {
      assertAst("a", { type: "Reference", name: "a" });
    });

    test("mixed characters", () => {
      assertAst("_$var123", { type: "Reference", name: "_$var123" });
    });

    test("non-JS identifier characters", () => {
      assertAst("package-lock.json", {
        type: "Reference",
        name: "package-lock.json",
      });
    });

    test("with trailing slash", () => {
      assertAst("a/", { type: "Reference", name: "a/" });
    });

    test("dot", () => {
      assertAst(".", { type: "Reference", name: "." });
    });

    test("tilde", () => {
      assertAst("~", { type: "Reference", name: "~" });
    });

    test("can't be a reserved word", () => {
      const result = parseExpression("false");
      assert.strictEqual(result.type, "Literal");
      assert.strictEqual(result.value, false);
    });

    test("can start with a reserved word", () => {
      assertAst("falseValue", { type: "Reference", name: "falseValue" });
    });
  });

  describe("shebang", () => {
    test("with shebang", () => {
      assertAst(
        "#!/usr/bin/env ori\ntrue",
        {
          type: "Literal",
          value: true,
          raw: "true",
        },
        { startRule: "Program" },
      );
    });
  });

  describe("AngleBracketLiteral", () => {
    test("URI", () => {
      assertAst("<https://example.com>", {
        type: "UriLiteral",
        scheme: "https:",
        authority: { host: "example.com", port: null },
        path: [],
      });
    });

    test("external file", () => {
      assertAst("<path/to/file.txt>", {
        type: "FileReference",
        path: ["path/", "to/", "file.txt"],
      });
    });

    test("external file with trailing slash", () => {
      assertAst("<path/to/directory/>", {
        type: "FileReference",
        path: ["path/", "to/", "directory/"],
      });
    });

    test("Windows relative path", () => {
      assertAst("<.\\path\\to\\file.txt>", {
        type: "FileReference",
        path: ["./", "path/", "to/", "file.txt"],
      });
    });
  });

  describe("UriLiteral", () => {
    test("with double slashes", () => {
      assertAst("https://example.com/about/index.html", {
        type: "UriLiteral",
        scheme: "https:",
        authority: { host: "example.com", port: null },
        path: ["about/", "index.html"],
      });
    });

    test("without double slashes", () => {
      assertAst("files:assets", {
        type: "UriLiteral",
        scheme: "files:",
        path: ["assets"],
      });
    });
  });

  describe("WindowsPathLiteral", () => {
    test("relative path with dot", () => {
      assertAst(".\\path\\to\\file.txt", {
        type: "FileReference",
        path: ["./", "path/", "to/", "file.txt"],
      });
    });

    test("absolute path with drive letter", () => {
      assertAst("C:\\path\\to\\file.txt", {
        type: "FileReference",
        path: ["C:/", "path/", "to/", "file.txt"],
      });
    });

    test("UNC path", () => {
      assertAst("\\\\server\\share\\file.txt", {
        type: "FileReference",
        path: ["//server/", "share/", "file.txt"],
      });
    });
  });

  describe("GuillemetString", () => {
    test("left guillemet first", () => {
      assertAstShape("«hello»", "hello", { mode: "shell" });
    });
    test("right guillemet first", () => {
      assertAstShape("»hello«", "hello", { mode: "shell" });
    });
  });

  describe("front matter", () => {
    test("front matter with Origami", () => {
      assertAst(
        "---\n(x) => x\n---\n",
        {
          type: "ArrowFunctionExpression",
          params: [{ type: "Identifier", name: "x" }],
          body: { type: "Reference", name: "x" },
          expression: true,
        },
        { startRule: "FrontMatter" },
      );
    });

    test("front matter with YAML", () => {
      assertAst(
        "---\ntitle: Test\n---\n",
        {
          type: "DataElement",
          data: {
            title: "Test",
          },
        },
        { startRule: "FrontMatter" },
      );
    });
  });

  describe("TemplateDocument", () => {
    test("no front matter", () => {
      const ast = parseExpression("Documents can contain ` backticks", {
        startRule: "TemplateDocument",
      });
      assert.strictEqual(ast.type, "TemplateDocument");
      assert.strictEqual(ast.front, null);
      assert.strictEqual(ast.template.type, "TemplateLiteral");
      assert.strictEqual(ast.template.quasis.length, 1);
      assert.deepStrictEqual(
        ast.template.quasis[0].value.raw,
        "Documents can contain ` backticks",
      );
      assert.deepStrictEqual(ast.template.expressions, []);
    });

    test("with substitutions", () => {
      const ast = parseExpression("hello${foo}world", {
        startRule: "TemplateDocument",
      });
      assert.strictEqual(ast.type, "TemplateDocument");
      assert.strictEqual(ast.front, null);
      assert.strictEqual(ast.template.type, "TemplateLiteral");
      assert.strictEqual(ast.template.quasis.length, 2);
      assert.deepStrictEqual(ast.template.quasis[0].value.raw, "hello");
      assert.deepStrictEqual(ast.template.quasis[1].value.raw, "world");
      assert.strictEqual(ast.template.expressions.length, 1);
      assert.strictEqual(ast.template.expressions[0].type, "Reference");
      assert.strictEqual(ast.template.expressions[0].name, "foo");
    });

    test("templateDocument with YAML front matter", () => {
      const ast = parseExpression(
        `---
    title: Title goes here
    ---
    Body text`,
        { startRule: "TemplateDocument" },
      );
      assert.strictEqual(ast.type, "TemplateDocument");
      assert.strictEqual(ast.front.type, "DataElement");
      assert.strictEqual(ast.front.data.title, "Title goes here");
      assert.strictEqual(ast.template.type, "TemplateLiteral");
      assert.strictEqual(ast.template.quasis.length, 1);
      assert.strictEqual(ast.template.quasis[0].value.raw, "Body text");
      assert.deepStrictEqual(ast.template.expressions, []);
    });

    test("templateDocument with Origami front matter", () => {
      const ast = parseExpression(
        `---
    {
      title: "Title"
      _body: _template()
    }
    ---
    <h1>\${ title }</h1>
    `,
        { startRule: "TemplateDocument" },
      );
      assert.strictEqual(ast.type, "TemplateDocument");
      assert.strictEqual(ast.front.type, "ObjectExpression");
      assert.strictEqual(ast.front.properties.length, 2);
      assert.strictEqual(ast.front.properties[0].key, "title");
      assert.strictEqual(ast.front.properties[0].value.value, "Title");
      assert.strictEqual(ast.template.type, "TemplateLiteral");
      assert.strictEqual(ast.template.quasis.length, 2);
      assert.strictEqual(ast.template.quasis[0].value.raw, "<h1>");
      assert.deepStrictEqual(ast.template.expressions.length, 1);
      assert.strictEqual(ast.template.expressions[0].type, "Reference");
      assert.strictEqual(ast.template.expressions[0].name, "title");
    });
  });

  describe("ShorthandFunction", () => {
    test("basic shorthand function", () => {
      const ast = parseExpression("=_ + 1", { mode: "shell" });
      assert.strictEqual(ast.type, "ArrowFunctionExpression");
      assert.strictEqual(ast.params.length, 1);
      assert.strictEqual(ast.params[0].type, "Identifier");
      assert.strictEqual(ast.params[0].name, "_");
      assert.strictEqual(ast.body.type, "BinaryExpression");
      assert.strictEqual(ast.body.operator, "+");
      assert.strictEqual(ast.body.left.type, "Reference");
      assert.strictEqual(ast.body.left.name, "_");
      assert.strictEqual(ast.body.right.type, "Literal");
      assert.strictEqual(ast.body.right.value, 1);
    });
  });

  describe("whitespace exceptions", () => {
    test("shell mode requires no space in property access", () => {
      const ast = parseExpression("foo .bar", { mode: "shell" });
      assert.strictEqual(ast.type, "CallExpression");
      assert.strictEqual(ast.callee.type, "Reference");
      assert.strictEqual(ast.callee.name, "foo");
      assert.strictEqual(ast.arguments.length, 1);
      assert.strictEqual(ast.arguments[0].type, "Reference");
      assert.strictEqual(ast.arguments[0].name, ".bar");
    });

    test("shell mode requires no space in computed property access", () => {
      // Should parse as a function call with an array argument
      const ast = parseExpression("foo [bar]", { mode: "shell" });
      assert.strictEqual(ast.type, "CallExpression");
      assert.strictEqual(ast.callee.type, "Reference");
      assert.strictEqual(ast.callee.name, "foo");
      assert.strictEqual(ast.arguments.length, 1);
      assert.strictEqual(ast.arguments[0].type, "ArrayExpression");
    });
  });
});
