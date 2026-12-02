import { executionContext, OrigamiFileMap } from "@weborigami/language";
import assert from "node:assert";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import files from "../../src/origami/files.js";

// Get the fixture directory path relative to this module
const fixturePath = path.join(
  fileURLToPath(import.meta.url),
  "..",
  "fixtures",
  "files",
);
const fixtures = new OrigamiFileMap(fixturePath);
await fixtures.initializeGlobals();

// Construct a sufficient execution context for files:
const context = { parent: fixtures };

describe("files", () => {
  test("returns a file", async () => {
    const buffer = await executionContext.run(
      context,
      async () => await files(fixtures.path, "folder/ReadMe.md"),
    );
    const text = new TextDecoder().decode(buffer);
    assert.equal(text, "Hello");
  });
});
