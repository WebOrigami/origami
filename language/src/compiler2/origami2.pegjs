{{
// Origami language parser (new implementation)
//
// This parser generates an ESTree-compatible AST.
//
// The grammar attempts to closely follow the ECMAScript specification at
// https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html. When
// possible, it uses the same grammar structure as the spec; this parallelism
// makes the parser easier to understand and compare. Grammar terms that
// correspond to spec terms use the spec's names.
//
// Portions of this parser were inspired by the Peggy sample JavaScript grammar
// at https://github.com/peggyjs/peggy/blob/main/examples/javascript.pegjs. That
// parser already strives for parallelism with the ECMAScript specification, so
// this parser generally follows that sample one. That said, the sample parser
// implements an older JavaScript grammar, so this grammar makes adjustments to
// support modern JavaScript.
//
// In Peggy, the order of term definition is irrelevant. Instead of trying to
// order the grammar terms to roughly reflect term hierarchy, we treat the terms
// as a flat list by term name and sort them alphabetically (lexicographically),
// case-insensitive.
//
// Generate the parser via `npm run build2`.
//
// @ts-nocheck

import parseYamlFrontMatter from "./parseYamlFrontMatter.js";


// This section contains helpers used to by grammar terms to generate the AST

// Check if a node or any of its descendants has optional: true
function containsOptional(node) {
  return node && typeof node === "object" && (
      node.optional
      || containsOptional(node.callee)
      || containsOptional(node.expression)
      || containsOptional(node.object)
    );
}

function stripSeparators(digits) {
  return digits.replace(/_/g, "");
}

// Construct a template literal from its boilerplate strings ("quasis") and
// substitution expressions
function templateLiteralFromParts(parts) {
  const quasis = [];
  const expressions = [];

  const empty = { type: "TemplateElement", value: { raw: "", cooked: "" } };
  
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (typeof part === "object" && part.type === "TemplateElement") {
      quasis.push(part);
    } else {
      if (i === 0) {
        quasis.push(empty); // Empty initial quasi before first expression
      }
      expressions.push(part);
      if (i === parts.length - 1) {
        quasis.push(empty); // Empty final quasi after last expression
      }
    }
  }

  if (quasis.length === 0) {
    quasis.push(empty); // Ensure at least one quasi exists
  }

  // Mark last quasi as tail
  quasis.at(-1).tail = true;

  return { type: "TemplateLiteral", quasis, expressions };
}

// Wrap expression in ChainExpression if it contains optional chaining
function wrapInChainExpression(node) {
  return containsOptional(node)
    ? {
      type: "ChainExpression",
      expression: node
    }
    : node;
}

}}

// Optional whitespace (zero or more spaces)
__
  = (whitespaceChar / comment)*

// Binary + and - (left-associative)
AdditiveExpression
  = left:MultiplicativeExpression rest:(space @AdditiveOperator space @MultiplicativeExpression)* {
      let result = left;
      for (const [operator, right] of rest) {
        result = {
          type: "BinaryExpression",
          operator,
          left: result,
          right
        };
      }
      return result;
    }

AdditiveOperator
  = "+"
  / "-"

// A path in angle brackets
AngleBracketLiteral
  = "<" @(UriLiteral / WindowsPathLiteral / FilePath) ">"

// Individual argument in a function call
ArgumentListItem
  = SpreadElement
  / AssignmentExpression

// Comma-separated list of arguments (without parentheses)
ArgumentList
  = ArgumentListItem|0.., separator|

// Arguments to a function call: parentheses and comma-separated argument list
Arguments
  = "(" __ @ArgumentList __ ")"

ArrayBindingElement
  = RestElement
  / BindingElement
  // Hole in a destructuring pattern
  / &"," {
      return null;
    }

ArrayBindingElementList
  = @ArrayBindingElement|0.., separator| separator?

ArrayBindingPattern
  = "[" __ elements:ArrayBindingElementList __ "]" {
      return {
        type: "ArrayPattern",
        elements: elements || []
      };
    }

ArrayElement
  = SpreadElement
  / AssignmentExpression
  // Hole in a sparse array
  / &"," {
      return { type: "Literal", value: undefined };
    }

// Array literal: [1, 2, 3] or sparse arrays [1, , 3]
ArrayLiteral
  = "[" __ elements:ElementList __ "]" {
      return { type: "ArrayExpression", elements };
    }

// Arrow function: (params) => body or single => body
ArrowFunction
  = ArrowFunctionDefinition
  / ConditionalExpression

ArrowFunctionDefinition
  = async:AsyncToken? __ "(" __ params:ArrowParameterList __ ")" __ DoubleArrow __ body:AssignmentExpression {
      return {
        type: "ArrowFunctionExpression",
        params,
        body,
        expression: true
      };
    }
  / async:AsyncToken? __ param:IdentifierName __ DoubleArrow __ body:AssignmentExpression {
      return {
        type: "ArrowFunctionExpression",
        params: [{ type: "Identifier", name: param }],
        body,
        expression: true
      };
    }

