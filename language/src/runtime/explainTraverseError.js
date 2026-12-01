import {
  extension,
  isPacked,
  pathFromKeys,
  trailingSlash,
  TraverseError,
  Tree,
} from "@weborigami/async-tree";
import { reconstructTraversalKeys } from "./errors.js";
import { ops } from "./internal.js";
import { typos } from "./typos.js";

/**
 * Try to provide a more helpful message for a TraverseError by analyzing the
 * code and suggesting possible typos.
 *
 * @param {TraverseError} error
 */
export default async function explainTraverseError(code, error) {
  const { lastValue, keys, position } = error;
  if (lastValue === undefined || keys === undefined || position === undefined) {
    // Don't have sufficient information; shouldn't happen
    return null;
  }

  // Try to identify the key that caused the error
  const reconstructedKeys = reconstructTraversalKeys(code);
  if (reconstructedKeys === null) {
    // Shouldn't happen
    return null;
  }

  // Figure out the position of the key that caused the error
  const [op] = code;
  const keyPosition = op === ops.path ? position - 1 : position;

  let problemKey = reconstructedKeys[keyPosition];
  const path = pathFromKeys(reconstructedKeys);
  let message = `Tried to traverse path:  ${path}\nStopped unexpectedly at: ${problemKey}`;

  const key = trailingSlash.remove(problemKey);

  if (
    error.message === "A path tried to unpack data that's already unpacked."
  ) {
    // Key ends in a slash but value isn't packed
    message += `\nYou can drop the trailing slash and just use: ${key}`;
  } else if (isPacked(lastValue) && typeof lastValue.unpack !== "function") {
    // Missing an extension handler
    const ext = extension.extname(key);
    if (ext) {
      message += `\nThe value couldn't be unpacked because no file extension handler is registered for "${ext}".`;
    }
  } else {
    // Compare the requested key with the available keys
    const lastValueKeys = await Tree.keys(lastValue);
    const normalizedKeys = lastValueKeys.map(trailingSlash.remove);

    const keyAsNumber = Number(key);
    if (reconstructedKeys && !isNaN(keyAsNumber)) {
      // See if the string version of the key is present
      if (lastValueKeys.includes(keyAsNumber)) {
        const suggestedKeys = reconstructedKeys?.slice(0);
        suggestedKeys[keyPosition] = `(${keyAsNumber})`;
        const suggestedPath = pathFromKeys(suggestedKeys);
        message += `\nSlash-separated keys are searched as strings. Here there's no string "${key}" key, but there is a number ${keyAsNumber} key.
To get the value for that number key, use parentheses: ${suggestedPath}`;
      }
    } else {
      // Suggest typos
      const possibleTypos = typos(key, normalizedKeys);
      if (possibleTypos.length > 0) {
        message += "\nPerhaps you intended";
        if (possibleTypos.length > 1) {
          message += " one of these";
        }
        message += ": ";

        const withLeadingSlashes =
          position > 1 ? possibleTypos.map(trailingSlash.add) : possibleTypos;
        message += withLeadingSlashes.join(", ");
      }
    }
  }

  return message;
}
