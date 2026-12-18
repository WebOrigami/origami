## Paths

- Angle bracket paths with any characters: `<file name with spaces>`
- Windows paths: `.\\relative\\path`, `C:\\Users\\path`, `\\\\server\\share\\path`

## File and URL as Expressions

- URL as expression fetches the resource: `https://example.com/data.json`
- Use relevant spec to define scheme

## Object Literal Enhancements

- Shorthand with path: `{ path/to/file.txt }` → `{ file.txt: path/to/file.txt }`
- Optional trailing slashes on keys for readability: `{ pages/: Tree.map(...) }`
- Property getter syntax with `=`: `{ index.html = createPage() }`
- Properties in parentheses are not enumerable: `{ (computed): value }`
  - Not included in `Object.keys()` or enumeration

### Local Property References

- Object properties can reference other properties in the same object by name
- Example: `{ a: 1, b: a }` where `b` gets the value of `a`
- Avoids recursive self-references (references look up the scope chain)
- Special handling for spreads

## Template documents

- front matter
- backticks

## Miscellaneous

- Computed properties require comma before them

## Shell mode

- Spacing rules
- Shorthand functions
- Guillemet strings
