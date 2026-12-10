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

function stripSeparators(digits) {
  return digits.replace(/_/g, "");
}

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

Literal
  = NumericLiteral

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

NonDecimalIntegerLiteral
  = HexIntegerLiteral
  / OctalIntegerLiteral
  / BinaryIntegerLiteral

HexIntegerLiteral
  = prefix:$("0" [xX]) digits:$(HexDigit / NumericLiteralSeparator)+ {
    return { base: 16, digits: stripSeparators(digits), prefix };
  }

HexDigit
  = [0-9a-fA-F]

OctalIntegerLiteral
  = prefix:$("0" [oO]) digits:$(OctalDigit / NumericLiteralSeparator)+ {
    return { base: 8, digits: stripSeparators(digits), prefix };
  }

OctalDigit
  = [0-7]

BinaryIntegerLiteral
  = prefix:$("0" [bB]) digits:$(BinaryDigit / NumericLiteralSeparator)+ {
    return { base: 2, digits: stripSeparators(digits), prefix };
  }

BinaryDigit
  = [01]

NumericLiteralSeparator
  = "_"

BigIntLiteralSuffix
  = "n" / "N"

// Decimal big integeral literals can't have a decimal point or exponent
DecimalBigIntegerLiteral
  = digits:DecimalIntegerPart BigIntLiteralSuffix {
      return {
        type: "Literal",
        value: BigInt(stripSeparators(digits)),
        raw: text()
      };
    }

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

DecimalNumberPart
  = DecimalIntegerPart "." (DecimalDigit / NumericLiteralSeparator)*
  / "." (DecimalDigit / NumericLiteralSeparator)+
  / DecimalIntegerPart

DecimalIntegerPart
  = "0"
  / NonZeroDigit (DecimalDigit / NumericLiteralSeparator)* {
    return text();
  }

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
