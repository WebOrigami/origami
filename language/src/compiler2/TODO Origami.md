## Paths

- Angle bracket paths with any characters: `<file name with spaces>`
- Windows paths: `.\\relative\\path`, `C:\\Users\\path`, `\\\\server\\share\\path`

## File and URL as Expressions

- URL as expression fetches the resource: `https://example.com/data.json`
- Use relevant spec to define scheme

## Object Literal Enhancements

- Shorthand with path: `{ path/to/file.txt }` → `{ file.txt: path/to/file.txt }`
- Property getter syntax with `=`: `{ index.html = createPage() }`
- Properties in parentheses are not enumerable: `{ (computed): value }`
- Special handling for spreads to create ops.merge

## Template documents

- front matter
- backticks

## Miscellaneous

- Computed properties require comma before them

## Shell mode

- Spacing rules
- Shorthand functions
- Guillemet strings
