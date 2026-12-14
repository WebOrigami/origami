/**
 * @typedef {import("../../index.ts").AnnotatedCode} AnnotatedCode
 * @typedef {import("@weborigami/async-tree").Maplike} Maplike
 * @typedef {import("@weborigami/async-tree").PlainObject} PlainObject
 * @typedef {import("@weborigami/async-tree").SyncOrAsyncMap} SyncOrAsyncMap
 */

import {
  getParent,
  isUnpackable,
  pathFromKeys,
  setParent,
  trailingSlash,
  Tree,
} from "@weborigami/async-tree";
import os from "node:os";
import systemCache from "../cache/systemCache.js";
import SystemCacheMap from "../cache/SystemCacheMap.js";
import execute from "./execute.js";
import executionContext from "./executionContext.js";
import expressionObject from "./expressionObject.js";
import mergeTrees from "./mergeTrees.js";
import OrigamiFileMap from "./OrigamiFileMap.js";
import ScopeMap from "./ScopeMap.js";
import { codeSymbol, noCacheSymbol } from "./symbols.js";
import traversePath from "./traversePath.js";

function addOpLabel(op, label) {
  Object.defineProperty(op, "toString", {
    value: () => label,
    enumerable: false,
  });
}

export function addition(a, b) {
  return a + b;
}
addOpLabel(addition, "«ops.addition»");

/**
 * Flatten the arguments and then apply the function.
 * This is used to handle spreads in function calls.
 */
export async function apply(fn, args) {
  // TODO: This is starting to recapitulate much of execute()
  if (isUnpackable(fn)) {
    fn = await fn.unpack();
  }
  const result =
    fn instanceof Function
      ? await fn(...args) // Invoke the function
      : await Tree.traverseOrThrow(fn, ...args); // Traverse the map.
  return result;
}
addOpLabel(apply, "«ops.apply»");

/**
 * Construct an array.
 *
 * @param {any[]} items
 */
export async function array(...items) {
  return items;
}
addOpLabel(array, "«ops.array»");

export function bitwiseAnd(a, b) {
  return a & b;
}
addOpLabel(bitwiseAnd, "«ops.bitwiseAnd»");

export function bitwiseNot(a) {
  return ~a;
}
addOpLabel(bitwiseNot, "«ops.bitwiseNot»");

export function bitwiseOr(a, b) {
  return a | b;
}
addOpLabel(bitwiseOr, "«ops.bitwiseOr»");

export function bitwiseXor(a, b) {
  return a ^ b;
}
addOpLabel(bitwiseXor, "«ops.bitwiseXor»");

/**
 * JavaScript comma operator, returns the last argument.
 *
 * @param  {...AnnotatedCode} args
 */
export async function comma(...args) {
  let result;
  const context = executionContext.getStore();
  for (const code of args) {
    result = await execute({ ...context, code });
  }
  return result;
}
addOpLabel(comma, "«ops.comma»");
comma.unevaluatedArgs = true;

export async function conditional(condition, truthy, falsy) {
  const value = condition ? truthy : falsy;
  return value instanceof Function ? await value() : value;
}

export async function construct(constructor, ...args) {
  if (isUnpackable(constructor)) {
    constructor = await constructor.unpack();
  }
  return Reflect.construct(constructor, args);
}
addOpLabel(construct, "«ops.construct»");

/**
 * Return the deep text of the arguments
 *
 * @param {any[]} args
 */
export async function deepText(...args) {
  return Tree.deepText(args);
}
addOpLabel(deepText, "«ops.deepText»");

/**
 * Default value for a parameter: if the value is defined, return that;
 * otherwise, return the result of invoking the initializer.
 */
export async function defaultValue(value, initializer) {
  if (value !== undefined) {
    return value;
  }
  return initializer instanceof Function ? await initializer() : initializer;
}
addOpLabel(defaultValue, "«ops.defaultValue»");

export function division(a, b) {
  return a / b;
}
addOpLabel(division, "«ops.division»");

export function equal(a, b) {
  return a == b;
}
addOpLabel(equal, "«ops.equal»");

export function exponentiation(a, b) {
  return a ** b;
}
addOpLabel(exponentiation, "«ops.exponentiation»");

/**
 * Cache and return a new file map for the given path.
 *
 * The path will always be some form of absolutely-determined path: home
 * directory, root path, drive letter, UNC path.
 *
 * @param {string} path
 */
