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

// Additive expressions: binary + with required spaces (left-associative)
AdditiveExpression
  = left:MultiplicativeExpression rest:(space "+" space @MultiplicativeExpression)* {
      let result = left;
      for (const right of rest) {
        result = {
          type: "BinaryExpression",
          operator: "+",
          left: result,
          right
        };
      }
      return result;
    }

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

// Multiplicative expressions: binary * with required spaces (left-associative)
MultiplicativeExpression
  = left:Primary rest:(space "*" space @Primary)* {
      let result = left;
      for (const right of rest) {
        result = {
          type: "BinaryExpression",
          operator: "*",
          left: result,
          right
        };
      }
      return result;
    }

// Primary expressions (for now just literals)
Primary
  = Literal

// Required whitespace (at least one space)
space
  = " "+
