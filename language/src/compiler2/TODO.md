# Standard JavaScript Expression Support TODO

This document lists standard JavaScript features present in the original `origami.pegjs` grammar that are not yet implemented in the new `origami2.pegjs` grammar.

## Operators

## Await

- Origami treats the `await` keyword as optional: `await <expr>` is equivalent to `<expr>`.

## Literals

### String Literals

- Template literals/backticks: `` `...` ``

## Complex Expressions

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
- Implicit return: `x => x + 1`
