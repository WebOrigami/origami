{{
//
// Origami language parser
//
// This generally follows the pattern of the JavaScript expression grammar at
// https://github.com/pegjs/pegjs/blob/master/examples/javascript.pegjs. Like
// that parser, this one uses the ECMAScript grammar terms where relevant.
//
// Generate the parser via `npm build`.
//
// @ts-nocheck
//

import * as ops from "../runtime/ops.js";
import {
  annotate,
  applyMacro,
  makeArray,
  makeBinaryOperation,
  makeCall,
  makeCallChain,
  makeDeferredArguments,
  makeDocument,
  makeLambda,
  makeObject,
  makePath,
  makePipeline,
  makeTemplate,
  makeUnaryOperation,
  makeYamlObject,
  markers,
} from "./parserHelpers.js";
import isOrigamiFrontMatter from "./isOrigamiFrontMatter.js";

}}

// A block of optional whitespace
__
  = whitespace*  {
    return null;
  }

additiveExpression
  = head:multiplicativeExpression tail:(whitespace @additiveOperator whitespace @multiplicativeExpression)* {
      return tail.reduce(makeBinaryOperation, head);
    }

additiveOperator
  = "+"
  / minus

angleBracketLiteral
  = "<" scheme:uriScheme "//"? path:angleBracketPath ">" {
    return annotate([scheme, ...path], location());
    }
  / "<" path:windowsPath ">" {
      // Expand location to cover the angle brackets
      return annotate(path.slice(), location());
    }
  / "<" root:angleBracketRoot keys:angleBracketPath ">" {
      return annotate([markers.traverse, root, ...keys], location());
    }
  / "<" keys:angleBracketPath ">" {
      const [head, ...tail] = keys;
      const scope = annotate([markers.scope, head[1]], head.location);
      return annotate([markers.traverse, scope, ...tail], location());
    }

angleBracketRoot
  = "/" {
      return annotate([ops.files, "/"], location());
    }

angleBracketPath
  = @angleBracketKey|0.., "/"| "/"?

// Single key in an angle bracket path, possibly with a trailing slash
angleBracketKey
  = chars:angleBracketPathChar+ slashFollows:slashFollows? {
      // Append a trailing slash if one follows (but don't consume it)
      const key = chars.join("") + (slashFollows ? "/" : "");
      return annotate([ops.literal, key], location());
    }

// A single character in an angle bracket key
angleBracketPathChar
  // Accept anything that doesn't end the angle bracket key or path
  = [^/>\t\n\r]
  / escapedChar

arguments "function arguments"
  = parenthesesArguments
  / pathArguments
  / propertyAccess
  / computedPropertyAccess
  / optional
  / templateLiteral

arrayLiteral "array"
  = "[" __ entries:arrayEntries? __ expectClosingBracket {
      return makeArray(entries ?? [], location());
    }

// A separated list of array entries
arrayEntries
  = entries:arrayEntry|1.., separator| separator? {
      return annotate(entries, location());
    }

arrayEntry
  = spreadElement
  / pipelineExpression
  / &separator {
      // Missing value is allowed
      return annotate([ops.literal, undefined], location());
    }

arrowFunction
  = ("async" __)? "(" __ parameters:paramList? __ ")" __ doubleArrow __ body:expectPipelineExpression {
      parameters ??= annotate([], location());
      return makeLambda(parameters, body, location());
    }
  / parameters:paramSingleton __ doubleArrow __ body:expectPipelineExpression {
      return makeLambda(parameters, body, location());
    }
  / conditionalExpression

bitwiseAndExpression
  = head:equalityExpression tail:(whitespace @bitwiseAndOperator whitespace @equalityExpression)* {
      return tail.reduce(makeBinaryOperation, head);
    }

bitwiseAndOperator
  = @"&" !"&"

bitwiseOrExpression
  = head:bitwiseXorExpression tail:(whitespace @bitwiseOrOperator whitespace @bitwiseXorExpression)* {
      return tail.reduce(makeBinaryOperation, head);
    }

