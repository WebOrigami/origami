import { ObjectMap, Tree } from "@weborigami/async-tree";
import assert from "node:assert";
import path from "node:path";
import { beforeEach, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import systemCache from "../../src/cache/systemCache.js";
import execute from "../../src/runtime/execute.js";
import executionContext from "../../src/runtime/executionContext.js";
import { ops } from "../../src/runtime/internal.js";
import OrigamiFileMap from "../../src/runtime/OrigamiFileMap.js";
import { createCode } from "../compiler/codeHelpers.js";

// Get the fixture directory path relative to this module
const fixturePath = path.join(fileURLToPath(import.meta.url), "..", "fixtures");
const fixtures = new OrigamiFileMap(fixturePath);
await fixtures.initializeGlobals();

describe("ops", () => {
  beforeEach(() => {
    systemCache.clear();
  });

  test("ops.addition adds two numbers", async () => {
    assert.strictEqual(ops.addition(2, 2), 4);
    assert.strictEqual(ops.addition(2, true), 3);
  });

  test("ops.addition concatenates two strings", async () => {
    assert.strictEqual(ops.addition("hello ", "everyone"), "hello everyone");
    assert.strictEqual(
      ops.addition("2001", ": A Space Odyssey"),
      "2001: A Space Odyssey",
    );
  });

  test("ops.apply applies a function to arguments", async () => {
    const code = createCode([ops.apply, ops.addition, [ops.array, 1, 2]]);
    const result = await execute({ code });
    assert.strictEqual(result, 3);
  });

  test("ops.array creates an array", async () => {
    const code = createCode([ops.array, 1, 2, 3]);
    const result = await execute({ code });
    assert.deepEqual(result, [1, 2, 3]);
  });

  test("ops.bitwiseAnd", () => {
    assert.strictEqual(ops.bitwiseAnd(5, 3), 1);
  });

  test("ops.bitwiseNot", () => {
    assert.strictEqual(ops.bitwiseNot(5), -6);
    assert.strictEqual(ops.bitwiseNot(-3), 2);
  });

  test("ops.bitwiseOr", () => {
    assert.strictEqual(ops.bitwiseOr(5, 3), 7);
  });

  test("ops.bitwiseXor", () => {
    assert.strictEqual(ops.bitwiseXor(5, 3), 6);
  });

  test("ops.comma returns the last value", async () => {
    const code = createCode([ops.comma, 1, 2, 3]);
    const result = await execute({ code });
    assert.strictEqual(result, 3);
  });

  test("ops.conditional", async () => {
    assert.strictEqual(await ops.conditional(true, trueFn, falseFn), true);
    assert.strictEqual(await ops.conditional(true, falseFn, trueFn), false);
    assert.strictEqual(await ops.conditional(false, trueFn, falseFn), false);
    assert.strictEqual(await ops.conditional(false, falseFn, trueFn), true);

    // Short-circuiting
    assert.strictEqual(await ops.conditional(false, errorFn, trueFn), true);
  });

  test("ops.construct", async () => {
    assert.equal(await ops.construct(String, "hello"), "hello");
  });

  test("ops.deepText concatenates tree value text", async () => {
    const parent = new ObjectMap({
      name: "world",
    });
    const code = createCode([
      ops.deepText,
      "Hello, ",
      [ops.scope, "_test", "name"],
      ".",
    ]);

    const result = await execute({ code, parent });
    assert.strictEqual(result, "Hello, world.");
  });

  test("ops.division divides two numbers", async () => {
    assert.strictEqual(ops.division(12, 2), 6);
    assert.strictEqual(ops.division(3, 2), 1.5);
    assert.strictEqual(ops.division(6, "3"), 2);
    assert.strictEqual(ops.division(2, 0), Infinity);
  });

  test("ops.equal", () => {
    assert(ops.equal(1, 1));
    assert(!ops.equal(1, 2));
    assert(ops.equal("1", 1));
    assert(ops.equal("1", "1"));
    assert(ops.equal(null, undefined));
  });

  test("ops.exponentiation", () => {
    assert.strictEqual(ops.exponentiation(2, 3), 8);
    assert.strictEqual(ops.exponentiation(2, 0), 1);
  });

  describe("ops.defaultValue", () => {
    test("returns the first value if it's not undefined", async () => {
      assert.strictEqual(await ops.defaultValue("defined", errorFn), "defined");
      assert.strictEqual(await ops.defaultValue(null, trueFn), null);
      assert.strictEqual(await ops.defaultValue(false, trueFn), false);
      assert.strictEqual(await ops.defaultValue(0, trueFn), 0);
    });

    test("returns the second value if the first is undefined", async () => {
      assert.strictEqual(await ops.defaultValue(undefined, trueFn), true);
    });
  });

  test("ops.files creates a file map for the given path", async () => {
    const folderPath = path.resolve("/folder"); // Adds drive on Windows
    const tree = await ops.files(folderPath);
    assert(tree instanceof OrigamiFileMap);
    // Normalize paths for Windows
    const expected = folderPath.replace(/\\/g, "/");
    const actual = tree.path.replace(/\\/g, "/");
    assert.equal(actual, expected);
  });

  describe("ops.flat", () => {
    test("flattens arrays", async () => {
      assert.deepEqual(await ops.flat(1, 2, [3]), [1, 2, 3]);
      assert.deepEqual(await ops.flat([1], [2], [[3]]), [1, 2, [3]]);
    });

    test("flattens maplike objects", async () => {
      const object = {
        a: 1,
        b: 2,
      };
      const tree = new ObjectMap({
        c: 3,
        d: 4,
      });
      const array = [5, 6];
      const set = new Set([7, 8]);
      const result = await ops.flat(object, tree, array, set);
      assert.deepEqual(await Tree.plain(result), {
        a: 1,
        b: 2,
        c: 3,
        d: 4,
        0: 5,
        1: 6,
        2: 7,
        3: 8,
      });
    });

    test("flattens arrays of objects", async () => {
      const result = await ops.flat([{ a: 1 }], [{ b: 2 }, { c: 3 }]);
      assert.deepEqual(await Tree.plain(result), [
        { a: 1 },
        { b: 2 },
        { c: 3 },
      ]);
    });
  });

  test("ops.greaterThan", () => {
    assert(ops.greaterThan(5, 3));
    assert(!ops.greaterThan(3, 3));
    assert(ops.greaterThan("ab", "aa"));
  });

  test("ops.greaterThanOrEqual", () => {
    assert(ops.greaterThanOrEqual(5, 3));
    assert(ops.greaterThanOrEqual(3, 3));
    assert(ops.greaterThanOrEqual("ab", "aa"));
  });

  test("ops.inOperator returns true if a is in object b", () => {
    assert.strictEqual(ops.inOperator("a", { a: 1, b: 2 }), true);
    assert.strictEqual(ops.inOperator("c", { a: 1, b: 2 }), false);
    const arr = [0, 0, 0];
    assert.strictEqual(ops.inOperator(1, arr), true);
    assert.strictEqual(ops.inOperator(3, arr), false);
  });

  test("ops.inherited walks up the object parent chain", async () => {
    const tree = new ObjectMap(
      {
        a: {
          b: {},
        },
      },
      { deep: true },
    );
    const b = await Tree.traverse(tree, "a", "b");
    const context = {
      object: b,
    };
    const result = await executionContext.run(context, async () =>
      ops.inherited(2),
    );
    assert.equal(result, tree);
  });

  test("ops.instanceOf checks prototype chain", () => {
    class Parent {}
    class Child extends Parent {}
    const child = new Child();
    assert.strictEqual(ops.instanceOf(child, Child), true);
    assert.strictEqual(ops.instanceOf(child, Parent), true);
    assert.strictEqual(ops.instanceOf(child, Object), true);
    assert.strictEqual(ops.instanceOf(child, Array), false);
  });

  test("ops.lambda defines a function with no inputs", async () => {
    const code = createCode([ops.lambda, 0, [], [ops.literal, "result"]]);
    const fn = await execute({ code });
    assert.equal(fn.length, 0);
    const result = await fn();
    assert.strictEqual(result, "result");
  });

  test("ops.lambda defines a function with underscore input", async () => {
    const parent = new ObjectMap({
      message: "Hello",
    });

    const code = createCode([
      ops.lambda,
      1,
      [["_", [[ops.params, 0], 0]]],
      [ops.scope, "_test", "message"],
    ]);

    const fn = await execute({ code, parent });
    assert.equal(fn.length, 1);
    const result = await fn();
    assert.strictEqual(result, "Hello");
  });

  test("ops.lambda adds input parameters to scope", async () => {
    const code = createCode([
      ops.lambda,
      2,
      [
        ["a", [[ops.params, 0], 0]],
        ["b", [[ops.params, 0], 1]],
      ],
      [ops.deepText, [[ops.params, 0], "b"], [[ops.params, 0], "a"]],
    ]);
    const fn = await execute({ code });
    assert.equal(fn.length, 2);
    const result = await fn("x", "y");
    assert.strictEqual(result, "yx");
  });

  test("ops.lessThan", () => {
    assert(!ops.lessThan(5, 3));
    assert(!ops.lessThan(3, 3));
    assert(ops.lessThan("aa", "ab"));
  });

  test("ops.lessThanOrEqual", () => {
    assert(!ops.lessThanOrEqual(5, 3));
    assert(ops.lessThanOrEqual(3, 3));
    assert(ops.lessThanOrEqual("aa", "ab"));
  });

  test("ops.logicalAnd", async () => {
    assert.strictEqual(await ops.logicalAnd(true, trueFn), true);
    assert.strictEqual(await ops.logicalAnd(true, falseFn), false);
    assert.strictEqual(await ops.logicalAnd(false, trueFn), false);
    assert.strictEqual(await ops.logicalAnd(false, falseFn), false);

    assert.strictEqual(await ops.logicalAnd(true, "hi"), "hi");

    // Short-circuiting
    assert.strictEqual(await ops.logicalAnd(false, errorFn), false);
    assert.strictEqual(await ops.logicalAnd(0, true), 0);
  });

  test("ops.logicalNot", async () => {
    assert.strictEqual(await ops.logicalNot(true), false);
    assert.strictEqual(await ops.logicalNot(false), true);
    assert.strictEqual(await ops.logicalNot(0), true);
    assert.strictEqual(await ops.logicalNot(1), false);
  });

  test("ops.logicalOr", async () => {
    assert.strictEqual(await ops.logicalOr(true, trueFn), true);
    assert.strictEqual(await ops.logicalOr(true, falseFn), true);
    assert.strictEqual(await ops.logicalOr(false, trueFn), true);
    assert.strictEqual(await ops.logicalOr(false, falseFn), false);

    assert.strictEqual(await ops.logicalOr(false, "hi"), "hi");

    // Short-circuiting
    assert.strictEqual(await ops.logicalOr(true, errorFn), true);
  });

  test("ops.merge", async () => {
    // {
    //   a: 1
    //   ...more
    //   c: a
    // }
    const parent = new ObjectMap({
      more: { b: 2 },
    });
    const code = createCode([
      [
        ops.object,
        null,
        ["a", [ops.literal, 1]],
        ["c", [[ops.inherited, 0], "a"]],
        [
          "_result",
          [
            ops.merge,
            [ops.object, null, ["a", [ops.getter, [[ops.inherited, 1], "a"]]]],
            [ops.scope, "_test", "more"],
            [ops.object, null, ["c", [ops.getter, [[ops.inherited, 1], "c"]]]],
          ],
        ],
      ],
      "_result",
    ]);
    const result = await execute({ code, parent });
    assert.deepEqual(await Tree.plain(result), { a: 1, b: 2, c: 1 });
  });

  test("ops.multiplication multiplies two numbers", async () => {
    assert.strictEqual(ops.multiplication(3, 4), 12);
    assert.strictEqual(ops.multiplication(-3, 4), -12);
    assert.strictEqual(ops.multiplication("3", 2), 6);
    assert.strictEqual(ops.multiplication("foo", 2), NaN);
  });

  test("ops.notEqual", () => {
    assert(!ops.notEqual(1, 1));
    assert(ops.notEqual(1, 2));
    assert(!ops.notEqual("1", 1));
    assert(!ops.notEqual("1", "1"));
    assert(!ops.notEqual(null, undefined));
  });

  test("ops.notStrictEqual", () => {
    assert(!ops.notStrictEqual(1, 1));
    assert(ops.notStrictEqual(1, 2));
    assert(ops.notStrictEqual("1", 1));
    assert(!ops.notStrictEqual("1", "1"));
    assert(ops.notStrictEqual(null, undefined));
  });

  test("ops.nullishCoalescing", async () => {
    assert.strictEqual(await ops.nullishCoalescing(1, falseFn), 1);
    assert.strictEqual(await ops.nullishCoalescing(null, trueFn), true);
    assert.strictEqual(await ops.nullishCoalescing(undefined, trueFn), true);

    // Short-circuiting
    assert.strictEqual(await ops.nullishCoalescing(1, errorFn), 1);
  });

  test("ops.object instantiates an object", async () => {
    const parent = new ObjectMap({
      upper: (s) => s.toUpperCase(),
    });

    const code = createCode([
      ops.object,
      null,
      ["hello", [[ops.scope, "_test", "upper"], "hello"]],
      ["world", [[ops.scope, "_test", "upper"], "world"]],
    ]);

    const result = await execute({ code, parent });
    assert.strictEqual(result.hello, "HELLO");
    assert.strictEqual(result.world, "WORLD");
  });

  test("ops.paramRest returns an object without specified keys", async () => {
    const obj = {
      a: 1,
      b: 2,
      c: 3,
    };
    const result = await ops.paramRest(obj, ["a", "b"]);
    assert.deepEqual(result, { c: 3 });
  });

  test("ops.optional", async () => {
    assert.equal(
      ops.optional(null, (x) => x.a),
      undefined,
    );
    assert.equal(
      ops.optional(undefined, (x) => x.a),
      undefined,
    );
    assert.equal(
      ops.optional({ a: 1 }, (x) => x.a),
      1,
    );
  });

  test("ops.params returns a stack frame", async () => {
    const code = createCode([ops.params, 1]);
    const frame1 = { a: 1 };
    const frame2 = { b: 2 };
    const stack = [frame1, frame2];
    const result = await execute({ code, stack });
    assert.strictEqual(result, frame1);
  });

  test("ops.property returns a property if defined, otherwise traverses", async () => {
    assert.equal(await ops.property({ a: 1 }, "a"), 1);
    assert.equal(await ops.property({ a: 1 }, "b"), undefined);
    const uppercase = (text) => text.toUpperCase();
    assert.equal(await ops.property(uppercase, "a"), "A");
  });

  test("ops.remainder calculates the remainder of two numbers", async () => {
    assert.strictEqual(ops.remainder(13, 5), 3);
    assert.strictEqual(ops.remainder(-13, 5), -3);
    assert.strictEqual(ops.remainder(4, 2), 0);
    assert.strictEqual(ops.remainder(-4, 2), -0);
  });

  describe("ops.scope", () => {
    test("finds the given key in scope and caches the result", async () => {
      const tree = new ObjectMap(
        {
          a: {
            b: {},
          },
          c: 1,
        },
        { deep: true },
      );
      const a = await tree.get("a");
      const b = await a.get("b");

      const context = {
        parent: b,
      };
      const c = await executionContext.run(context, async () =>
        ops.scope("a.ori/_refs/", "c"),
      );
      assert.equal(await c, 1);
      const cached = systemCache.get("a.ori/_refs/c");
      assert.equal(await cached?.value, 1);
    });

    test("unpacks a value if key ends in a slash", async () => {
      const parent = await fixtures.get("scope");
      const context = { parent };
      const result = await executionContext.run(context, async () =>
        ops.scope("a.ori/_refs/", "data.json/"),
      );
      assert.deepEqual(await result, { message: "Hello" });
    });

    test("creates missing directory if key ends in a slash", async () => {
      const parent = await fixtures.get("scope");
      const context = { parent };
      const result = await executionContext.run(context, async () =>
        ops.scope("a.ori/_refs/", "newdir/"),
      );
      assert(result instanceof OrigamiFileMap);
      const expectedPath = `${parent.path}/newdir`;
      assert.equal(result.path, expectedPath);
    });
  });

  test("ops.shiftLeft", () => {
    assert.strictEqual(ops.shiftLeft(5, 2), 20);
  });

  test("ops.shiftRightSigned", () => {
    assert.strictEqual(ops.shiftRightSigned(20, 2), 5);
    assert.strictEqual(ops.shiftRightSigned(-20, 2), -5);
  });

  test("ops.shiftRightUnsigned", () => {
    assert.strictEqual(ops.shiftRightUnsigned(20, 2), 5);
    assert.strictEqual(ops.shiftRightUnsigned(-5, 2), 1073741822);
  });

  test("ops.strictEqual", () => {
    assert(ops.strictEqual(1, 1));
    assert(!ops.strictEqual(1, 2));
    assert(!ops.strictEqual("1", 1));
    assert(ops.strictEqual("1", "1"));
    assert(!ops.strictEqual(null, undefined));
    assert(ops.strictEqual(null, null));
    assert(ops.strictEqual(undefined, undefined));
  });

  test("ops.subtraction subtracts two numbers", async () => {
    assert.strictEqual(ops.subtraction(5, 3), 2);
    assert.strictEqual(ops.subtraction(3.5, 5), -1.5);
    assert.strictEqual(ops.subtraction(5, "hello"), NaN);
    assert.strictEqual(ops.subtraction(5, true), 4);
  });

  test("ops.typeOf emulates JavaScript typeof", () => {
    assert.strictEqual(ops.typeOf(true), "boolean");
    assert.strictEqual(ops.typeOf(1), "number");
    assert.strictEqual(ops.typeOf("hi"), "string");
    assert.strictEqual(ops.typeOf(undefined), "undefined");
    assert.strictEqual(
      ops.typeOf(() => null),
      "function",
    );
  });

  test("ops.unaryMinus", () => {
    assert.strictEqual(ops.unaryMinus(4), -4);
    assert.strictEqual(ops.unaryMinus(-4), 4);
  });

  test("ops.unaryPlus", () => {
    assert.strictEqual(ops.unaryPlus(1), 1);
    assert.strictEqual(ops.unaryPlus(-1), -1);
    assert.strictEqual(ops.unaryPlus(""), 0);
  });

  test("ops.unpack unpacks a value", async () => {
    const fixture = new String("packed");
    /** @type {any} */ (fixture).unpack = async () => "unpacked";
    const result = await ops.unpack(fixture);
    assert.strictEqual(result, "unpacked");
  });

  test("ops.voidOp returns undefined", () => {
    assert.strictEqual(ops.voidOp(123), undefined);
    assert.strictEqual(ops.voidOp("hello"), undefined);
    assert.strictEqual(ops.voidOp(null), undefined);
  });
});

function errorFn() {
  throw new Error("This should not be called");
}

function falseFn() {
  return false;
}

function trueFn() {
  return true;
}