ArrowParameterList
  = FormalParameter|0.., separator|

// Origami only supports expressions, not statements, but we keep
// AssignmentExpression in the grammar so that the definition of other grammar
// terms that reference this can match the ECMAScript spec.
AssignmentExpression
  = ArrowFunction

AsyncToken
  = "async" !IdentifierPart

AwaitToken
  = "await" !IdentifierPart

BindingElement
  = SingleNameBinding
  / pattern:(ArrayBindingPattern / ObjectBindingPattern) initializer:(__ @Initializer)? {
      if (initializer) {
        return { type: "AssignmentPattern", left: pattern, right: initializer };
      }
      return pattern;
    }

BigIntLiteralSuffix
  = [nN]

BinaryDigit
  = [01]

// Binary integer with 0b or 0B prefix
BinaryIntegerLiteral
  = prefix:$("0" [bB]) digits:$(BinaryDigit / NumericLiteralSeparator)+ {
      return { base: 2, digits: stripSeparators(digits), prefix };
    }

// Identifier as a function parameter
BindingIdentifier
  = IdentifierName

// Binary & (left-associative)
BitwiseANDExpression
  = left:EqualityExpression rest:(space "&" space @EqualityExpression)* {
      let result = left;
      for (const right of rest) {
        result = {
          type: "BinaryExpression",
          operator: "&",
          left: result,
          right
        };
      }
      return result;
    }

// Binary | (left-associative)
BitwiseORExpression
  = left:BitwiseXORExpression rest:(space "|" space @BitwiseXORExpression)* {
      let result = left;
      for (const right of rest) {
        result = {
          type: "BinaryExpression",
          operator: "|",
          left: result,
          right
        };
      }
      return result;
    }

// Binary ^ (left-associative)
BitwiseXORExpression
  = left:BitwiseANDExpression rest:(space "^" space @BitwiseANDExpression)* {
      let result = left;
      for (const right of rest) {
        result = {
          type: "BinaryExpression",
          operator: "^",
          left: result,
          right
        };
      }
      return result;
    }

BooleanLiteral
  = TrueToken {
      return { type: "Literal", value: true, raw: "true" };
    }
  / FalseToken {
      return { type: "Literal", value: false, raw: "false" };
    }

// Function calls and member access chains: `fn(a, b)`, `obj.method()`, `x.y.z`,
// etc. Note that Origami requires that, if there is space between the function
// name and parenthetical arguments, the space is only inline (no newlines). In
// an object literal with newline separators and non-enumerable properties `{ a:
// 1\n(b): 2 }`, this prevents the `1\n(b)` from being misinterpreted as a
// function call
CallExpression
  = head:MemberExpression
    tail:(
        inlineSpace* args:Arguments {
          return { type: "CallExpression", arguments: args };
        }
      / MemberAccessOrTemplate
    )*
    {
      let result = head;
      for (const element of tail) {
        if (element.type === "CallExpression") {
          element.callee = result;
        } else if (element.type === "TaggedTemplateExpression") {
          element.tag = result;
        } else {
          element.object = result;
        }
        result = element;
      }
      return wrapInChainExpression(result);
    }

// Comment: single-line (//) or multi-line (/* */)
comment
  = "//" [^\n\r]*
  / "/*" (!"*/" .)* "*/"

ComputedPropertyName
  = "[" __ expression:Expression __ "]" {
      return { type: "ComputedPropertyName", expression };
    }

// An inline space before a computed property access. This is allowed when not
// in shell mode. In shell mode `foo [bar]` should parse as a function call with
// a single argument of an array, not as a property access. In program made, we
// allow an inline space per JavaScript. JavaScript also allows newlines, but we
// disallow those to avoid confusion with array/list/object entry separators.
computedPropertySpace
  = shellMode !inlineSpace
  / programMode inlineSpace?

// Conditional (ternary) expressions: condition ? trueExpr : falseExpr (right-associative)
ConditionalExpression
  = condition:LogicalORExpression operands:(space "?" space @LogicalORExpression space ":" space @ConditionalExpression)? {
      return operands
        ? {
          type: "ConditionalExpression",
          test: condition,
          consequent: operands[0],
          alternate: operands[1]
        }
        : condition;
    }

// Decimal big integer literals can't have a decimal point or exponent
DecimalBigIntegerLiteral
  = digits:DecimalIntegerPart BigIntLiteralSuffix {
      return {
        type: "Literal",
        value: BigInt(stripSeparators(digits)),
        raw: text()
      };
    }

DecimalDigit
  = [0-9]

// 0 or non-zero digit followed by zero or more digits/separators
DecimalIntegerPart
  = "0"
  / NonZeroDigit (DecimalDigit / NumericLiteralSeparator)* {
      return text();
    }