bitwiseOrOperator
  = @"|" !"|"

bitwiseXorExpression
  = head:bitwiseAndExpression tail:(whitespace @bitwiseXorOperator whitespace @bitwiseAndExpression)* {
      return tail.reduce(makeBinaryOperation, head);
    }

bitwiseXorOperator
  = "^"

// A function call: `fn(arg)`, possibly part of a chain of function calls, like
// `fn(arg1)(arg2)(arg3)`.
callExpression "function call"
  = head:uriExpression tail:arguments* {
      return makeCallChain(head, tail, location());
    }

// A comma-separated list of expressions: `x, y, z`
commaExpression
  // The commas are required, but the list can have a single item.
  = list:pipelineExpression|1.., __ "," __ | {
      return list.length === 1
        ? list[0]
        : annotate([ops.comma, ...list], location());
    }

// A single line comment
comment "comment"
  = multiLineComment
  / singleLineComment

computedPropertyAccess
  = computedPropertySpace? "[" expression:expectExpression expectClosingBracket {
      return annotate([markers.property, expression], location());
    }

// An inline space before a computed property access. This is allowed when not
// in shell mode. In shell mode `foo [bar]` should parse as a function call with
// a single argument of an array, not as a property access. In program made, we
// allow an inline space per JavaScript. JavaScript also allows newlines, but we
// disallow those to avoid confusion with array/list/object entry separators.
computedPropertySpace
  = shellMode
  / !shellMode inlineSpace

conditionalExpression
  = condition:logicalOrExpression tail:(__
    "?" __ @shorthandFunction __
    ":" __ @shorthandFunction)?
    {
      if (!tail) {
        return condition;
      }
      const deferred = makeDeferredArguments(tail);
      return annotate([
        ops.conditional,
        condition,
        deferred[0],
        deferred[1]
      ], location());
    }

doubleArrow = "⇒" / "=>"

doubleQuoteString "double quote string"
  = '"' chars:doubleQuoteStringChar* expectDoubleQuote {
    return annotate([ops.literal, chars.join("")], location());
  }

doubleQuoteStringChar
  = !('"' / newLine) @textChar

ellipsis
  = "..."

equalityExpression
  = head:relationalExpression tail:(__ @equalityOperator __ @relationalExpression)* {
      return tail.reduce(makeBinaryOperation, head);
    }

equalityOperator
  = "==="
  / "!=="
  / "=="
  / "!="

escapedChar "backslash-escaped character"
  = "\\0" { return "\0"; }
  / "\\b" { return "\b"; }
  / "\\f" { return "\f"; }
  / "\\n" { return "\n"; }
  / "\\r" { return "\r"; }
  / "\\t" { return "\t"; }
  / "\\v" { return "\v"; }
  / "\\" @.

expectBacktick
  = "`"
  / .? {
      error("Expected closing backtick");
    }

expectClosingBrace
  = "}"
  / .? {
      error(`An object ended without a closing brace, or contained something that wasn't expected.\nThe top level of an object can only contain definitions ("a: b" or "a = b") or spreads ("...a").`);
    }

expectClosingBracket
  = "]"
  / .? {
      error("Expected right bracket");
    }

expectClosingParenthesis
  = ")"
  / .? {
      error("Expected right parenthesis");
    }

expectDoubleQuote
  = '"'
  / .? {
      error("Expected closing quote");
    }

expectExpression
  = expression
  / .? {
      error("Expected an expression");
    }

expectFrontDelimiter
  = frontDelimiter
  / .? {
      error("Expected \"---\"");
    }

expectLeftGuillemet
  = '«'
  / .? {
      error("Expected closing guillemet");
    }

expectRightGuillemet
  = '»'
  / .? {
      error("Expected closing guillemet");
    }

expectSingleQuote
  = "'"
  / .? {
      error("Expected closing quote");
    }

