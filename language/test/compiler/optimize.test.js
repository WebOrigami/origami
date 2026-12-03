import { describe, test } from "node:test";
import * as compile from "../../src/compiler/compile.js";
import {
  REFERENCE_INHERITED,
  REFERENCE_PARAM,
  default as optimize,
} from "../../src/compiler/optimize.js";
import { markers } from "../../src/compiler/parserHelpers.js";
import { ops } from "../../src/runtime/internal.js";
import {
  assertCodeEqual,
  assertCodeLocations,
  createCode,
} from "./codeHelpers.js";

describe("optimize", () => {
  test("define cache path based on source", () => {
    const expression = "{ a = { b: 1 } }";
    const expected = [
      ops.object,
      "/folder/test.ori/",
      ["a", [ops.getter, [ops.object, "/folder/test.ori/a/", ["b", 1]]]],
    ];
    assertCompile(expression, expected);
  });

  test("change local references to context references", () => {
    const expression = `(name) => {
      a: name,
      b: a
    }`;
    const expected = [
      ops.lambda,
      1,
      [["name", [[ops.params, 0], 0]]],
      [
        ops.object,
        "/folder/test.ori/_objects/",
        [
          "a",
          [
            [ops.params, 0],
            [ops.literal, "name"],
          ],
        ],
        [
          "b",
          [
            [ops.inherited, 0],
            [ops.literal, "a"],
          ],
        ],
      ],
    ];
    assertCompile(expression, expected);
  });

  test("resolve deeper context references", () => {
    const expression = `{ a: 1, more: { a } }`;
    const expected = [
      ops.object,
      "/folder/test.ori/",
      ["a", 1],
      [
        "more",
        [
          ops.object,
          "/folder/test.ori/more/",
          [
            "a",
            [
              [ops.inherited, 1],
              [ops.literal, "a"],
            ],
          ],
        ],
      ],
    ];
    assertCompile(expression, expected);
  });

  test("when defining a property, avoid recursive references", () => {
    const expression = `{
      name: "Alice",
      user: {
        name: name
      }
    }`;
    const expected = [
      ops.object,
      "/folder/test.ori/",
      ["name", "Alice"],
      [
        "user",
        [
          ops.object,
          "/folder/test.ori/user/",
          [
            "name",
            [
              [ops.inherited, 1],
              [ops.literal, "name"],
            ],
          ],
        ],
      ],
    ];
    assertCompile(expression, expected);
    assertCompile(expression, expected, "shell");
  });

  describe("resolve reference", () => {
    test("external reference", () => {
      // Compilation of `folder` where folder isn't a variable
      const code = createCode([
        markers.traverse,
        [markers.reference, "folder"],
      ]);
      const expected = [ops.scope, "test.ori/_refs", "folder"];
      const globals = {};
      assertCodeEqual(
        optimize(code, { cachePath: "test.ori", globals }),
        expected,
      );
    });

    test("external reference with trailing slash", () => {
      const code = createCode([
        markers.traverse,
        [markers.reference, "folder/"],
      ]);
      const expected = [ops.scope, "test.ori/_refs", "folder/"];
      const globals = {};
      assertCodeEqual(
        optimize(code, { cachePath: "test.ori", globals }),
        expected,
      );
    });

    test("external reference with path", () => {
      // Compilation of `src/templates/page.ori` where src isn't a variable
      const code = createCode([
        markers.traverse,
        [markers.reference, "src/"],
        [ops.literal, "templates/"],
        [ops.literal, "page.ori"],
      ]);
      const expected = [
        [ops.scope, "test.ori/_refs", "src/"],
        [ops.literal, "templates/"],
        [ops.literal, "page.ori"],
      ];
      const globals = {};
      assertCodeEqual(
        optimize(code, { cachePath: "test.ori", globals }),
        expected,
      );
    });

    test("external reference with path with trailing slash", () => {
      // Compilation of `src/assets/` where src isn't a variable
      const code = createCode([
        markers.traverse,
        [markers.reference, "src/"],
        [ops.literal, "assets/"],
      ]);
      const expected = [
        ops.path,
        [ops.scope, "test.ori/_refs", "src/"],
        [ops.literal, "assets/"],
      ];
      const globals = {};
      assertCodeEqual(
        optimize(code, { cachePath: "test.ori", globals }),
        expected,
      );
    });

    test("external reference with trailing slash for unpack", () => {
      // Compilation of `<data.json>/`
      const code = createCode([
        markers.traverse,
        [markers.traverse, [markers.reference, "data.json"]],
      ]);
      const expected = [ops.unpack, [ops.scope, "test.ori/_refs", "data.json"]];
      const globals = {};
      assertCodeEqual(
        optimize(code, { cachePath: "test.ori", globals }),
        expected,
      );
    });

    test("external reference inside object with matching key", () => {
      // Compilation of `{ (posts) = posts.txt }`
      const code = createCode([
        ops.object,
        null,
        [
          "(posts)",
          [ops.getter, [markers.traverse, [markers.reference, "posts.txt"]]],
        ],
      ]);
      const expected = [
        ops.object,
        "/folder/test.ori/",
        [
          "(posts)",
          [ops.getter, [ops.scope, "/folder/test.ori/_refs", "posts.txt"]],
        ],
      ];
      const globals = {};
      assertCodeEqual(
        optimize(code, { cachePath: "/folder/test.ori", globals }),
        expected,
      );
    });

    test("global reference", () => {
      // Compilation of `Math` where Math is a global variable
      const code = createCode([markers.traverse, [markers.reference, "Math"]]);
      const globals = { Math: {} }; // value doesn't matter
      const expected = globals.Math;
      assertCodeEqual(optimize(code, { globals }), expected);
    });

    test("global reference", () => {
      // Compilation of `Math.PI` where Math is a global variable
      const code = createCode([
        markers.traverse,
        [markers.reference, "Math.PI"],
      ]);
      const globals = { Math: { PI: null } }; // value doesn't matter
      const expected = [ops.property, globals.Math, "PI"];
      assertCodeEqual(optimize(code, { globals }), expected);
    });

    test("local parameter reference", () => {
      // Compilation of `post.title` where post is a local parameter
      const code = createCode([
        markers.traverse,
        [markers.reference, "post.title"],
      ]);
      const globals = { post: {} }; // local should take precedence
      const locals = [{ type: REFERENCE_PARAM, names: ["post"] }];
      const actual = optimize(code, { globals, locals });
      const expected = [
        ops.property,
        [
          [ops.params, 0],
          [ops.literal, "post"],
        ],
        "title",
      ];
      assertCodeEqual(actual, expected);
    });

    test("local complete inherited reference", () => {
      // Compilation of `post` where `post` is a local inherited property
      const code = createCode([markers.traverse, [markers.reference, "post"]]);
      const globals = { post: {} }; // local should take precedence
      const locals = [{ type: REFERENCE_INHERITED, names: ["post"] }];
      const actual = optimize(code, { globals, locals });
      const expected = [
        [ops.inherited, 0],
        [ops.literal, "post"],
      ];
      assertCodeEqual(actual, expected);
    });

    test("compound property where head matches local inherited property", () => {
      // Compilation of `post.title` where `post` is a local inherited property;
      // should resolve to external scope reference.
      const code = createCode([
        markers.traverse,
        [markers.reference, "post.title"],
      ]);
      const globals = { post: {} }; // local should take precedence
      const locals = [{ type: REFERENCE_INHERITED, names: ["post"] }];
      const actual = optimize(code, { globals, locals, cachePath: "test.ori" });
      const expected = [ops.scope, "test.ori/_refs", "post.title"];
      assertCodeEqual(actual, expected);
    });

    test("expression followed by path", () => {
      // Compilation of `fn()/key/`
      const code = createCode([
        markers.traverse,
        [[markers.traverse, [markers.reference, "fn"]]],
        [ops.literal, "key/"],
      ]);
      const globals = {};
      const expected = [
        ops.path,
        [[ops.scope, "test.ori/_refs", "fn"]],
        [ops.literal, "key/"],
      ];
      assertCodeEqual(
        optimize(code, { globals, cachePath: "test.ori" }),
        expected,
      );
    });
  });

  describe("caches files calls", () => {
    test("home directory", () => {
      // Compilation of `<~>`
      const code = createCode([markers.traverse, [markers.scope, "~"]]);
      const expected = [ops.homeDirectory];
      assertCodeEqual(optimize(code, { cachePath: "test.ori" }), expected);
    });

    test("angle bracket path", () => {
      // `<path/to/file>`
      const code = createCode([
        markers.traverse,
        [markers.scope, "path/"],
        [ops.literal, "to/"],
        [ops.literal, "file"],
      ]);
      const expected = [
        [ops.scope, "test.ori/_refs", "path/"],
        [ops.literal, "to/"],
        [ops.literal, "file"],
      ];
      assertCodeEqual(optimize(code, { cachePath: "test.ori" }), expected);
    });
  });

  describe("path traversal", () => {
    test("implicit external path", () => {
      // Compilation of `package.json/name` where package is neither local nor global
      const code = createCode([
        markers.traverse,
        [markers.reference, "package.json/"],
        [ops.literal, "name"],
      ]);
      const globals = {};
      const expected = [
        [ops.scope, "test.ori/_refs", "package.json/"],
        [ops.literal, "name"],
      ];
      assertCodeEqual(
        optimize(code, { cachePath: "test.ori", globals }),
        expected,
      );
    });

    test("local path", () => {
      // Compilation of `page/title` where page is a local parameter
      const code = createCode([
        markers.traverse,
        [markers.reference, "page/"],
        [ops.literal, "title"],
      ]);
      const globals = {};
      const locals = [{ type: REFERENCE_PARAM, names: ["page"] }];
      const actual = optimize(code, { globals, locals });
      const expected = [
        [ops.params, 0],
        [ops.literal, "page/"],
        [ops.literal, "title"],
      ];
      assertCodeEqual(actual, expected);
    });
  });
});

function assertCompile(expression, expected, mode = "shell") {
  const source =
    typeof expression !== "string"
      ? expression
      : {
          cachePath: "/folder/test.ori",
          text: expression,
          relativePath: "test.ori",
        };
  const globals = {};
  const fn = compile.expression(source, { globals, mode });
  const actual = fn.code;
  assertCodeLocations(actual);
  assertCodeEqual(actual, expected);
}
