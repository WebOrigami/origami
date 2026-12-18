import { getParent } from "@weborigami/async-tree";
import * as compile from "../compiler2/compile2.js";
import coreGlobals from "../project/coreGlobals.js";
import getGlobalsForTree from "../project/getGlobalsForTree.js";
import getSource from "./getSource.js";
import processOrigamiExport from "./processOrigamiExport.js";

/**
 * An Origami expression file
 *
 * Unpacking an Origami file returns the result of evaluating the expression.
 */
export default {
  mediaType: "text/plain",

  /** @type {import("@weborigami/async-tree").UnpackFunction} */
  async unpack(packed, options = {}) {
    const parent = getParent(packed, options);
    const source = getSource(packed, options);

    // Compile the source code as an Origami program
    const compiler = options.compiler ?? compile.program;
    const globals =
      options.globals ?? getGlobalsForTree(parent) ?? (await coreGlobals());
    const fn = compiler(source, {
      globals,
      mode: "program",
      parent,
    });

    // Evaluate the program
    let result = await fn();

    result = processOrigamiExport(result, source, parent);

    return result;
  },
};