// Decimal number with optional exponent
DecimalLiteral
  = number:$DecimalNumberPart exponent:ExponentPart? {
    const clean = stripSeparators(number);
    const value = exponent ? parseFloat(clean + exponent) : parseFloat(clean);
    return {
      type: "Literal",
      value,
      raw: text()
    };
  }

// Integer with optional fraction and/or exponent
DecimalNumberPart
  = DecimalIntegerPart "." (DecimalDigit / NumericLiteralSeparator)*
  / "." (DecimalDigit / NumericLiteralSeparator)+
  / DecimalIntegerPart

DoubleArrow
  = "=>"
  / "⇒"

DoubleQuoteStringChar
  = EscapedChar
  / !("\"" / "\n" / "\r") @.

// Comma-separated list of array elements (may include holes for sparse arrays)
ElementList
  = @ArrayElement|0.., separator| separator?

// Binary == === != !== (left-associative)
EqualityExpression
  = left:RelationalExpression rest:(space @EqualityOperator space @RelationalExpression)* {
      let result = left;
      for (const [operator, right] of rest) {
        result = {
          type: "BinaryExpression",
          operator,
          left: result,
          right
        };
      }
      return result;
    }

EqualityOperator
  = "===" / "!==" / "==" / "!="

// Backslash followed by special sequence or any character
EscapedChar
  = UnicodeCodePointEscapeSequence
  / UnicodeEscapeSequence
  / HexEscapeSequence
  / "\\0" ![0-7] { return "\0"; }
  / "\\b" { return "\b"; }
  / "\\f" { return "\f"; }
  / "\\n" { return "\n"; }
  / "\\r" { return "\r"; }
  / "\\t" { return "\t"; }
  / "\\v" { return "\v"; }
  / "\\" @.

// Binary ** (right-associative)
// Cannot have unary expressions as left operand (per ECMAScript spec)
ExponentiationExpression
  = left:UpdateExpression right:(space "**" space @ExponentiationExpression)? {
      return right
        ? {
          type: "BinaryExpression",
          operator: "**",
          left,
          right
        }
        : left;
    }

// e or E followed by optional sign and digits
ExponentPart
  = $([eE] [+\-]? DecimalDigit+)

// Main expression entry point, implements comma operator (left-associative)
Expression
  = terms:PipelineExpression|1.., (__ "," __)| {
      return terms.length === 1
        ? terms[0]
        : {
          type: "SequenceExpression",
          expressions: terms
        };
    }

FalseToken
  = "false" !IdentifierPart

// An external file path in angle brackets: <path/to/file.txt>
FilePath
  = path:FilePathKey|0.., "/"| "/"?  {
      return {
        type: "FileReference",
        path
      }
    }

// Single key in an angle bracket file path, possibly trailing slash
FilePathKey
  = chars:FilePathKeyChar+ slashFollows:slashFollows? {
      // Append a trailing slash if one follows (but don't consume it)
      return chars.join("") + (slashFollows ? "/" : "");
    }
  / "/"

// A single character in an angle bracket key
FilePathKeyChar
  // Accept anything that doesn't end the angle bracket key or path
  = [^/>\t\n\r]
  / EscapedChar

// Parameter in an arrow function
FormalParameter
  = RestElement
  / BindingElement

FrontMatterDelimiter
  = "---\n"

FrontMatter
  = FrontMatterDelimiter __ @(FrontMatterOrigami / FrontMatterYaml) __ FrontMatterDelimiter

FrontMatterOrigami
  = ArrowFunctionDefinition
  / ObjectLiteral

FrontMatterYaml
  = text:$(!FrontMatterDelimiter .)* {
      const data = parseYamlFrontMatter(text);
      return { type: "DataElement", data };
    }

HexDigit
  = [0-9a-fA-F]

// Shell mode guillemet strings with « and » as delimiters
GuillemetString "guillemet string"
  = "«" @$GuillemetStringChar* "»"
  / "»" @$GuillemetStringChar* "«"

GuillemetStringChar
  = !("«" / "»" / newLine) (EscapedChar / .)

inlineSpace
  = [ \t]

// "instanceof" operator token with word boundary check
InstanceofToken
  = "instanceof" !IdentifierPart

// "in" operator token with word boundary check
InToken
  = "in" !IdentifierPart

// Hex escape sequence: \xHH (two hex digits)
HexEscapeSequence
  = "\\x" hex:$(HexDigit HexDigit) {
      return String.fromCharCode(parseInt(hex, 16));
    }

// Hexadecimal integer with 0x or 0X prefix
HexIntegerLiteral
  = prefix:$("0" [xX]) digits:$(HexDigit / NumericLiteralSeparator)+ {
      return { base: 16, digits: stripSeparators(digits), prefix };
    }

