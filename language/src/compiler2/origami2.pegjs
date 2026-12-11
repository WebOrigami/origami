{{
// Origami language parser (new implementation)
//
// This parser generates an ESTree-compatible AST.
//
// Term names that correspond to terms from the ECMAScript specification use
// the spec's names.
//
// Try to keep the terms alphabetically (lexicographically) sorted, case-insensitive.
//
// Generate the parser via `npm run build2`.
//
// @ts-nocheck

function stripSeparators(digits) {
  return digits.replace(/_/g, "");
}

}}

// Optional whitespace (zero or more spaces)
__
  = (whitespaceChar / comment)*

// Additive expressions: binary + and - (left-associative)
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

// Bitwise AND expressions: binary & (left-associative)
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

// Bitwise OR expressions: binary | (left-associative)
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

// Bitwise XOR expressions: binary ^ (left-associative)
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

// Binary integer literal: 0b or 0B prefix
BinaryIntegerLiteral
  = prefix:$("0" [bB]) digits:$(BinaryDigit / NumericLiteralSeparator)+ {
      return { base: 2, digits: stripSeparators(digits), prefix };
    }

// Binary digit: 0 or 1
BinaryDigit
  = [01]

// BigInt literal suffix: n or N
BigIntLiteralSuffix
  = "n" / "N"

// Boolean literal: true or false
BooleanLiteral
  = "true" {
      return { type: "Literal", value: true, raw: "true" };
    }
  / "false" {
      return { type: "Literal", value: false, raw: "false" };
    }

// Comma expressions: comma operator (left-associative, lowest precedence)
CommaExpression
  = left:ConditionalExpression rest:(__ "," __ @ConditionalExpression)* {
      return rest.length === 0
        ? left
        : {
          type: "SequenceExpression",
          expressions: [left, ...rest]
        };
    }

// Comment: single-line (//) or multi-line (/* */)
// Note: We don't allow // to start a comment if it's followed by a pattern-like sequence
// (which might indicate a regex). This is a heuristic that works for most cases.
comment
  = !("//" RegExpPatternLike) "//" [^\n\r]*
  / "/*" (!"*/" .)* "*/"

// Heuristic to detect if /.../ might be a regex rather than //comment
// Matches zero or more non-/\n\r characters followed by /
RegExpPatternLike
  = [^/\n\r]* "/"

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

// A single decimal digit (0-9)
DecimalDigit
  = [0-9]

// Decimal integer part: 0 or non-zero digit followed by zero or more digits/separators
DecimalIntegerPart
  = "0"
  / NonZeroDigit (DecimalDigit / NumericLiteralSeparator)* {
      return text();
    }

// Decimal literal: decimal number with optional exponent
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

// Decimal number part: integer with optional fraction and/or exponent
DecimalNumberPart
  = DecimalIntegerPart "." (DecimalDigit / NumericLiteralSeparator)*
  / "." (DecimalDigit / NumericLiteralSeparator)+
  / DecimalIntegerPart

// Equality expressions: binary == === != !== (left-associative)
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

// Equality operators: ==, ===, !=, !==
EqualityOperator
  = "===" / "!==" / "==" / "!="

// Entry point
Expression
  = CommaExpression

// Exponent part: e or E followed by optional sign and digits
ExponentPart
  = $([eE] [+\-]? DecimalDigit+)

// Exponentiation expressions: binary ** (right-associative)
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

// Hexadecimal integer literal: 0x or 0X prefix
HexIntegerLiteral
  = prefix:$("0" [xX]) digits:$(HexDigit / NumericLiteralSeparator)+ {
      return { base: 16, digits: stripSeparators(digits), prefix };
    }

// Hexadecimal digit: 0-9, a-f, A-F
HexDigit
  = [0-9a-fA-F]

// Identifier: standard JavaScript identifier rules. Starts with letter,
// underscore, or $; followed by letters, digits, underscores, or $.
Identifier
  = !ReservedWord @$([a-zA-Z_$][a-zA-Z0-9_$]*)

// Reserved words to exclude from identifiers (future expansion)
ReservedWord
  = &"false" / &"true" / &"null" / &"undefined"

// Identifier reference as a primary expression
IdentifierReference
  = name:Identifier {
      return { type: "Identifier", name };
    }

Literal
  = BooleanLiteral
  / NullLiteral
  / RegExpLiteral
  / StringLiteral
  / UndefinedLiteral
  / NumericLiteral

// Logical AND expressions: binary && (left-associative, short-circuits)
LogicalANDExpression
  = left:NullishCoalescingExpression rest:(space "&&" space @NullishCoalescingExpression)* {
      let result = left;
      for (const right of rest) {
        result = {
          type: "LogicalExpression",
          operator: "&&",
          left: result,
          right: {
            type: "ArrowFunctionExpression",
            params: [],
            body: right,
            expression: true
          }
        };
      }
      return result;
    }

// Logical OR expressions: binary || (left-associative, short-circuits)
LogicalORExpression
  = left:LogicalANDExpression rest:(space "||" space @LogicalANDExpression)* {
      let result = left;
      for (const right of rest) {
        result = {
          type: "LogicalExpression",
          operator: "||",
          left: result,
          right: {
            type: "ArrowFunctionExpression",
            params: [],
            body: right,
            expression: true
          }
        };
      }
      return result;
    }

