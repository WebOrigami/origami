import { toString } from "@weborigami/async-tree";
import { compile, coreGlobals } from "@weborigami/language";

/**
 *
 * @param {import("@weborigami/async-tree").Stringlike} input
 */
export default async function code(input) {
  if (input === undefined) {
    return undefined;
  }
  const text = toString(input);
  const globals = await coreGlobals();
  const fn = compile.program(text, { globals });
  return functionNames(fn.code);
}
code.unpackArgs = true;

function functionNames(code) {
  if (!Array.isArray(code)) {
    return code;
  }
  let [head, ...tail] = code;
  if (typeof head === "function") {
    const text = head.toString();
    if (text.startsWith("«ops.")) {
      head = text;
    } else {
      head = head.name;
    }
  } else {
    head = functionNames(head);
  }
  return [head, ...tail.map(functionNames)];
}
code.unpackArgs = false;