// An Identifier reference. The separate Reference term is used for to reference
// a variable as a PrimaryExpression. This Identifier term is used for property
// access.
Identifier
  = !ReservedWord name:IdentifierName {
      return { type: "Identifier", name };
    }

// Base lexical rule matching any valid identifier sequence (can include
// reserved words)
IdentifierName
  = $(IdentifierStart IdentifierPart*)

// Continuation of a JavaScript identifier
// https://tc39.es/ecma262/multipage/ecmascript-language-lexical-grammar.html#prod-IdentifierPart
IdentifierPart "JavaScript identifier continuation"
  = char:. &{ return char.match(/[$_\p{ID_Continue}]/u) }

// Start of a JavaScript identifier
// https://tc39.es/ecma262/multipage/ecmascript-language-lexical-grammar.html#prod-IdentifierStart
IdentifierStart "JavaScript identifier start"
  = char:. &{ return char.match(/[$_\p{ID_Start}]/u) }

// A separated list of arguments for an implicit parens call
ImplicitParenthesesArgumentList
  = ImplicitParenthesesArgumentListItem|0.., separator|

// A single argument for an implicit parens call. This differs from
// `ArgumentListItem` in that the term can't be a pipeline.
ImplicitParenthesesArgumentListItem
  = SpreadElement
  / ShorthandFunction

// Interprets `foo bar` as `foo(bar)` in shell mode
ImplicitParenthesesCallExpression
  = head:AssignmentExpression args:(shellMode inlineSpace+ @ImplicitParenthesesArgumentList)? {
    return args
      ? {
        type: "CallExpression",
        callee: head,
        arguments: args
      }
      : head;
  }
  
// Default value for a binding
Initializer
  = __ "=" __ @AssignmentExpression

// Left-hand side expressions. Per spec, we'd want this to allow NewExpression,
// CallExpression, OptionalExpression. But in a PEG grammar ordered choice
// commits to the first match without backtracking, so having multiple
// overlapping alternatives causes parsing ambiguity. OptionalExpression with
// zero-or-more chains unifies all cases: plain members/calls (zero chains),
// optional chaining (one+ chains), and new expressions.
LeftHandSideExpression
  = OptionalExpression

// Atomic values that can't contain other expressions
Literal
  = BooleanLiteral
  / NullLiteral
  / RegExpLiteral
  / StringLiteral
  / UndefinedLiteral
  / NumericLiteral
  / AngleBracketLiteral
  / UriLiteral
  / WindowsPathLiteral

// Binary && (left-associative, short-circuits)
LogicalANDExpression
  = left:NullishCoalescingExpression rest:(space "&&" space @NullishCoalescingExpression)* {
      let result = left;
      for (const right of rest) {
        result = {
          type: "LogicalExpression",
          operator: "&&",
          left: result,
          right
        };
      }
      return result;
    }

// Binary || (left-associative, short-circuits)
LogicalORExpression
  = left:LogicalANDExpression rest:(space "||" space @LogicalANDExpression)* {
      let result = left;
      for (const right of rest) {
        result = {
          type: "LogicalExpression",
          operator: "||",
          left: result,
          right
        };
      }
      return result;
    }

// Returns a partial MemberExpression node
MemberAccess
  = __ "?." whitespaceOptionalForProgram property:IdentifierName {
      return {
        type: "MemberExpression",
        property: { type: "Identifier", name: property },
        optional: true
      };
    }
  / __ "?.[" __ property:Expression __ "]" {
      return {
        type: "MemberExpression",
        property,
        computed: true,
        optional: true
      };
    }
  / whitespaceOptionalForProgram "." whitespaceOptionalForProgram property:IdentifierName {
      return {
        type: "MemberExpression",
        property: { type: "Identifier", name: property }
      };
    }
  / computedPropertySpace "[" __ property:Expression __ "]" {
      return {
        type: "MemberExpression",
        property,
        computed: true
      };
    }

// A single member access or tagged template operation in the tail of a
// MemberExpression and CallExpression
MemberAccessOrTemplate
  = computedPropertySpace "[" __ property:Expression __ "]" {
      return { type: "MemberExpression", property, computed: true };
    }
  / whitespaceOptionalForProgram "." whitespaceOptionalForProgram property:Identifier {
      return { type: "MemberExpression", property, computed: false };
    }
  / template:TemplateLiteral {
      return { type: "TaggedTemplateExpression", quasi: template };
    }

// Property access (dot or bracket notation), can chain with calls e.g.,
// obj.prop, obj[prop], obj.prop.nested, etc.
// Also handles `new` with arguments: new Date()
MemberExpression
  = head:(
      PathExpression
      / PrimaryExpression
      / NewToken __ callee:MemberExpression __ args:Arguments {
          return { type: "NewExpression", callee, arguments: args };
        }
    )
    tail:MemberAccessOrTemplate*
    {
      let result = head;
      for (const element of tail) {
        if (element.type === "TaggedTemplateExpression") {
          element.tag = result;
        } else {
          element.object = result;
        }
        result = element;
      }
      return wrapInChainExpression(result);
    }

