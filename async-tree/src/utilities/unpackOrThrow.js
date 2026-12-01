import TraverseError from "../TraverseError.js";
import isPacked from "./isPacked.js";
import isUnpackable from "./isUnpackable.js";

export default async function unpackOrThrow(
  value,
  maplike,
  lastValue,
  keys,
  position,
) {
  if (isUnpackable(value)) {
    return await value.unpack();
  }

  const message =
    value === undefined
      ? "A path tried to unpack a value that doesn't exist."
      : isPacked(value)
        ? "A path tried to unpack data but there's no unpack function."
        : "A path tried to unpack data that's already unpacked.";
  throw new TraverseError(message, {
    head: maplike,
    lastValue: value ?? lastValue,
    keys,
    position,
  });
}