export async function files(path) {
  // Absolutely-determined paths are the same for all project source files, so
  // the file path is the cache path.
  const result = await systemCache.getOrInsertComputedAsync(path, async () => {
    const tree = new OrigamiFileMap(path);
    await tree.initializeGlobals();
    // We cache this file map to avoid initializing globals each time
    tree[noCacheSymbol] = false;
    return tree;
  });
  // Now that file map is in cache, mark as no cache so children aren't cached
  result[noCacheSymbol] = true;
  return result;
}
addOpLabel(files, "«ops.files»");

/**
 * Flatten the values of the given trees by one level.
 *
 * @param {...any} args
 */
export async function flat(...args) {
  // Unpack packed arguments so they can be flattened
  const unpacked = args.map((arg) => (isUnpackable(arg) ? arg.unpack() : arg));
  return Tree.flat(unpacked);
}
addOpLabel(flat, "«ops.flat»");

/**
 * This op is only used during parsing. It signals to ops.object that the
 * "arguments" of the expression should be used to define a property getter.
 */
export const getter = new String("«ops.getter»");

export function greaterThan(a, b) {
  return a > b;
}
addOpLabel(greaterThan, "«ops.greaterThan»");

export function greaterThanOrEqual(a, b) {
  return a >= b;
}
addOpLabel(greaterThanOrEqual, "«ops.greaterThanOrEqual»");

/**
 * Files tree for the user's home directory.
 */
export async function homeDirectory() {
  const result = await systemCache.getOrInsertComputedAsync("~", async () => {
    const tree = new OrigamiFileMap(os.homedir());
    await tree.initializeGlobals();
    // We cache this file map to avoid initializing globals each time
    tree[noCacheSymbol] = false;
    return tree;
  });
  // Now that file map is in cache, mark as no cache so children aren't cached
  result[noCacheSymbol] = true;
  return result;
}
addOpLabel(homeDirectory, "«ops.homeDirectory»");

export function inOperator(a, b) {
  return a in b;
}
addOpLabel(inOperator, "«ops.inOperator»");

/**
 * Given the tree currently be using as the context for the runtime, walk up the
 * parent chain `depth` levels and return that tree.
 *
 * @param {number} depth
 */
export async function inherited(depth) {
  const context = executionContext.getStore();
  let current = context.object;
  for (let i = 0; i < depth; i++) {
    if (!current) {
      throw new ReferenceError(
        `Origami internal error: Can't find context object`,
      );
    }
    current = getParent(current);
  }
  return current;
}
addOpLabel(inherited, "«ops.inherited»");

export function instanceOf(a, b) {
  return a instanceof b;
}
addOpLabel(instanceOf, "«ops.instanceOf»");

/**
 * Return a function that will invoke the given code.
 *
 * @param {string[]} parameters
 * @param {AnnotatedCode} code
 */
export function lambda(length, parameters, code) {
  const context = executionContext.getStore();
  const stack = context.stack ?? [];

  async function invoke(...args) {
    let newContext = { ...context, code };
    if (parameters.length > 0) {
      // Create a stack frame for the parameters. Add the arguments as an
      // interim stack frame.
      const interimStack = stack.slice();
      interimStack.push(args);
      const paramState = { ...context, stack: interimStack };
      const frame = await expressionObject(null, parameters, paramState);
      // Record which code this stack frame is associated with
      Object.defineProperty(frame, codeSymbol, {
        value: code,
        enumerable: false,
      });
      const newStack = stack.slice();
      newStack.push(frame);
      newContext.stack = newStack;
    }

    const result = await execute(newContext);
    return result;
  }

  // Retain a reference to the original code for debugging, and so that
  // functions can be compared by their code.
  invoke.code = code;

  // We set the `length` property on the function so that Tree.traverseOrThrow()
  // will correctly identify how many parameters it wants. This is unorthodox
  // but doesn't appear to affect other behavior.
  Object.defineProperty(invoke, "length", {
    value: length,
  });

  return invoke;
}
addOpLabel(lambda, "«ops.lambda»");
lambda.unevaluatedArgs = true;

export function lessThan(a, b) {
  return a < b;
}
addOpLabel(lessThan, "«ops.lessThan»");

export function lessThanOrEqual(a, b) {
  return a <= b;
}
addOpLabel(lessThanOrEqual, "«ops.lessThanOrEqual»");

/**
 * Return a primitive value
 *
 * This op is optimized away during compilation, with the exception of array
 * literals.
 */