// Unary or binary minus operator
Minus
  // Don't match a front matter delimiter or pipeline operator. For some reason,
  // the negative lookahead !"--\n" doesn't work.
  = @"-" !"-\n" !">"

// Binary *, /, % (left-associative)
MultiplicativeExpression
  = left:ExponentiationExpression rest:(space @MultiplicativeOperator space @ExponentiationExpression)* {
      let result = left;
      for (const [operator, right] of rest) {
        result = {
          type: "BinaryExpression",
          operator,
          left: result,
          right
        };
      }
      return result;
    }

MultiplicativeOperator
  = "*"
  / "/"
  / "%"

// This just handles `new` expressions without parentheses, e.g., `new Date`.
// The most common case for `new` is with parentheses after the constructor,
// `new Date()`, which is handled separately by MemberExpression.
NewExpression
  = MemberExpression
  / NewToken __ callee:NewExpression {
      return { type: "NewExpression", callee, arguments: [] };
    }

newLine
  = "\n"
  / "\r\n"
  / "\r"

NewToken
  = "new" !IdentifierPart

NonDecimalIntegerLiteral
  = HexIntegerLiteral
  / OctalIntegerLiteral
  / BinaryIntegerLiteral

NonZeroDigit
  = [1-9]

// Binary ?? (left-associative, short-circuits)
NullishCoalescingExpression
  = left:BitwiseORExpression rest:(space "??" space @BitwiseORExpression)* {
      let result = left;
      for (const right of rest) {
        result = {
          type: "LogicalExpression",
          operator: "??",
          left: result,
          right
        };
      }
      return result;
    }

NullLiteral
  = NullToken {
      return { type: "Literal", value: null, raw: "null" };
    }

NullToken
  = "null" !IdentifierPart

// Hex, octal, binary, or decimal (with optional BigInt suffix)
NumericLiteral
  = number:NonDecimalIntegerLiteral suffix:BigIntLiteralSuffix? {
      return suffix
        ? {
          type: "Literal",
          value: BigInt(number.prefix + number.digits),
          raw: text()
        }
        : {
          type: "Literal",
          value: parseInt(number.digits, number.base),
          raw: text()
        }
    }
  / DecimalBigIntegerLiteral
  / DecimalLiteral

NumericLiteralSeparator
  = "_"

ObjectBindingElement
  = key:BindingIdentifier __ ":" __ value:BindingElement {
      return {
        type: "Property",
        kind: "init",
        key: { type: "Identifier", name: key },
        value,
        shorthand: false
      };
    }
  // Shorthand property: { x } means { x: x }
  / key:BindingIdentifier initializer:Initializer? {
      const keyNode = { type: "Identifier", name: key };
      const valueNode = { type: "Identifier", name: key };
      const value = initializer 
        ? { type: "AssignmentPattern", left: valueNode, right: initializer }
        : valueNode;
      return {
        type: "Property",
        kind: "init",
        key: keyNode,
        value,
        shorthand: true
      };
    }
  / RestElement

ObjectBindingElementList
  = @ObjectBindingElement|0.., separator| separator?

ObjectLiteral "object"
  = "{" __ properties:PropertyDefinitionList __ "}" {
      return { type: "ObjectExpression", properties };
    }

ObjectBindingPattern
  = "{" __ properties:ObjectBindingElementList? __ "}" {
      return {
        type: "ObjectPattern",
        properties: properties || []
      };
    }

OctalDigit
  = [0-7]

// Octal integer with 0o or 0O prefix
OctalIntegerLiteral
  = prefix:$("0" [oO]) digits:$(OctalDigit / NumericLiteralSeparator)+ {
      return { base: 8, digits: stripSeparators(digits), prefix };
    }

// Optional and regular member access
OptionalChain
  = (
      __ "?." __ args:Arguments {
        return { type: "CallExpression", arguments: args, optional: true };
      }
      / __ "?.[" __ property:Expression __ "]" {
        return { type: "MemberExpression", property, computed: true, optional: true };
      }
      / __ "?." __ property:Identifier {
        return { type: "MemberExpression", property, optional: true };
      }
      // See notes at CallExpression regarding inline space
      / inlineSpace* args:Arguments {
        return { type: "CallExpression", arguments: args };
      }
      / computedPropertySpace "[" __ property:Expression __ "]" {
        return { type: "MemberExpression", property, computed: true };
      }
      / whitespaceOptionalForProgram "." whitespaceOptionalForProgram property:Identifier {
        return { type: "MemberExpression", property };
      }
    )*

