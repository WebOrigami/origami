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
  = HexIntegerLiteral {
      const raw = text();
      const digits = raw.slice(2).replace(/_/g, "").replace(/n$/i, "");
      const value = /n$/i.test(raw)
        ? BigInt("0x" + digits)
        : parseInt(digits, 16);
      return { type: "Literal", value, raw };
    }
  / OctalIntegerLiteral {
      const raw = text();
      const digits = raw.slice(2).replace(/_/g, "").replace(/n$/i, "");
      const value = /n$/i.test(raw)
        ? BigInt("0o" + digits)
        : parseInt(digits, 8);
      return { type: "Literal", value, raw };
    }
  / BinaryIntegerLiteral {
      const raw = text();
      const digits = raw.slice(2).replace(/_/g, "").replace(/n$/i, "");
      const value = /n$/i.test(raw)
        ? BigInt("0b" + digits)
        : parseInt(digits, 2);
      return { type: "Literal", value, raw };
    }
  / DecimalLiteral {
      const raw = text();
      const cleanRaw = raw.replace(/_/g, "");
      let value;
      if (/n$/i.test(raw)) {
        value = BigInt(cleanRaw.slice(0, -1));
      } else {
        value = /[.eE]/.test(cleanRaw)
          ? parseFloat(cleanRaw)
          : parseInt(cleanRaw, 10);
      }
      return { type: "Literal", value, raw };
    }

HexIntegerLiteral
  = "0" [xX] (HexDigit / NumericSeparator)+ BigIntSuffix?

HexDigit
  = [0-9a-fA-F]

OctalIntegerLiteral
  = "0" [oO] (OctalDigit / NumericSeparator)+ BigIntSuffix?

OctalDigit
  = [0-7]

BinaryIntegerLiteral
  = "0" [bB] (BinaryDigit / NumericSeparator)+ BigIntSuffix?

BinaryDigit
  = [01]

NumericSeparator
  = "_"

BigIntSuffix
  = "n" / "N"

DecimalLiteral
  = DecimalIntegerPart "." (DecimalDigit / NumericSeparator)* ExponentPart?
  / "." (DecimalDigit / NumericSeparator)+ ExponentPart?
  / DecimalIntegerPart ExponentPart
  / DecimalIntegerPart BigIntSuffix?

DecimalIntegerPart
  = "0" / (NonZeroDigit (DecimalDigit / NumericSeparator)*)

NonZeroDigit
  = [1-9]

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

// Whitespace character
whitespaceChar
  // JavaScript considers a large number of characters whitespace so we use the
  // `/s` definition to avoid missing any.
  = char:. &{ return /\s/.test(char); } { return char; }