// Required expression
expectPipelineExpression
  = pipelineExpression
  / .? {
      error("Expected an expression");
    }

expectUnaryExpression
  = unaryExpression
  / .? {
      error("Expected an expression");
    }

exponentiationExpression
  = left:unaryExpression right:(whitespace "**" whitespace @exponentiationExpression)? {
      return right ? annotate([ops.exponentiation, left, right], location()) : left;
    }

// A top-level expression, possibly with leading/trailing whitespace
expression
  = __ @commaExpression __

// Marker for the beginning or end of front matter
frontDelimiter
  = "---\n"

// Origami front matter
frontMatterExpression
  // If we detect Origami front matter, we need to see an expression
  = frontDelimiter &{
    return isOrigamiFrontMatter(input.slice(location().end.offset))
  } @expectExpression expectFrontDelimiter

frontMatterText
  = chars:( !frontDelimiter @. )* {
    return chars.join("");
  }

frontMatterYaml "YAML front matter"
  = frontDelimiter yaml:frontMatterText frontDelimiter {
    return makeYamlObject(yaml, location());
  }

// An expression in parentheses: `(foo)`
group "parenthetical group"
  = "(" expression:expectExpression expectClosingParenthesis {
    return annotate(expression, location());
  }

guillemetString "guillemet string"
  = "«" chars:guillemetStringChar* expectRightGuillemet {
      return annotate([ops.literal, chars.join("")], location());
    }
  / "»" chars:guillemetStringChar* expectLeftGuillemet {
      return annotate([ops.literal, chars.join("")], location());
    }

guillemetStringChar
  = !("«" / "»" / newLine) @textChar

// A host identifier that may include a colon and port number: `example.com:80`.
// This is used as a special case at the head of a path, where we want to
// interpret a colon as part of a text identifier.
host "HTTP/HTTPS host"
  = name:hostname port:port? slashFollows:slashFollows? {
      const portText = port ?? "";
      const slashText = slashFollows ? "/" : "";
      const host = name + portText + slashText;
      return annotate([ops.literal, host], location());
    }

hostname
  = key {
    return text();
  }

// JavaScript-compatible identifier
identifier
  = id:$( identifierStart identifierPart* ) {
    return id;
  }

// Identifier as a literal
identifierLiteral
  = id:identifier {
      return annotate([ops.literal, id], location());
    }

// Continuation of a JavaScript identifier
// https://tc39.es/ecma262/multipage/ecmascript-language-lexical-grammar.html#prod-IdentifierPart
identifierPart "JavaScript identifier continuation"
  = char:. &{ return char.match(/[$_\p{ID_Continue}]/u) }

// Start of a JavaScript identifier
// https://tc39.es/ecma262/multipage/ecmascript-language-lexical-grammar.html#prod-IdentifierStart
identifierStart "JavaScript identifier start"
  = char:. &{ return char.match(/[$_\p{ID_Start}]/u) }

// A single argument for an implicit parens call. This differs from
// `parenthesesArgument` in that the term can't be a pipeline.
implicitParenthesesArgument
  = "..." arg:shorthandFunction {
      return annotate([markers.spread, arg], location());
    }
  / shorthandFunction

// A separated list of arguments for an implicit parens call.
implicitParenthesesArgumentList "list"
  = args:implicitParenthesesArgument|1.., separator| separator? {
      return annotate(args, location());
    }
    
// A separated list of values for an implicit parens call. 
implicitParenthesesArguments
  = shellMode inlineSpace+ @implicitParenthesesArgumentList

implicitParenthesesCallExpression "function call with implicit parentheses"
  = head:arrowFunction args:implicitParenthesesArguments? {
      return args ? makeCall(head, args, location()) : head;
    }

inlineSpace
  = [ \t]

// A key in a path or an expression that looks like one
key
  = keyCharStart keyChar* {
    return text();
  }

