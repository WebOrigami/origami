import { scope, trailingSlash } from "@weborigami/async-tree";
import {
  executionContext,
  OrigamiFileMap,
  traversePath,
} from "@weborigami/language";
import os from "node:os";

/**
 * Return the file or directory indicated by the given path of keys.
 *
 * @param {string[]} keys
 */
export default async function files(...keys) {
  // Expand any keys that contain slashes into separate keys. Preserve
  // leading slashes to keep UNC server name intact.
  keys = splitKeysWithSlashes(keys);
  const headKey = keys.shift();
  if (headKey === undefined) {
    throw new Error("Origami.files: no path provided");
  }

  let head;
  if (headKey.startsWith("/")) {
    // Absolute path
    head = new OrigamiFileMap(headKey);
  } else if (trailingSlash.remove(headKey) === "~") {
    // Home directory
    head = new OrigamiFileMap(os.homedir());
  } else if (/^[a-zA-Z]:\//.test(headKey)) {
    // Windows drive letter
    head = new OrigamiFileMap(headKey);
  } else {
    const parent = executionContext.getStore().parent;
    const parentScope = scope(parent);
    head = await parentScope.get(headKey);
  }
  await head.initializeGlobals();
  return await traversePath(head, ...keys);
}

// Expand any keys that contain slashes into separate keys. Preserve leading
// slashes to keep UNC server name intact.
function splitKeysWithSlashes(keys) {
  return keys.flatMap((key) => key.match(/\/*[^/]+(\/|$)/g) ?? key);
}
