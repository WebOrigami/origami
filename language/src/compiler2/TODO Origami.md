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

## Template documents

- front matter
- backticks

## Miscellaneous

- Single arrow →
- Double arrow ⇒

## Shell mode

- Implicit parentheses function calls
- Spacing rules
- Shorthand functions
- Guillemet strings