// Character after the first in a key
keyChar
  = keyCharStart
  // Also allow some math operators (not slash)
  / "!"
  / "%"
  / "&"
  / "*"
  / "+"
  / "^"
  / "|"
  / minus

// First character in a key
keyCharStart
  // All JS identifier characters
  = char:. &{ return char.match(/[$_\p{ID_Continue}]/u) }
  / "." !".." // a dot, but not a spread/rest operator
  / "@"
  / "~"

logicalAndExpression
  = head:bitwiseOrExpression tail:(__ "&&" __ @bitwiseOrExpression)* {
      return tail.length === 0
        ? head
        : annotate(
          [ops.logicalAnd, head, ...makeDeferredArguments(tail)],
          location()
        );
    }

logicalOrExpression
  = head:nullishCoalescingExpression tail:(__ "||" __ @nullishCoalescingExpression)* {
      return tail.length === 0
        ? head
        : annotate(
          [ops.logicalOr, head, ...makeDeferredArguments(tail)],
          location()
        );
    }

// Unary or binary minus operator
minus
  // Don't match a front matter delimiter or pipeline operator. For some reason,
  // the negative lookahead !"--\n" doesn't work.
  = @"-" !"-\n" !">"

multiLineComment
  = "/*" (!"*/" .)* "*/" { return null; }

multiplicativeExpression
  = head:exponentiationExpression tail:(whitespace @multiplicativeOperator whitespace @exponentiationExpression)* {
      return tail.reduce(makeBinaryOperation, head);
    }

multiplicativeOperator
  = "*"
  / "/"
  / "%"

// A new expression: `new Foo()`
newExpression
  = "new" __ head:pathLiteral tail:parenthesesArguments? {
      const args = tail?.[0] !== undefined ? tail : [];
      return annotate([ops.construct, head, ...args], location());
    }
  / "new:" head:pathLiteral tail:parenthesesArguments {
      const args = tail?.[0] !== undefined ? tail : [];
      return annotate([ops.construct, head, ...args], location());
    }

newLine
  = "\n"
  / "\r\n"
  / "\r"

number
  = numberBigInt
  / numberStandard {
      const stripped = text().replace("_", ""); // remove underscores
      return Number(stripped);
    }

numberBigInt
  = digits:numberDecimalDigits "n"  {
      const stripped = digits.replace("_", ""); // remove underscores
      return BigInt(stripped);
    }

numberBinary
  = "0" [bB] digits:[01_]+

numberDecimal
  = numberDecimalDigits? "." numberDecimalDigits numberExponent?
  / numberDecimalDigits numberExponent?

numberDecimalDigits
  = [0-9]([_]*[0-9])* {
    return text();
  }

numberExponent
  = [eE] [+\-]? digits:numberDecimalDigits

numberHex
  = "0" [xX] digits:[0-9a-fA-F_]+

// A number
numberLiteral "number"
  = number:number {
      return annotate([ops.literal, number], location());
    }

numberOctal
  = "0" [oO] digits:[0-7]+

// Any number that can be parsed with Number(); i.e., not a bigint
numberStandard
  = numberBinary
  / numberOctal
  / numberHex
  / numberDecimal

nullishCoalescingExpression
  = head:logicalAndExpression tail:(__ "??" __ @logicalAndExpression)* {
      return tail.length === 0
        ? head
        : annotate(
          [ops.nullishCoalescing, head, ...makeDeferredArguments(tail)],
          location()
        );
    }

// An object literal: `{foo: 1, bar: 2}`
objectLiteral "object literal"
  = "{" __ entries:objectEntries? __ expectClosingBrace {
      return makeObject(entries ?? [], location());
    }

// A separated list of object entries
objectEntries
  = entries:objectEntry|1.., separator| separator? {
      return annotate(entries, location());
    }

objectEntry
  = spreadElement
  / objectProperty
  / objectGetter
  / objectShorthandProperty

