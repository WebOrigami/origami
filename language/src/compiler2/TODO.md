# Standard JavaScript Expression Support TODO

This document lists standard JavaScript features present in the original `origami.pegjs` grammar that are not yet implemented in the new `origami2.pegjs` grammar.

## Operators

### Binary Operators

- Equality: `===`, `!==`, `==`, `!=`
- Relational: `<`, `>`, `<=`, `>=`, `in`, `instanceof`
- Logical: `&&`, `||` (already in original)
- Nullish coalescing: `??`
- Bitwise: `&`, `|`, `^`, `<<`, `>>`
- Modulo: `%`

### Unary Operators
- Logical NOT: `!`
- Bitwise NOT: `~`
- `typeof`
- `void`
- `delete`

## Literals

### Numeric Literals
- Hexadecimal: `0x...`
- Octal: `0o...`
- Binary: `0b...`
- BigInt: `123n`
- Numeric separators: `1_000_000`

### String Literals

- Single-quoted strings: `'...'`
- Double-quoted strings: `"..."`
- Template literals/backticks: `` `...` ``
- String escape sequences: `\n`, `\t`, `\"`, etc.

### Other Literals

- Boolean: `true`, `false`
- Null: `null`
- Undefined: `undefined`
- Regular expressions: `/pattern/flags`

## Complex Expressions

### Grouping & Precedence

- Parenthesized expressions: `(expr)` (partially done in PrimaryExpression)

### Member Access

- Dot notation: `obj.prop`
- Bracket notation: `obj[prop]`
- Optional chaining: `obj?.prop`, `obj?.[prop]`, `obj?.method()`

### Function Calls

- Direct calls: `fn(arg1, arg2)`
- Chained calls: `fn(x)(y)(z)`
- Method calls: `obj.method()`
- Constructor calls: `new Class()`
- Constructor without args: `new Class`

### Conditional (Ternary) Operator

- `condition ? trueExpr : falseExpr`

### Array & Object Literals

- Array literals: `[1, 2, 3]`
- Sparse arrays: `[1, , 3]`
- Object literals: `{a: 1, b: 2}`
- Shorthand properties: `{a, b}` (when `a` and `b` are variables)
- Computed properties: `{[expr]: value}`
- Getters/setters: `get prop() {}`, `set prop(v) {}`
- Spread in arrays: `[...arr]`
- Rest in objects: `{...obj}`

### Destructuring

- Array destructuring: `[a, b] = arr`
- Object destructuring: `{x, y} = obj`
- Nested destructuring: `{a: {b}} = obj`
- With defaults: `{x = 10} = obj`

### Arrow Functions

- Single parameter: `x => expr`
- Multiple parameters: `(x, y) => expr`
- Block body: `(x) => { statements }`
- Implicit return: `x => x + 1`

### Comments

- Single-line comments: `// comment`
- Multi-line comments: `/* comment */`

## Operator Precedence

Establish and test proper precedence order for all operators

## Whitespace & Syntax

- Handle optional whitespace correctly around operators
- Support newlines in appropriate places
- Proper handling of semicolons (if needed)

## Error Handling

- Proper error messages for malformed expressions
- Clear indication of unexpected tokens
