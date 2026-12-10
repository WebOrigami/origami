{{
// Origami language parser (new implementation)
//
// This parser generates an ESTree-compatible AST.
//
// Term names that correspond to terms from the ECMAScript specification use
// the spec's names.
//
// Try to keep the terms alphabetically (lexicographically) sorted.
//
// Generate the parser via `npm run build2`.
//
// @ts-nocheck
}}

// Optional whitespace (zero or more spaces)
__
  = whitespaceChar*

// Additive expressions: binary + and - (left-associative)
AdditiveExpression
  = left:MultiplicativeExpression rest:(space operator:AdditiveOperator space right:MultiplicativeExpression {
      return { operator, right };
    })* {
      let result = left;
      for (const { operator, right } of rest) {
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

// A single decimal digit (0-9)
DecimalDigit
  = [0-9]

// Digits: one or more decimal digits
Digits
  = $DecimalDigit+

// Entry point
Expression
  = BitwiseORExpression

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

// Equality expressions: binary == === != !== (left-associative)
EqualityExpression
  = left:RelationalExpression rest:(space operator:EqualityOperator space right:RelationalExpression {
      return { operator, right };
    })* {
      let result = left;
      for (const { operator, right } of rest) {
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

// Exponent part: e or E followed by optional sign and digits
ExponentPart
  = $([eE] [+\-]? Digits)

// Exponentiation expressions: binary ** (right-associative)
// Cannot have unary expressions as left operand (per ECMAScript spec)
ExponentiationExpression
  = left:UpdateExpression right:(space "**" space @ExponentiationExpression)? {
      return right
        ? {
          type: "BinaryExpression",
          operator: "**",
          left,
          right: right
        }
        : left;
    }

// Literals
Literal
  = NumericLiteral

// Multiplicative expressions: binary * and / (left-associative)
MultiplicativeExpression
  = left:ExponentiationExpression rest:(space operator:MultiplicativeOperator space right:ExponentiationExpression {
      return { operator, right };
    })* {
      let result = left;
      for (const { operator, right } of rest) {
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

// Numeric literal: integers or decimals with optional exponent
NumericLiteral
  = digits:Digits "." fraction:Digits? exponent:ExponentPart? {
      const raw = digits + "." + (fraction ?? "") + (exponent ?? "");
      return {
        type: "Literal",
        value: parseFloat(raw),
        raw
      };
    }
  / "." fraction:Digits exponent:ExponentPart? {
      const raw = "." + fraction + (exponent ?? "");
      return {
        type: "Literal",
        value: parseFloat(raw),
        raw
      };
    }
  / digits:Digits exponent:ExponentPart {
      const raw = digits + exponent;
      return {
        type: "Literal",
        value: parseFloat(raw),
        raw
      };
    }
  / digits:Digits {
      return {
        type: "Literal",
        value: parseInt(digits, 10),
        raw: digits
      };
    }

// Primary expressions (literals or grouped expressions)
PrimaryExpression
  = Literal
  / "(" __ @Expression __ ")"

// Relational expressions: binary < > <= >= in instanceof (left-associative)
RelationalExpression
  = left:ShiftExpression rest:(space operator:RelationalOperator space right:ShiftExpression {
      return { operator, right };
    })* {
      let result = left;
      for (const { operator, right } of rest) {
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
  / "in"
  / "instanceof"

// Shift expressions: binary << >> >>> (left-associative)
ShiftExpression
  = left:AdditiveExpression rest:(space operator:ShiftOperator space right:AdditiveExpression {
      return { operator, right };
    })* {
      let result = left;
      for (const { operator, right } of rest) {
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
  = ">>>" / "<<" / ">>"

// Required whitespace
space
  = whitespaceChar+

// Unary expressions: prefix operators (right-associative)
UnaryExpression
  = operator:UnaryOperator __ argument:UnaryExpression {
      return { type: "UnaryExpression", operator, argument };
    }
  / PrimaryExpression

// Unary operators: + and -
UnaryOperator
  = "+"
  / "-"

// Update expressions (exists for ECMAScript spec consistency, but Origami
// doesn't support ++/-- since it's strictly an expression language, not
// statement-based)
UpdateExpression
  = UnaryExpression

// Whitespace character
whitespaceChar
  // JavaScript considers a large number of characters whitespace so we use the
  // `/s` definition to avoid missing any.
  = char:. &{ return /\s/.test(char); } { return char; }