// A getter definition inside an object literal: `foo = 1`
objectGetter "object getter"
  = key:objectKey __ "=" __ pipeline:expectPipelineExpression {
      const getter = annotate([ops.getter, pipeline], location());
      return annotate([key, getter], location());
    }

objectHiddenKey
  = hiddenKey:("(" objectPublicKey ")") { return hiddenKey.join(""); }

objectKey "object key"
  = objectHiddenKey
  / objectPublicKey

// A property definition in an object literal: `x: 1`
objectProperty "object property"
  = key:objectKey __ ":" __ pipeline:expectPipelineExpression {
      return annotate([key, pipeline], location());
    }

// A shorthand reference inside an object literal: `foo`
objectShorthandProperty "object identifier"
  = path:angleBracketLiteral {
      const lastKey = path.at(-1)[1];
      return annotate([lastKey, path], location());
    }
  / path:windowsPath {
      const lastKey = path.at(-1)[1];
      return annotate([lastKey, path], location());
    }
  / path:pathLiteral {
      const lastKey = path[0] === ops.unpack
        // [ops.unpack, [markers.traverse, [markers.reference, lastKey]]]
        ? path[1][1][1]
        // [markers.traverse, ..., [markers.reference, lastKey]
        : path.at(-1)[1];
      return annotate([lastKey, path], location());
    }

objectPublicKey
  = "[" __ @pipelineExpression __ expectClosingBracket
  / key:key slash:"/"? {
      return text();
    }
  / string:stringLiteral {
      // Remove `ops.literal` from the string code
      return string[1];
    }

// Optional chaining
optional
  = __ "?." args:parenthesesArguments {
      return annotate([ops.optional, args], location());
    }
  / __ "?." access:computedPropertyAccess {
      return annotate([ops.optional, access], location());
    }
  / __ "?." whitespaceOptionalForProgram property:identifierLiteral {
      const propertyAccess = annotate([markers.property, property], location());
      return annotate([ops.optional, propertyAccess], location());
    }

paramArray
  = "[" __ entries:paramArrayEntries __ "]" {
      return annotate([markers.paramArray, ...entries], location());
    }

// A list of parameters inside array destructuring: `a, b` in `([a, b]) => a + b`
// Different than top-level parameters because elements can be elided: `a, , b`
paramArrayEntries
  = entries:paramArrayEntry|1.., separator| rest:(separator @paramRest?)? {
      if (rest) {
        entries.push(rest);
      }
      return annotate(entries, location());
    }
  / rest:paramRest {
      return annotate([rest], location());
    }

// Single parameter in a function's parameter list
param
  = paramNameWithInitilializer
  / pattern:paramBindingPattern initializer:paramInitializer? {
      return initializer
        ? annotate([markers.paramInitializer, pattern, initializer], location())
        : pattern;
    }

paramArrayEntry
  = param
  / &separator {
      // Missing value is allowed
      return undefined;
    }

paramBindingPattern
  = paramArray
  / paramObject

paramInitializer
  = __ "=" __ @pipelineExpression

// A list of lambda parameters inside the parentheses: `a, b` in `(a, b) => a + b`
paramList
  = entries:param|1.., separator| rest:(separator @paramRest?)? {
      if (rest) {
        entries.push(rest);
      }
      return annotate(entries, location());
    }
  / rest:paramRest {
      return annotate([rest], location());
    }

// A single name in a parameter list: `a` in `a, b`
paramName
  = key:key {
      return annotate([markers.paramName, key], location());
    }

paramNameWithInitilializer
  = name:paramName initializer:paramInitializer? {
      return initializer
        ? annotate([markers.paramInitializer, name, initializer], location())
        : name;
    }

// Object binding pattern in function parameter: `{ a, b: c }`
paramObject
  = "{" __ entries:paramObjectEntries? __ "}" {
      return annotate([markers.paramObject, ...(entries ?? [])], location());
    }