// Nullish coalescing expressions: binary ?? (left-associative, short-circuits)
NullishCoalescingExpression
  = left:BitwiseORExpression rest:(space "??" space @BitwiseORExpression)* {
      let result = left;
      for (const right of rest) {
        result = {
          type: "LogicalExpression",
          operator: "??",
          left: result,
          right: {
            type: "ArrowFunctionExpression",
            params: [],
            body: right,
            expression: true
          }
        };
      }
      return result;
    }

// Multiplicative expressions: binary *, /, % (left-associative)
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

// Multiplicative operators: *, /, %
MultiplicativeOperator
  = "*"
  / "/"
  / "%"

// Numeric literal: hex, octal, binary, or decimal (with optional BigInt suffix)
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

// Numeric literal separator: underscore
NumericLiteralSeparator
  = "_"

// Null literal
NullLiteral
  = "null" {
      return { type: "Literal", value: null, raw: "null" };
    }

// Non-decimal integer literal: hex, octal, or binary
NonDecimalIntegerLiteral
  = HexIntegerLiteral
  / OctalIntegerLiteral
  / BinaryIntegerLiteral

// Non-zero digit: 1-9
NonZeroDigit
  = [1-9]

// Octal integer literal: 0o or 0O prefix
OctalIntegerLiteral
  = prefix:$("0" [oO]) digits:$(OctalDigit / NumericLiteralSeparator)+ {
      return { base: 8, digits: stripSeparators(digits), prefix };
    }

// Octal digit: 0-7
OctalDigit
  = [0-7]

// Atomic/indivisible expressions: the base building blocks that cannot be
// decomposed further.
PrimaryExpression
  = Literal
  / IdentifierReference
  / ArrayLiteral
  / "(" __ @Expression __ ")"

// Array literal: [1, 2, 3] or sparse arrays [1, , 3]
ArrayLiteral
  = "[" __ elements:ElementList? __ "]" {
      return { type: "ArrayExpression", elements: elements ?? [] };
    }

// Comma-separated list of array elements (may include holes for sparse arrays)
ElementList
  = ArrayElement|0.., (__ "," __)|

// Individual array element or hole (undefined for sparse arrays)
ArrayElement
  = ConditionalExpression
  / &"," {
      return { type: "Literal", value: undefined };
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
        error("Invalid regular expression: " + e.message);
      }
    }

// Regular expression pattern: sequence of regex characters (not unescaped /)
RegExpPattern
  = $(RegExpPatternChar+)

// Single character in regex pattern: escaped sequence or non-/ character
RegExpPatternChar
  = "\\" char:. { return "\\" + char; } // Escaped character: return backslash + char
  / !("/") @. // Any character except unescaped /
RelationalExpression
  = left:ShiftExpression rest:(space @RelationalOperator space @ShiftExpression)* {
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

// Relational operators: <, >, <=, >=, in, instanceof
RelationalOperator
  = "<="
  / ">="
  / "<"
  / ">"
  / "in"
  / "instanceof"

// Shift expressions: binary <<, >>, >>> (left-associative)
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

// Shift operators: <<, >>, >>>
ShiftOperator
  = ">>>" / "<<" / ">>"

// Double-quoted string character: escaped character or any char except quote/newline
DoubleQuoteStringChar
  = EscapedChar
  / !("\"" / "\n" / "\r") @.

// Escaped character: backslash followed by special sequence or any character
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

// Hex escape sequence: \xHH (two hex digits)
HexEscapeSequence
  = "\\x" hex:$(HexDigit HexDigit) { return String.fromCharCode(parseInt(hex, 16)); }

// Single-quoted string character: escaped character or any char except quote/newline
SingleQuoteStringChar
  = EscapedChar
  / !("'" / "\n" / "\r") @.

// String literal: single-quoted or double-quoted
StringLiteral
  = "\"" chars:DoubleQuoteStringChar* "\"" {
      return { type: "Literal", value: chars.join(""), raw: text() };
    }
  / "'" chars:SingleQuoteStringChar* "'" {
      return { type: "Literal", value: chars.join(""), raw: text() };
    }

// Unicode code point escape sequence: \u{...} (one or more hex digits, ES6+)
UnicodeCodePointEscapeSequence
  = "\\u{" hex:$([0-9a-fA-F]+) "}" { return String.fromCodePoint(parseInt(hex, 16)); }

// Unicode escape sequence: \uHHHH (four hex digits)
UnicodeEscapeSequence
  = "\\u" hex:$(HexDigit HexDigit HexDigit HexDigit) { return String.fromCharCode(parseInt(hex, 16)); }

// Required whitespace (one or more spaces, comments, or newlines)
space
  = (whitespaceChar / comment)+

// Unary expressions: prefix operators (right-associative)
UnaryExpression
  = operator:UnaryOperator __ argument:UnaryExpression {
      return { type: "UnaryExpression", operator, argument };
    }
  / PrimaryExpression

// Unary operators: +, -, !, ~, typeof, void
UnaryOperator
  = "+"
  / "-"
  / "!"
  / "~"
  / "typeof"
  / "void"

// Update expressions (exists for ECMAScript spec consistency, but Origami
// doesn't support ++/-- since it's strictly an expression language, not
// statement-based)
UpdateExpression
  = UnaryExpression

// Undefined literal
UndefinedLiteral
  = "undefined" {
      return { type: "Literal", value: undefined, raw: "undefined" };
    }

// Whitespace character: any character matched by /\s/
whitespaceChar
  // JavaScript considers a large number of characters whitespace so we use the
  // `/s` definition to avoid missing any.
  = char:. &{ return /\s/.test(char); } { return char; }