export async function literal(value) {
  if (value instanceof Array) {
    // Strip code properties like `source`
    return [...value];
  } else {
    return value;
  }
}
addOpLabel(literal, "«ops.literal»");
literal.unevaluatedArgs = true;

/**
 * Logical AND operator
 */
export async function logicalAnd(head, ...tail) {
  if (!head) {
    return head;
  }
  // Evaluate the tail arguments in order, short-circuiting if any are falsy.
  let lastValue;
  for (const arg of tail) {
    lastValue = arg instanceof Function ? await arg() : arg;
    if (!lastValue) {
      return lastValue;
    }
  }

  // Return the last value (not `true`)
  return lastValue;
}
addOpLabel(logicalAnd, "«ops.logicalAnd»");

/**
 * Logical NOT operator
 */
export async function logicalNot(value) {
  return !value;
}
addOpLabel(logicalNot, "«ops.logicalNot»");

/**
 * Logical OR operator
 */
export async function logicalOr(head, ...tail) {
  if (head) {
    return head;
  }

  // Evaluate the tail arguments in order, short-circuiting if any are truthy.
  let lastValue;
  for (const arg of tail) {
    lastValue = arg instanceof Function ? await arg() : arg;
    if (lastValue) {
      return lastValue;
    }
  }

  return lastValue;
}
addOpLabel(logicalOr, "«ops.logicalOr»");

/**
 * Merge the given trees. If they are all plain objects, return a plain object.
 *
 * @param {any[]} trees
 */
export async function merge(...trees) {
  return mergeTrees(...trees);
}
addOpLabel(merge, "«ops.merge»");

export function multiplication(a, b) {
  return a * b;
}
addOpLabel(multiplication, "«ops.multiplication»");

export function notEqual(a, b) {
  return a != b;
}
addOpLabel(notEqual, "«ops.notEqual»");

export function notStrictEqual(a, b) {
  return a !== b;
}
addOpLabel(notStrictEqual, "«ops.notStrictEqual»");

/**
 * Nullish coalescing operator
 */
export async function nullishCoalescing(head, ...tail) {
  if (head != null) {
    return head;
  }

  let lastValue;
  for (const arg of tail) {
    lastValue = arg instanceof Function ? await arg() : arg;
    if (lastValue != null) {
      return lastValue;
    }
  }

  return lastValue;
}
addOpLabel(nullishCoalescing, "«ops.nullishCoalescing»");

/**
 * Construct an object. The keys will be the same as the given `obj`
 * parameter's, and the values will be the results of evaluating the
 * corresponding code values in `obj`.
 *
 * @param {string} cachePath
 * @param {any[]} entries
 */
export async function object(cachePath, ...entries) {
  const context = executionContext.getStore();
  return expressionObject(cachePath, entries, context);
}
addOpLabel(object, "«ops.object»");
object.unevaluatedArgs = true;

/**
 * Create an object for a rest parameter by creating a copy of the source object
 * that excludes the specified keys.
 *
 * @param {any} source
 * @param {string[]} excludeKeys
 */
export async function paramRest(source, excludeKeys) {
  const result = {};
  for (const [key, value] of Object.entries(source)) {
    if (!excludeKeys.includes(key)) {
      result[key] = value; // might be a promise
    }
  }
  await Promise.all(Object.values(result));
  return result;
}
addOpLabel(paramRest, "«ops.paramRest");

/**
 * Return the stack frame that's `depth` levels up the stack.
 *
 * @param {number} depth
 */
export async function params(depth) {
  const context = executionContext.getStore();
  const stack = context.stack ?? [];
  return stack[stack.length - 1 - depth];
}
addOpLabel(params, "«ops.params»");

export function path(map, ...keys) {
  return traversePath(map, ...keys);
}
addOpLabel(path, "«ops.path»");

/**
 * If the value is null or undefined, return undefined; otherwise, invoke the
 * given function with the value.
 *
 * @param {any} value
 * @param {Function} fn
 */
export function optional(value, fn) {
  if (value == null) {
    return undefined;
  }
  return fn(value);
}
addOpLabel(optional, "«ops.optional»");

/**
 * Return the indicated property
 *
 * @param {any} object
 * @param {string} key
 */