// Optional chaining expression - can have zero or more optional chains
OptionalExpression
  = base:(CallExpression / NewExpression) operations:OptionalChain {
      let result = base;
      for (const op of operations) {
        if (op.type === "CallExpression") {
          op.callee = result;
        } else {
          op.object = result;
        }
        result = op;
      }
      return wrapInChainExpression(result);
    }

PathExpression
  = head:PrimaryExpression "/" keys:PathSegment|0..| {
      if (head.type === "Reference") {
        // Incorporate slash into the reference
        head.name += "/";
        if (keys.length === 0) {
          // Path with just a reference as a head
          return head;
        }
      }
      return { type: "PathExpression", head, keys };
    }

// A key in a path.
PathKey
  = $(PathKeyStart $PathKeyChar*)

// Path key with optional trailing slash
PathKeySlash
  = $(PathKey "/"?)

// Character in a key
PathKeyChar
  = PathKeyStart
  // Also allow some math operators (not slash)
  / "!"
  / "%"
  / "&"
  / "*"
  / "+"
  / "^"
  / "|"
  / Minus

// First character in a path key
PathKeyStart
  = IdentifierPart // All JS identifier characters
  / "." !".." // a dot, but not a spread/rest operator
  / "@"
  / "~"

// Part of a path
PathSegment
  = PathKeySlash
  // A single slash is also a path key
  / "/"

// A pipeline that starts with a value and optionally applies a series of
// functions to it. This is syntactic sugar for function calls.
PipelineExpression
  = head:ShorthandFunction tail:(__ SingleArrow __ @ShorthandFunction)* {
      return tail.reduce((arg, fn) => ({
        type: "CallExpression",
        callee: fn,
        arguments: [arg],
      }), head);
    }

// A basic expression to which operators can be applied
PrimaryExpression
  = Literal
  / TemplateLiteral
  / ArrayLiteral
  / ObjectLiteral
  / "(" __ @Expression __ ")"
  / Reference

// Entry point for an Origami progam. Can include a shebang directive at the
// beginning, which is ignored.
Program "Origami program"
  = Shebang? __ @Expression __

programMode
  = &{
      return options.mode !== "shell";
    }

PropertyDefinition
  = key:PropertyName __ kind:PropertyDefinitionKind __ value:PipelineExpression {
      return { type: "Property", kind, key, value };
    }
  // Non-enumerated property
  / "(" __ key:PropertyName __ ")" __ kind:PropertyDefinitionKind __ value:PipelineExpression {
      return { type: "Property", kind, key, value, enumerated: false };
    }
  // Windows path as shorthand property
  / literal:WindowsPathLiteral {
      const key = literal.path.at(-1);
      return {
        type: "Property",
        kind: "init",
        key,
        shorthand: true,
        value: literal,
      };
    }
  // Path as shorthand property
  / path:PathExpression {
      const key = path.type === "Reference" ? path.name : path.keys.at(-1);
      return {
        type: "Property",
        kind: "init",
        key,
        shorthand: true,
        value: path,
      };
    }
  // Reference as shorthand property
  / key:Reference {
      return {
        type: "Property",
        kind: "init",
        key: key.name,
        shorthand: true,
        value: key,
      };
    }
  / SpreadElement

PropertyDefinitionList
  = @PropertyDefinition|0.., separator| separator?

PropertyDefinitionKind
  = ":" {
      return "init";
    }
  / "=" {
      return "get";
    }

PropertyName
  = ComputedPropertyName
  / StringLiteral
  / NumericLiteral
  / PathKeySlash

// A reference to a global variable, local variable, or external file. The
// separate Identifier rule is retained for use in property access.
Reference
  = !ReservedWord key:PathKey {
    return { type: "Reference", name: key }
  }

// Regular expression flags: combination of g, i, m, s, u, y
RegExpFlags
  = $([gimsuya]+)

// Regular expression literal: /pattern/flags
RegExpLiteral
  = "/" pattern:RegExpPattern "/" flags:RegExpFlags? {
      try {
        const regex = new RegExp(pattern, flags || "");
        return { type: "Literal", value: regex, raw: text() };
      } catch (e) {
        // Unbalanced brackets, invalid quantifier, etc.
        error("Invalid regular expression: " + e.message);
      }
    }

// Sequence of regex characters (not unescaped /)
RegExpPattern
  = $(RegExpPatternChar+)

// Escaped sequence or non-/ character in regex pattern
RegExpPatternChar
  = "\\" char:. { return "\\" + char; } // Escaped character: return backslash + char
  / !("/") @. // Any character except unescaped /

// Heuristic to detect if /.../ might be a regex rather than //comment
// Matches zero or more non-/\n\r characters followed by /
RegExpPatternLike
  = [^/\n\r]* "/"