// A separated list of parameter object entries inside the curly braces
paramObjectEntries
  = entries:paramObjectEntry|1.., separator| rest:(separator @paramRest)? {
      if (rest) {
        entries.push(rest);
      }
      return annotate(entries, location());
    }
  / rest:paramRest {
      return annotate([rest], location());
    }

// An entry in a parameter object: `a: b` in `{ a: b }`
paramObjectEntry
  = key:objectPublicKey __ ":" __ param:param {
      return annotate([key, param], location());
    }
  / name:paramName initializer:paramInitializer? {
      const binding = initializer
        ? annotate([markers.paramInitializer, name, initializer], location())
        : name;
      return annotate([name[1], binding], location());
    }

// Optional rest parameter for param array or object
paramRest
  = "..." __ param:param {
    return annotate([markers.paramRest, param], location());
    }

// A lambda parameter list with a single identifier with no parentheses:
// `x` in `x => x + 1`
paramSingleton
  = param:paramName {
      return annotate([param], location());
    }

// A single argument inside parentheses
parenthesesArgument
  = "..." arg:pipelineExpression {
      return annotate([markers.spread, arg], location());
    }
  / pipelineExpression

// A separated list of arguments inside parentheses
parenthesesArgumentList "list"
  = args:parenthesesArgument|1.., separator| separator? {
      return annotate(args, location());
    }

// Function arguments in parentheses
parenthesesArguments "function arguments in parentheses"
  = inlineSpace* "(" __ list:parenthesesArgumentList? __ expectClosingParenthesis {
      return annotate(list ?? [], location());
    }

// A slash-separated path of keys that follows a call target, such as the path
// after the slash in `(x)/y/z`
pathArguments
  = "/" keys:pathKeys? {
      const args = keys ?? [];
      return annotate([markers.traverse, ...args], location());
    }

// Sequence of keys that may each have trailing slashes
pathKeys
  = pathSegment|1..|
  
// A path without angle brackets
pathLiteral
  = keys:pathKeys {
      return makePath(keys);
    }

// A path key with an optional trailing slash
pathSegment
  = key:key "/"? {
      return annotate([ops.literal, text()], location());
    }
  // A single slash is a path key
  / "/" {
      return annotate([ops.literal, text()], location());
    }

// A pipeline that starts with a value and optionally applies a series of
// functions to it.
pipelineExpression
  = head:shorthandFunction tail:(__ singleArrow __ @shorthandFunction)* {
      return annotate(
        tail.reduce((arg, fn) => makePipeline(arg, fn, location()), head),
        location()
      );
    }

port
  = ":" [0-9]+ {
    return text();
  }

primary
  // The following start with distinct characters
  = stringLiteral
  / arrayLiteral
  / objectLiteral
  / group
  / angleBracketLiteral
  / regexLiteral
  / templateLiteral

  // These are more ambiguous
  / @numberLiteral !keyChar // numbers + chars would be a key
  / windowsPath
  / pathLiteral

// Top-level Origami progam with possible shebang directive (which is ignored)
program "Origami program"
  = shebang? @expression

programMode
  = &{ return options.mode === "program" }

propertyAccess
  = whitespaceOptionalForProgram "." whitespaceOptionalForProgram property:identifierLiteral {
    return annotate([markers.property, property], location());
  }

regexFlags
  = flags:[gimuy]* {
      return flags.join("");
    }

regexLiteral
  = "/" chars:regexLiteralChar* "/" flags:regexFlags? {
      const regex = new RegExp(chars.join(""), flags);
      return annotate([ops.literal, regex], location());
    }

regexLiteralChar
  = char:escapedChar {
    return `\\${char}`;
  }
  / [^/\n\r] // No unescaped slashes or newlines

