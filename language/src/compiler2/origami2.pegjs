{{
//
// Origami language parser (new implementation)
//
// This parser generates an ESTree-compatible AST.
//
// Generate the parser via `npm run build2`.
//
// @ts-nocheck
//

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

// Decimal integer literal: one or more digits
DecimalIntegerLiteral
  = digits:Digits {
      return {
        type: "Literal",
        value: parseInt(digits, 10),
        raw: digits
      };
    }

// Digits: one or more decimal digits
Digits
  = $DecimalDigit+

// Entry point
Expression
  = AdditiveExpression

// Literals
Literal
  = DecimalIntegerLiteral

// Multiplicative expressions: binary * and / (left-associative)
MultiplicativeExpression
  = left:UnaryExpression rest:(space operator:MultiplicativeOperator space right:UnaryExpression {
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

// Primary expressions: literals or parenthesized expressions
Primary
  = PrimaryExpression

// Primary expressions (literals or grouped expressions)
PrimaryExpression
  = Literal
  / "(" __ @Expression __ ")"

// Required whitespace
space
  = whitespaceChar+
  
// Unary expressions: prefix operators (right-associative)
UnaryExpression
  = operator:UnaryOperator space argument:UnaryExpression {
      return { type: "UnaryExpression", operator, argument };
    }
  / Primary

// Unary operators: + and -
UnaryOperator
  = "+"
  / "-"


whitespaceChar
  // JavaScript considers a large number of characters whitespace so we use the
  // `/s` definition to avoid missing any.
  = char:. &{ return /\s/.test(char); } { return char; }