// Binary relational expressions: <, >, <=, >=, in, instanceof (left-associative)
RelationalExpression
  // We disallow a newline before the relational operator to support a newline
  // as a separator in an object literal that has an object shorthand property
  // with an angle bracket path. Otherwise the opening angle bracket would be
  // interpreted as a relational operator. In shell mode we require a space to
  // avoid ambiguity with an angle bracket literal as an argument in an implicit
  // parentheses call.
  = left:ShiftExpression rest:(space @RelationalOperator whitespaceRequiredForShell @ShiftExpression)* {
      let result = left;
      for (const [operator, right] of rest) {
        result = {
          type: "BinaryExpression",
          operator,
          left: result,
          right
        };
      }
      return result;
    }

RelationalOperator
  = "<="
  / ">="
  / "<"
  / ">"
  / $InToken
  / $InstanceofToken

ReservedWord
  = FalseToken
  / InstanceofToken
  / InToken
  / NewToken
  / NullToken
  / TrueToken
  / TypeofToken
  / UndefinedToken
  / VoidToken

RestElement
  = "..." __ argument:BindingIdentifier {
      return {
        type: "RestElement",
        argument: { type: "Identifier", name: argument }
      };
    }

// Origami also allows newlines as separators
separator
  = __ "," __
  / whitespaceWithNewline

// Shebang line at the beginning of a file (e.g., #!/usr/bin/env ori)
Shebang
  = "#!" [^\n\r]* { return null; }

// True if the parser was invoked to process an Origami CLI command
shellMode
  = &{ return options.mode === "shell" }

// Check whether next character is a slash without consuming input
slashFollows
  // This expression returned `undefined` if successful; we convert to `true`
  = &"/" {
      return true;
    }

// Binary <<, >>, >>> (left-associative)
ShiftExpression
  = left:AdditiveExpression rest:(space @ShiftOperator space @AdditiveExpression)* {
      let result = left;
      for (const [operator, right] of rest) {
        result = {
          type: "BinaryExpression",
          operator,
          left: result,
          right
        };
      }
      return result;
    }

ShiftOperator
  = ">>>"
  / "<<"
  / ">>"

ShorthandFunction
  // Avoid a following equal sign (for an equality)
  = shellMode "=" !"=" __ body:ImplicitParenthesesCallExpression {
      return {
        type: "ArrowFunctionExpression",
        params: [{ type: "Identifier", name: "_" }],
        body,
        expression: true
      }
    }
  / ImplicitParenthesesCallExpression

SingleArrow
  = "->"
  / "→"

// Single-quoted string character: escaped character or any char except quote/newline
SingleQuoteStringChar
  = EscapedChar
  / !("'" / "\n" / "\r") @.

SingleNameBinding
  = name:BindingIdentifier initializer:Initializer? {
      const node = { type: "Identifier", name };
      if (initializer) {
        return { type: "AssignmentPattern", left: node, right: initializer };
      }
      return node;
    }

SpreadElement
  = "..." __ argument:AssignmentExpression {
      return { type: "SpreadElement", argument };
    }

StringLiteral
  = "\"" chars:DoubleQuoteStringChar* "\"" {
      return { type: "Literal", value: chars.join(""), raw: text() };
    }
  / "'" chars:SingleQuoteStringChar* "'" {
      return { type: "Literal", value: chars.join(""), raw: text() };
    }
  / shellMode text:GuillemetString {
      return { type: "Literal", value: text, raw: text };
  }

// Required whitespace (one or more spaces, comments, or newlines)
space
  = (whitespaceChar / comment)+

// Entry point for an Origami template document
TemplateDocument
  = front:FrontMatter? __ template:TemplateDocumentBody {
      return {type: "TemplateDocument", front, template };
    }

// The body of a template document is a kind of template literal that can
// contain backticks at the top level.
TemplateDocumentBody "template"
  = parts:TemplateDocumentPart* {
      return templateLiteralFromParts(parts);
    }

// Template document bodies can contain backticks at the top level
TemplateDocumentChar
  = !("${") @(EscapedChar / .)

// Like TemplateLiteralPart, but allow backticks in text
TemplateDocumentPart
  = "${" __ @Expression __ "}"
  / $TemplateDocumentChar+ {
    return {
      type: "TemplateElement",
      value: { raw: text(), cooked: text() },
      tail: false
    }
  }

TemplateDocumentText
  = $TemplateDocumentChar*

// Template literal: `foo ${expr} bar`
TemplateLiteral
  = "`" parts:TemplateLiteralPart* "`" {
      return templateLiteralFromParts(parts);
    }

// Character in a template literal (not $ or `)
TemplateLiteralChar
  = !("`" / "$" "{") @.
  / $("$") !"{"
  / $("\\" char:. )

// A ${...} expression or raw text
TemplateLiteralPart
  = "${" __ @Expression __ "}"
  / $TemplateLiteralChar+ {
    return {
      type: "TemplateElement",
      value: { raw: text(), cooked: text() },
      tail: false
    }
  }

