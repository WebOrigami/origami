import { createExpressionFunction } from "../runtime/expressionFunction.js";
import gen from "./gen.js";
import { parse as parse2 } from "./parse2.js";

// For caching while evaluating expressions with no identified source file
// let count = 0;

/**
 * Compile the given Origami source code into a JavaScript function.
 *
 * @typedef {import("../../index.ts").Source} Source
 * @param {Source|string} source
 * @param {any} options
 */
function compile2(source, options) {
  const { front, startRule } = options;
  const globals = options.globals ?? {};
  const mode = options.mode ?? "program";
  const parent = options.parent ?? null;

  if (typeof source === "string") {
    source = { text: source };
  }

  // Parse the code
  const ast = parse2(source.text, {
    front,
    grammarSource: source,
    mode,
    startRule,
  });

  // // Select a path the code will use for caching
  // const cachePath = source.cachePath ?? `_compile${count++}`;

  // // Optimize the code
  // const optimized = optimize(code, {
  //   cachePath,
  //   globals,
  // });

  const code = gen(ast, { globals });

  // Create a function that executes the code.
  const fn = createExpressionFunction({ code, globals, parent });
  return fn;
}

export function expression(source, options = {}) {
  return compile2(source, {
    ...options,
    startRule: "Expression",
  });
}

// export function program(source, options = {}) {
//   return compile2(source, {
//     ...options,
//     startRule: "program",
//   });
// }

// export function templateDocument(source, options = {}) {
//   return compile2(source, {
//     ...options,
//     startRule: "templateDocument",
//   });
// }
