# Origami Expression Dialect TODO

This document lists Origami-specific language features that extend or modify standard JavaScript syntax, organized for implementation in the new `origami2.pegjs` grammar and corresponding code generator.

## File and Path Features

### Paths

- Path expressions: `a/b/c` as an alternative to `a['b']['c']`
- Trailing slashes to denote folders: `folder/`, `posts/`
- Angle bracket paths with any characters: `<file name with spaces>`
- Relative paths: `./relative/path`, `../parent/path`
- Absolute paths: `</absolute/path>` (angle brackets required on Windows)
- Windows paths: `.\\relative\\path`, `C:\\Users\\path`, `\\\\server\\share\\path`
- Home directory paths: `<~/folder>`

### File and URL as Expressions

- File path as expression reads the file: `data.json`
- URL as expression fetches the resource: `https://example.com/data.json`
- Parenthesized file/URL for property access and auto-parsing: `(data.json).name`

### Identifiers with Special Characters

- Identifiers can include `.`, `@`, `~` anywhere
- Identifiers can include `!`, `%`, `&`, `*`, `+`, `-`, `^`, `|` after first position
- Allows natural reference to file names like: `index.md`, `404.html`, `my-picture`, `package-lock.json`

## Object Literal Enhancements

### Property Shortcuts

- Shorthand property: `{ README.md }` → `{ README.md: README.md }`
- Shorthand with path: `{ path/to/file.txt }` → `{ file.txt: path/to/file.txt }`
- File names as keys without quotes: `{ index.html: "content" }`

### Property Getters (Lazy Evaluation)

- Property getter syntax with `=`: `{ index.html = createPage() }`
  - Defers evaluation until property is accessed
  - Caches the value after first access
  - Roughly equivalent to JavaScript getter with memoization

### Non-enumerable Properties

- Properties in parentheses: `{ (computed): value }`
  - Not included in `Object.keys()` or enumeration
- Use for intermediate values referenced by other properties

### Local Property References

- Object properties can reference other properties in the same object by name
- Example: `{ a: 1, b: a }` where `b` gets the value of `a`
- Avoids recursive self-references (references look up the scope chain)
- Special handling for spreads

### Keys with Trailing Slashes

- Optional trailing slashes on keys for readability: `{ pages/: Tree.map(...) }`
- Signals that the value is a traversable tree/folder

### Separator Flexibility

- Separators can be commas, newlines, or both
- Computed properties require comma before them

## Pipe Operator

- Pipe operator: `a → b → c` or `a -> b -> c`
- Equivalent to: `c(b(a))`
- Passes value left-to-right for function application
- Useful for avoiding deeply nested function calls
- Can be combined with arrow functions for multi-argument cases

## Operator Spacing Requirements

- Spaces required around binary operators: `a + b`, `a / b` (not `a+b`, `a/b`)
- Without spaces, operators are treated as identifier characters: `package-lock.json`
- Unary operators don't require spaces: `-x`, `!y`, `~z`

## Implicit Async/Await

- `await` keyword is accepted but has no effect (always awaited)
- `async` keyword is accepted but has no effect

## Implicit Object Return

- Arrow functions can directly return objects without parentheses: `() => { a: 1 }`
  - Equivalent to `() => ({ a: 1 })`