TrueToken
  = "true" !IdentifierPart

TypeofToken
  = "typeof" !IdentifierPart

// Unary prefix operators (right-associative)
UnaryExpression
  = operator:UnaryOperator __ argument:UnaryExpression {
      // In Origami `await` is a no-op
      return operator === "await"
        ? argument
        : { type: "UnaryExpression", operator, argument }; 
    }
  / LeftHandSideExpression

UnaryOperator
  = "+"
  / "!"
  / @"~" !"/" // Don't match `~/`
  / Minus
  / $AwaitToken
  / $TypeofToken
  / $VoidToken

UndefinedLiteral
  = UndefinedToken {
      return { type: "Literal", value: undefined, raw: "undefined" };
    }

UndefinedToken
  = "undefined" !IdentifierPart

// \u{HHHHHH}
UnicodeCodePointEscapeSequence
  = "\\u{" hex:$(HexDigit+) "}" { return String.fromCodePoint(parseInt(hex, 16)); }

// \uHHHH (four hex digits)
UnicodeEscapeSequence
  = "\\u" hex:$(HexDigit HexDigit HexDigit HexDigit) { return String.fromCharCode(parseInt(hex, 16)); }

// Update expressions (exists for ECMAScript spec consistency, but Origami
// doesn't support ++/-- since it's strictly an expression language)
UpdateExpression
  = UnaryExpression

// A host identifier that may include a colon and port number: `example.com:80`.
// This is used as a special case at the head of a path, where we want to
// interpret a colon as part of a text identifier.
UriAuthority "host and port"
  = host:PathKey port:UriPort? slashFollows:slashFollows? {
      return { host, port };
    }

// A single key in a path, possibly with trailing slash: `a/`, `b`
UriKey
  = $(chars:UriKeyChar+ "/"?)
  / "/"

// A single character in a URI key
UriKeyChar
  // Accept anything except whitespace (see notes for `whitespace` term),
  // brackets, comma, or slash
  = char:[^/,\(\[\{\)\]\}] !whitespaceChar { return char; }
  / EscapedChar

UriLiteral
  // Double slashes after colon: `https://example.com/index.html`
  = scheme:UriScheme "//" authority:UriAuthority path:("/" @UriPath)? {
      return {
        type: "UriLiteral",
        scheme,
        authority,
        path: path ?? []
      }
    }
  // No slashes after colon: `files:assets`
  / scheme:UriScheme path:UriPath {
      return {
        type: "UriLiteral",
        scheme,
        path,
      }
    }

// A slash-separated path of keys: `a/b/c`
UriPath "slash-separated path"
  = keys:UriKey|1..|

UriPort
  = $(":" [0-9]+)

// URI scheme, commonly called a protocol
// See https://datatracker.ietf.org/doc/html/rfc3986#section-3.1
UriScheme
  = $([a-z][a-z0-9+-.]*[:])

VoidToken
  = "void" !IdentifierPart

// Windows drive letter: `C:\`
WindowsDriveLetter
  = head:[a-zA-Z] ":" slash:"\\"+ {
    return head + ":/";
  }

WindowsOptionalBackslash
  // Any number of backslashes get mapped to forward slash
  = "\\"+ {
    return "/";
  }
  / !"\\" {
    return "";
  }

WindowsPathHead
  = WindowsDriveLetter
  / WindowsRelativePathHead
  / WindowsUncPathHead

WindowsPathKey
  = @$WindowsPathKeyChar+

// A character in a Windows path, which rejects:
// - Path separators: \ /
// - Invalid Windows filename characters: : * ? " < > |
// - ASCII control characters: U+0000–U+001F
WindowsPathKeyChar
  = [^\\/:*?"<>|\x00-\x1F]
  
WindowsPathLiteral
  = head:WindowsPathHead tail:WindowsPathSegment|0..| {
      return {
        type: "FileReference",
        path: [head, ...tail]
      };
    }

WindowsPathSegment
  = key:WindowsPathKey slash:WindowsOptionalBackslash {
    return key + slash;
  }

WindowsRelativePathHead
  // The longer `..` must come before `.`.
  = head:(".." / ".") slash:"\\"+ {
      return head + "/";
    }

// The start of a UNC path: `\\server`
WindowsUncPathHead
  = "\\\\" server:WindowsPathKey "\\" {
      return `//${server}/`;
    }

whitespaceChar
  // JavaScript considers a large number of characters whitespace so we use the
  // `/s` definition to avoid missing any.
  = char:. &{ return /\s/.test(char); } { return char; }

// In some cases whitespace isn't allowed in shell mode but is allowed in
// program mode
whitespaceOptionalForProgram
  = programMode __
  / shellMode

whitespaceRequiredForShell
  = shellMode space
  / programMode __

whitespaceWithNewline
  = inlineSpace* comment? newLine __