relationalExpression
  // We disallow a newline before the relational operator to support a newline
  // as a separator in an object literal that has an object shorthand property
  // with an angle bracket path. Otherwise the opening angle bracket would be
  // interpreted as a relational operator. In shell mode we require a space to
  // avoid ambiguity with an angle bracket literal as an argument in an implicit
  // parentheses call.
  = head:shiftExpression tail:(inlineSpace @relationalOperator whitespaceRequiredForShell @shiftExpression)* {
      return tail.reduce(makeBinaryOperation, head);
    }

relationalOperator
  = "<="
  / "<"
  / ">="
  / ">"
  / "instanceof" &[\s] // ensure `instanceof` is followed by whitespace
  / "in" &[\s] // ensure `in` is followed by whitespace

separator
  = __ "," __
  / @whitespaceWithNewLine

shebang
  = "#!" [^\n\r]* { return null; }

shellMode
  = &{ return options.mode === "shell" }

shiftExpression
  = head:additiveExpression tail:(__ @shiftOperator __ @additiveExpression)* {
      return tail.reduce(makeBinaryOperation, head);
    }

shiftOperator
  = "<<"
  / ">>>"
  / ">>"

// A shorthand lambda expression: `=foo(_)`
shorthandFunction "lambda function"
  // Avoid a following equal sign (for an equality)
  = (shellMode / programMode) "=" !"=" __ body:implicitParenthesesCallExpression {
      if (options.mode === "program") {
        throw new Error("Parse error: shorthand function syntax isn't allowed in Origami programs. Use arrow syntax instead.");
      }
      const underscore = annotate([markers.paramName, "_"], location());
      const parameters = annotate([underscore], location());
      return makeLambda(parameters, body, location());
    }
  / implicitParenthesesCallExpression

singleArrow
  = "→"
  / "->"

singleLineComment
  = "//" [^\n\r]* { return null; }

singleQuoteString "single quote string"
  = "'" chars:singleQuoteStringChar* expectSingleQuote {
    return annotate([ops.literal, chars.join("")], location());
  }

singleQuoteStringChar
  = !("'" / newLine) @textChar

// Used for an initial slash in a protocol expression
slash
  = slashFollows {
    return annotate([ops.literal, "/"], location());
  }

// One or more consecutive slashes
slashes
  = "/"+ {
      return annotate([ops.literal, "/"], location());
    }

// Check whether next character is a slash without consuming input
slashFollows
  // This expression returned `undefined` if successful; we convert to `true`
  = &"/" {
      return true;
    }

spreadElement
  = ellipsis __ value:expectPipelineExpression {
      return annotate([markers.spread, value], location());
    }

stringLiteral "string"
  = doubleQuoteString
  / singleQuoteString
  / shellMode @guillemetString

// The body of a template document is a kind of template literal that can
// contain backticks at the top level.
templateBody "template"
  = head:templateBodyText tail:(templateSubstitution templateBodyText)* {
      return makeTemplate(ops.templateIndent, head, tail, location());
    }

// Template document bodies can contain backticks at the top level
templateBodyChar
  = !("${") @textChar

templateBodyText "template text"
  = chars:templateBodyChar* {
      return annotate([ops.literal, chars.join("")], location());
    }

templateDocument "template document"
  = front:frontMatterExpression __ body:templateBody {
      return annotate(applyMacro(front, "_template", body), location());
    }
  / front:frontMatterYaml body:templateBody {
      return makeDocument(front, body, location());
    }
  / body:templateBody {
      if (options.front) {
        return makeDocument(options.front, body, location());
      }
      const underscore = annotate([markers.paramName, "_"], location());
      const parameters = annotate([underscore], location());
      return makeLambda(parameters, body, location());
    }

// A backtick-quoted template literal
templateLiteral "template literal"
  = "`" head:templateLiteralText tail:(templateSubstitution templateLiteralText)* expectBacktick {
      return makeTemplate(ops.templateText, head, tail, location());
    }

templateLiteralChar
  = !("`" / "${") @textChar

// Plain text in a template literal
templateLiteralText
  = chars:templateLiteralChar* {
      return annotate([ops.literal, chars.join("")], location());
    }