export async function property(object, key) {
  if (object == null) {
    /** @type {any} */
    const error = new ReferenceError(
      "Tried to get a property of something that doesn't exist.",
    );
    error.position = 1; // position of the bad argument
    throw error;
  }

  if (isUnpackable(object)) {
    object = await object.unpack();
  }
  if (typeof object === "string") {
    object = new String(object);
  } else if (typeof object === "number") {
    object = new Number(object);
  }

  if (key in object) {
    // Object defines the property, get it
    let value = object[key];
    // Is value an instance method? Copied from ObjectMap.
    const isInstanceMethod =
      value instanceof Function && !Object.hasOwn(object, key);
    if (isInstanceMethod) {
      // Bind it to the object
      value = value.bind(object);
    }
    return value;
  }

  // Handle as tree traversal
  return Tree.traverseOrThrow(object, key);
}
addOpLabel(property, "«ops.property»");

export function remainder(a, b) {
  return a % b;
}
addOpLabel(remainder, "«ops.remainder»");

/**
 * Overwrite the value's parent with the parent from the state.
 */
export async function reparent(value) {
  const parent = executionContext.getStore().parent;
  setParent(value, parent, true);
  return value;
}
addOpLabel(reparent, "«ops.reparent»");

/**
 * Files tree for the filesystem root.
 */
export async function rootDirectory(...keys) {
  const tree = new OrigamiFileMap("/");
  await tree.initializeGlobals();
  return keys.length > 0 ? Tree.traverse(tree, ...keys) : tree;
}
addOpLabel(rootDirectory, "«ops.rootDirectory»");

/**
 * Find the indicated key in the current scope and caches the result.
 *
 * @param {string} baseCachePath
 * @param {string} key
 */
export async function scope(baseCachePath, key) {
  const parent = executionContext.getStore().parent;
  if (!parent) {
    return undefined;
  }
  const scopeMap = new ScopeMap(parent);
  const cachePath = SystemCacheMap.joinPath(baseCachePath, key);
  const result = await systemCache.getOrInsertComputedAsync(
    cachePath,
    async () => {
      let value = scopeMap.get(key);
      if (trailingSlash.has(key)) {
        if (value === undefined) {
          // Create expected directory
          const folderPath = pathFromKeys([parent.path, key]);
          value = new OrigamiFileMap(folderPath);
          value.parent = parent;
        } else if (isUnpackable(value)) {
          value = await value.unpack();
        }
      }
      return value;
    },
  );
  return result;
}
addOpLabel(scope, "«ops.scope»");

export function shiftLeft(a, b) {
  return a << b;
}
addOpLabel(shiftLeft, "«ops.shiftLeft»");

export function shiftRightSigned(a, b) {
  return a >> b;
}
addOpLabel(shiftRightSigned, "«ops.shiftRightSigned»");

export function shiftRightUnsigned(a, b) {
  return a >>> b;
}
addOpLabel(shiftRightUnsigned, "«ops.shiftRightUnsigned»");

export function strictEqual(a, b) {
  return a === b;
}
addOpLabel(strictEqual, "«ops.strictEqual»");

export function subtraction(a, b) {
  return a - b;
}
addOpLabel(subtraction, "«ops.subtraction»");

/**
 * Apply the tree indent tagged template function.
 */
export async function templateIndent(strings, ...values) {
  return Tree.indent(strings, ...values);
}
addOpLabel(templateIndent, "«ops.templateIndent»");

/**
 * Apply the tree tagged template function.
 */
export async function templateText(strings, ...values) {
  return Tree.text(strings, ...values);
}
addOpLabel(templateText, "«ops.templateText»");

/**
 * Emulate the JavaScript `typeof` operator
 *
 * Note the name is `typeOf` (uppercase "O"), as `typeof` is a reserved word
 *
 * @param {any} value
 */
export function typeOf(value) {
  return typeof value;
}
addOpLabel(typeOf, "«ops.typeOf»");

export function unaryMinus(a) {
  return -a;
}
addOpLabel(unaryMinus, "«ops.unaryMinus»");

export function unaryPlus(a) {
  return +a;
}
addOpLabel(unaryPlus, "«ops.unaryPlus»");

/**
 * If the value is packed but has an unpack method, call it and return that as
 * the result; otherwise, return the value as is.
 *
 * @param {any} value
 */
export async function unpack(value) {
  return isUnpackable(value) ? value.unpack() : value;
}
addOpLabel(unpack, "«ops.unpack»");

/**
 * Emulate JavaScript's rarely-used `void` operator
 *
 * @param {any} value
 */
export function voidOp(value) {
  return undefined;
}
addOpLabel(voidOp, "«ops.voidOp»");
