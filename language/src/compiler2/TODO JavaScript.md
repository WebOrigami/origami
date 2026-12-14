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

- Optional chaining: `obj?.prop`, `obj?.[prop]`, `obj?.method()`

### Function Calls

- Optional function calls: `func?.(args)`
- Constructor calls: `new Class()`
- Constructor without args: `new Class`
- Argument spreads: `fn(...a, b, ...c)`

### Array & Object Literals

- Object literals: `{a: 1, b: 2}`
- Shorthand properties: `{a, b}` (when `a` and `b` are variables)
- Computed properties: `{[expr]: value}`
- Spread in arrays: `[...arr]`
- Rest in objects: `{...obj}`

## Arrow Functions

- Single parameter without parens: `x => expr`
- Default parameters: `(x = 1) => expr`
- Rest parameters

### Parameter destructuring

In Origami these are only available in arrow function parameters:

- Array destructuring: `[a, b]`
- Array destructuring with rest: `[head, ...tail]`
- Object destructuring: `{x, y}`
- Nested destructuring: `{a: {b}}`

## Unsupported JavaScript Features

Origami intentionally does **not** support:

- Statements and control flow: `if`, `for`, `while`, `do`, `switch`, `try`, etc.
- Variable/constant declarations: `var`, `let`, `const`
- Function declarations: `function` keyword
- Class definitions: `class`, `extends`, `super`
- Generators: `function*`, `yield`
- Side-effect operators: `++`, `--`, `=`, `+=`, etc.
- Delete operator
- `this` binding
- Module imports (use paths instead)