// A substitution in a template literal: `${x}`
templateSubstitution "template substitution"
  = "${" expression:expectExpression "}" {
      return annotate(expression, location());
    }

textChar
  = escapedChar
  / .

// A unary prefix operator: `!x`
unaryExpression
  = operator:unaryOperator __ expression:expectUnaryExpression {
      return makeUnaryOperation(operator, expression, location());
    }
  / callExpression

unaryOperator
  = "!"
  / "+"
  / @"~" ![\/\)\]\}]  // don't match `~/` or end of term
  / minus
  / @"await" &whitespaceOrParenthesis
  / @"typeof" &whitespaceOrParenthesis
  / @"void" &whitespaceOrParenthesis

// URI
uri
  // Double slashes after colon: `https://example.com/index.html`
  = scheme:uriScheme "//" host:host path:("/" uriPath)? {
      const rest = path ? path[1] : [];
      const keys = annotate([host, ...rest], location());
      return makeCall(scheme, keys, location());
    }
  // No slashes after colon: `files:assets`
  / scheme:uriScheme keys:pathKeys {
      return makeCall(scheme, keys, location());
    }

// URI expression
uriExpression
  = uri
  / newExpression
  / primary

// A single key in a path, possibly with trailing slash: `a/`, `b`
uriKey
  = chars:uriKeyChar+ "/"? {
      return annotate([ops.literal, text()], location());
    }
  / "/" {
    // A single slash is a path key
    return annotate([ops.literal, ""], location());
    }

// A single character in a URI key
uriKeyChar
  // Accept anything except whitespace (see notes for `whitespace` term),
  // brackets, comma, or slash
  = char:[^/,\(\[\{\)\]\}] !&{ return /\s/.test(char); } { return char; }
  / escapedChar

// A slash-separated path of keys: `a/b/c`
uriPath "slash-separated path"
  = keys:uriKey|1..| {
      return annotate(keys, location());
    }

// URI scheme, commonly called a protocol
// See https://datatracker.ietf.org/doc/html/rfc3986#section-3.1
uriScheme
  = [a-z][a-z0-9+-.]*[:] {
      return annotate([markers.global, text()], location());
    }

whitespace
  = (whitespaceChar / comment)+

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
  = shellMode whitespace
  / programMode __

whitespaceOrParenthesis
  = whitespace
  / "("

whitespaceWithNewLine
  = inlineSpace* comment? newLine __

// Windows drive letter: `C:\`
windowsDriveLetter
  = head:[a-zA-Z] ":" slash:"\\"+ {
    return annotate([ops.files, head + ":/"], location());
  }

windowsOptionalBackslash
  // Any number of backslashes get mapped to forward slash
  = "\\"+ {
    return "/";
  }
  / !"\\" {
    return "";
  }

windowsPath
  = head:windowsPathHead tail:windowsPathSegment|0..| {
      return annotate([markers.traverse, head, ...tail], location());
    }

windowsPathHead
  = windowsDriveLetter
  / windowsRelativePathHead
  / windowsUncPathHead

windowsPathKey
  = windowsPathKeyChar+ {
      return text();
    }

// A character in a Windows path, which rejects:
// - Path separators: \ /
// - Invalid Windows filename characters: : * ? " < > |
// - ASCII control characters: U+0000–U+001F
windowsPathKeyChar
  = [^\\/:*?"<>|\x00-\x1F]

windowsPathSegment
  = key:windowsPathKey slash:windowsOptionalBackslash {
    return annotate([ops.literal, key + slash], location());
  }

windowsRelativePathHead
  // The longer `..` must come before `.`.
  = head:(".." / ".") slash:"\\"+ {
      return annotate([markers.scope, head + "/"], location());
    }

// The start of a UNC path: `\\server`
windowsUncPathHead
  = "\\\\" server:windowsPathKey "\\" {
      const text = `//${server}/`;
      return annotate([ops.files, text], location());
    }
