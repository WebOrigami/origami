import {
  FileMap,
  trailingSlash,
  TraverseError,
  Tree,
  unpackOrThrow,
} from "@weborigami/async-tree";
import path from "node:path";
import OrigamiFileMap from "../runtime/OrigamiFileMap.js";
import executionContext from "../runtime/executionContext.js";

/**
 * Return the file or directory indicated by the given path of keys.
 *
 * @typedef {import("@weborigami/async-tree").SyncOrAsyncMap} SyncOrAsyncMap
 *
 * @param {SyncOrAsyncMap} map
 * @param {string[]} keys
 */
export default async function traversePath(map, ...keys) {
  if (!Tree.isMap(map)) {
    // Handle with regular traversal
    return Tree.traverseOrThrow(map, ...keys);
  }

  // Expand any keys that contain slashes into separate keys. Preserve
  // leading slashes to keep UNC server name intact.
  keys = splitKeysWithSlashes(keys);

  let parent = executionContext.getStore()?.parent;
  if (!parent) {
    throw new Error("files: No parent context available.");
  }

  // For error reporting
  let lastValue;

  let key;
  let position = 0;

  /** @type {any} */
  let value = map;
  while (position < keys.length) {
    if (value == null) {
      throw new TraverseError("A path hit a null or undefined value.", {
        lastValue,
        keys,
        position,
      });
    }

    key = keys[position];
    position++;

    lastValue = value;
    value = await value.get(key);
    if (value instanceof FileMap) {
      parent = value;
    } else if (value && position < keys.length) {
      // Hit a file, traverse into it with remaining keys
      const remainingKeys = keys.slice(position);
      return Tree.traverseOrThrow(value, ...remainingKeys);
    } else if (
      value === undefined &&
      trailingSlash.has(keys.at(-1)) &&
      parent instanceof FileMap
    ) {
      // We tried to find a folder that doesn't exist yet. The last argument has
      // a slash, so create map for the not-yet-existing directory.
      const result = mapForNewDirectory(parent, keys);
      return result;
    }
  }

  // If last key ended in a slash and value is unpackable, unpack it.
  if (key && trailingSlash.has(key) && !Tree.isMaplike(value)) {
    // Add a 1 to position since function's first argument is the map
    value = await unpackOrThrow(value, map, lastValue, keys, position + 1);
  }

  return value;
}

function mapForNewDirectory(parent, keys) {
  let current = parent;
  for (const key of keys) {
    current = mapForNewChild(current, key);
  }
  return current;
}

function mapForNewChild(parent, key) {
  const dirPath = path.join(parent.path, key);
  const result = new OrigamiFileMap(dirPath);
  result.parent = parent;
  return result;
}

// Expand any keys that contain slashes into separate keys. Preserve leading
// slashes to keep UNC server name intact.
function splitKeysWithSlashes(keys) {
  return keys.flatMap((key) => key.match(/\/*[^/]+(\/|$)/g) ?? key);
}
