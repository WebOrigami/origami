/**
 * Code generator for the new Origami compiler.
 *
 * Converts an ESTree-compatible AST into an Origami instruction array.
 */

import { trailingSlash } from "@weborigami/async-tree";
import SystemCacheMap from "../cache/SystemCacheMap.js";
import { ops } from "../runtime/internal.js";

export const LOCAL_KEYS = 1;
export const LOCAL_PARAMS = 2;

/**
 * Generate an instruction array from an AST.
 *
 * @param {any} node - An ESTree-compatible AST node
 * @param {{ cachePath?: string, globals?: any }} context
 * @returns {any} An Origami instruction array or value
 */
export default function gen(node, context = {}) {
  if (!node || typeof node !== "object") {
    throw new Error(
      `Expected an AST node, but got ${node === null ? "null" : typeof node}`,
    );
  }

  const generator = generators[node.type];
  if (!generator) {
    throw new Error(`Unknown AST node type: ${node.type}`);
  }

  return generator(node, context);
}

const generators = {
  ArrayExpression(node, context) {
    const { codes, hasSpreads } = codesForListWithSpreads(
      node.elements,
      context,
    );
    return hasSpreads ? [ops.flat, ...codes] : codes[0];
  },

  ArrowFunctionExpression(node, context) {
    const { params, body } = node;

    // Create parameter bindings
    const paramBaseCode = [ops.params, 0]; // gets current stack frame
    const paramBindings = generateArrayBindings(params, paramBaseCode, context);

    // Calculate function `length` (number of expected arguments). This is the
    // number of parameters up to the first default value or rest parameter.
    let length = 0;
    for (const param of params) {
      if (param.type === "AssignmentPattern" || param.type === "RestElement") {
        // Default value or rest parameter: stop counting
        break;
      }
      length++;
    }

    // Generate body with new locals scope
    const names = paramBindings.map(([name]) => name);
    const newContext = addLocalsToContext(context, LOCAL_PARAMS, names);
    const bodyCode = gen(body, newContext);

    return [ops.lambda, length, paramBindings, bodyCode];
  },

  BinaryExpression(node, context) {
    const { operator, left, right } = node;
    const binaryOps = {
      "!=": ops.notEqual,
      "!==": ops.notStrictEqual,
      "%": ops.remainder,
      "&": ops.bitwiseAnd,
      "*": ops.multiplication,
      "**": ops.exponentiation,
      "+": ops.addition,
      "-": ops.subtraction,
      "/": ops.division,
      "<": ops.lessThan,
      "<<": ops.shiftLeft,
      "<=": ops.lessThanOrEqual,
      "==": ops.equal,
      "===": ops.strictEqual,
      ">": ops.greaterThan,
      ">=": ops.greaterThanOrEqual,
      ">>": ops.shiftRightSigned,
      ">>>": ops.shiftRightUnsigned,
      "^": ops.bitwiseXor,
      "|": ops.bitwiseOr,
      in: ops.inOperator,
      instanceof: ops.instanceOf,
    };
    const binaryOp = binaryOps[operator];
    if (!binaryOp) {
      throw new Error(`Unsupported binary operator: ${operator}`);
    }
    const leftCode = gen(left, context);
    const rightCode = gen(right, context);
    return [binaryOp, leftCode, rightCode];
  },

  CallExpression(node, context) {
    const { callee, arguments: args, optional } = node;
    const calleeCode = gen(callee, context);

    const { codes, hasSpreads } = codesForListWithSpreads(args, context);

    if (hasSpreads) {
      if (optional) {
        // Wrap optional calls
        return generateOptionalWrapper(calleeCode, (paramCode) => {
          return [ops.apply, paramCode, [ops.flat, ...codes]];
        });
      } else {
        // Simple call with spreads
        return [ops.apply, calleeCode, [ops.flat, ...codes]];
      }
    } else {
      // No spreads, don't actually need the ops.array in the single group.
      const [_, ...argsCode] = codes[0];
      if (optional) {
        // Wrap optional calls so they only complete if callee exists
        return generateOptionalWrapper(calleeCode, (paramCode) => {
          return [paramCode, ...argsCode];
        });
      } else {
        // Simple call
        return [calleeCode, ...argsCode];
      }
    }
  },

  // This is just a wrapper for ESTree compliance
  ChainExpression(node, context) {
    // Delegate to the inner expression
    return gen(node.expression, context);
  },

  ConditionalExpression(node, context) {
    const { test, consequent, alternate } = node;
    // TODO: Implement standard JS short-circuiting by wrapping consequent and
    // alternate in ArrowFunctionExpression similar to LogicalExpression.
    // For now, preserve old compiler behavior for backward compat.
    const testCode = gen(test, context);
    const consequentCode = gen(consequent, context);
    const alternateCode = gen(alternate, context);
    return [ops.conditional, testCode, consequentCode, alternateCode];
  },

  FileReference(node, context) {
    const [head, ...tail] = node.path;
    const headCode = generateScopeReference(head, context);
    const tailCodes = tail.map((key) => [ops.literal, key]);
    return [headCode, ...tailCodes];
  },

  Literal(node, context) {
    return node.value;
  },

  LogicalExpression(node, context) {
    const { operator, left, right } = node;
    const logicalOps = {
      "&&": ops.logicalAnd,
      "??": ops.nullishCoalescing,
      "||": ops.logicalOr,
    };
    const logicalOp = logicalOps[operator];
    if (!logicalOp) {
      throw new Error(`Unsupported logical operator: ${operator}`);
    }
    const leftCode = gen(left, context);
    const rightCode = gen(right, context);

    // Wrap right-hand side in a lambda so the op can conditionally execute it
    const rightCodeWrapped = [ops.lambda, 0, [], rightCode];

    return [logicalOp, leftCode, rightCodeWrapped];
  },

  MemberExpression(node, context) {
    // Flatten AST into a chain of member accesses
    const chain = memberAccessChain(node);
    // The first node holds the base `object` to which the chain is applied
    const baseObject = chain[0].object;
    const baseCode = gen(baseObject, context);
    return generateAccessChain(baseCode, chain, context);
  },

  NewExpression(node, context) {
    const { callee, arguments: args } = node;
    const calleeCode = gen(callee, context);
    const argCodes = args.map((arg) => gen(arg, context));
    return [ops.construct, calleeCode, ...argCodes];
  },

  ObjectExpression(node, context) {
    const inlined = inlineObjectExpressions(node.properties);

    // Add the keys of this object as context locals
    const names = inlined
      .filter((prop) => prop.type === "Property")
      .map((prop) => prop.key);
    const newContext = addLocalsToContext(context, LOCAL_KEYS, names);

    const { codes, hasSpreads } = codesForListWithSpreads(inlined, newContext);

    if (hasSpreads) {
      if (codes.length === 0) {
        return [ops.object, null];
      } else if (codes.length === 1) {
        // Single spread equates to unpack
        return [ops.unpack, codes[0]];
      } else {
        // Merge multiple spreads/objects
        return generateMergedObject(codes);
      }
    } else {
      // No spreads, just use first group
      return [ops.object, null, ...codes[0].slice(1)];
    }
  },

  PathExpression(node, context) {
    const { head, keys } = node;
    const headCode = gen(head, context);

    if (keys.length === 0) {
      // Source looks like `(expr)/`, which implies unpack
      return [ops.unpack, headCode];
    }

    const lastKey = keys.at(-1);
    if (lastKey && trailingSlash.has(lastKey)) {
      // Last key has slash; use ops.path to handle directory creation
      return [ops.path, headCode, ...keys];
    }

    if (
      headCode[0] instanceof Array &&
      (headCode[0][0] === ops.params || headCode[0][0] === ops.inherited)
    ) {
      // Extend this ops.params or ops.inherited call
      return [...headCode, ...keys];
    }

    // Basic traversal
    return [headCode, ...keys];
  },

  // Property key/value in an object; not a complete expression but nevertheless
  // produces the [keyCode, valueCode] needed by ObjectExpression.
  Property(node, context) {
    let keyCode;

    let definingKey = null;
    if (typeof node.key === "string") {
      // Use string key as is
      keyCode = node.enumerated === false ? `(${node.key})` : node.key;
      definingKey = trailingSlash.remove(node.key);
    } else if (node.key.type === "Literal") {
      // Convert numeric keys to strings for consistency with JavaScript
      keyCode = String(node.key.value);
    } else if (node.key.type === "ComputedPropertyName") {
      // For computed properties, generate the expression code
      keyCode = gen(node.key.expression, context);
    } else {
      throw new Error(`Unsupported property key type: ${node.key.type}`);
    }

    const keys = context.locals?.at(-1);
    if (!keys) {
      throw new Error("No local context available to define key");
    }

    // Prevent key from being used as a local reference within its own value by
    // temporarily marking it in the local context as the key being defined.
    keys.definingKey = definingKey;
    let valueCode = gen(node.value, context);
    delete keys.definingKey;

    if (node.kind === "get") {
      // Only define getter if the value is a complex expression
      if (valueCode instanceof Array) {
        valueCode = [ops.getter, valueCode];
      }
    }

    return [keyCode, valueCode];
  },

  Reference(node, context) {
    const { name } = node;

    if (name === "_template" && context._template) {
      // Special case of a `_template` reference in a template document
      return gen(context._template, context);
    }

    // Try the whole name as a local or global reference
    let code = generateLocalOrGlobalReference(name, context);
    if (code) {
      return code;
    }

    // Try the name as a compound reference x.y.z
    code = generateCompoundReference(name, context);
    if (code) {
      return code;
    }

    // Must be an external scope reference
    return generateScopeReference(name, context);
  },

  SequenceExpression(node, context) {
    const { expressions } = node;
    const codes = expressions.map((expr) => gen(expr, context));
    return [ops.comma, ...codes];
  },

  TaggedTemplateExpression(node, context) {
    // Generate a standard template literal with [ops.templateText, ...]
    const templateCode = gen(node.quasi, context);

    // Overwrite the standard ops.templateText with the custom tag
    templateCode[0] = gen(node.tag, context);

    return templateCode;
  },

  TemplateDocument(node, context) {
    const { front, template } = node;

    // Add the template to the context as `_template` and then generate the code
    // for the front expression.
    const _template =
      front?.type && front.type !== "DataExpression" ? template : null;
    const newContext = { ...context, _template };

    if (front === null) {
      // Simple template with no front matter
      return gen(template, newContext);
    } else if (front.type === "DataElement") {
      // YAML object, convert an ObjectExpression AST node
      const properties = Object.entries(front.data).map(([key, value]) => ({
        type: "Property",
        kind: "init",
        key,
        value: {
          type: "Literal",
          value,
        },
      }));
      // Add a property for the body
      properties.push({
        type: "Property",
        kind: "init",
        key: "_body",
        value: template,
      });
      const objectAst = { type: "ObjectExpression", properties };
      // Generate the code for the object
      return gen(objectAst, newContext);
    } else {
      // Template with Origami front matter expression
      return gen(front, newContext);
    }
  },

  TemplateLiteral(node, context) {
    const { quasis, expressions } = node;
    const quasisCodes = quasis.map((quasi) => quasi.value.raw);
    const expressionsCodes = expressions.map((expr) => gen(expr, context));

    const templateOp =
      "_template" in context ? ops.templateIndent : ops.templateText;

    return [templateOp, [ops.literal, quasisCodes], ...expressionsCodes];
  },

  UnaryExpression(node, context) {
    const { operator, argument } = node;
    const unaryOps = {
      "!": ops.logicalNot,
      "+": ops.unaryPlus,
      "-": ops.unaryMinus,
      "~": ops.bitwiseNot,
      typeof: ops.typeOf,
      void: ops.voidOp,
    };
    const unaryOp = unaryOps[operator];
    if (!unaryOp) {
      throw new Error(`Unsupported unary operator: ${operator}`);
    }
    const argCode = gen(argument, context);
    return [unaryOp, argCode];
  },

  UriLiteral(node, context) {
    const { scheme, authority, path } = node;
    const globals = context.globals ?? {};
    const callee = globals[scheme];
    if (!callee) {
      throw new Error(`No handler for URI scheme: ${scheme}`);
    }
    const authorityText = authority
      ? `${authority.host}${authority.port ? `:${authority.port}` : ""}`
      : null;

    const keys = path?.slice() ?? [];
    if (authorityText) {
      keys.unshift(authorityText);
    }
    const args = keys.map((key) => [ops.literal, key]);
    return [callee, ...args];
  },
};

/**
 * This helper supports three cases where an AST holds a list of elements, some
 * of which might be a SpreadElement: arrays, objects, and function arguments.
 *
 * This function groups consecutive non-spread elements together. The code for
 * each individual element is generated, and the results are returned as
 * [ops.array, ...codes].
 *
 * For SpreadElement nodes, this helper generates the code for their individual
 * `argument` values.
 *
 * This returns an array of generated codes for the groups/spreads, plus a
 * `hasSpreads` flag indicating whether any SpreadElement nodes were
 * encountered.
 *
 * Example: if an array has [a, b, ...c, d], it will group [a, b] together, get
 * the argument of the spread c, and finally group [d]. The code for the two
 * groups and the spread will be generated and returned as `codes`, along with
 * `hasSpreads` set to true because a spread was encountered.
 */
function codesForListWithSpreads(elements, context) {
  const codes = [];
  let currentGroup = [ops.array];
  let hasSpreads = false;

  for (const element of elements) {
    if (element.type === "SpreadElement") {
      hasSpreads = true;
      if (currentGroup.length > 1) {
        codes.push(currentGroup);
        currentGroup = [ops.array];
      }
      codes.push(gen(element.argument, context));
    } else {
      const elementCode = gen(element, context);
      currentGroup.push(elementCode);
    }
  }

  if (elements.length === 0 || currentGroup.length > 1) {
    // Generate code for an empty list or the final group
    codes.push(currentGroup);
  }

  return { codes, hasSpreads };
}

// Add new locals to the context
function addLocalsToContext(context, type, names) {
  const locals = [...(context.locals || []), { type, names }];
  return { ...context, locals };
}

// Return the type and depth of a local variable if found in the context,
// otherwise null
function findLocal(key, context) {
  const locals = context.locals ?? [];
  const normalized = trailingSlash.remove(key);
  let paramDepth = 0;
  let inheritedDepth = 0;
  for (let i = locals.length - 1; i >= 0; i--) {
    const { definingKey, names, type } = locals[i];
    if (key !== definingKey) {
      const local = names.find(
        (name) => trailingSlash.remove(name) === normalized,
      );
      if (local) {
        const depth = type === LOCAL_PARAMS ? paramDepth : inheritedDepth;
        return { type, depth };
      }
    }
    if (type === LOCAL_PARAMS) {
      paramDepth++;
    } else {
      inheritedDepth++;
    }
  }
  return null;
}

/**
 * Apply a chain of property accesses to a base code value.
 *
 * This handles the first item in the chain, then calls another function (which
 * could be itself recursively) to handle the rest.
 */
function generateAccessChain(baseCode, chain, context) {
  if (chain.length === 0) {
    return baseCode;
  }

  // Get the next access in the chain
  const access = chain.shift();

  // Construct the code required to access that property key
  const keyCode = access.computed
    ? gen(access.property, context)
    : access.property.name;

  if (access.optional) {
    return generateOptionalAccess(baseCode, keyCode, chain, context);
  } else {
    // Get the property from the base code, recurse to continue chain
    const newBaseCode = [ops.property, baseCode, keyCode];
    return generateAccessChain(newBaseCode, chain, context);
  }
}

/**
 * Generate code for an arrow function's top-level parameters or an array
 * destructuring pattern.
 */
function generateArrayBindings(params, baseCode, context) {
  return params.flatMap((param, index) => {
    if (!param) {
      // Skip null holes in array patterns
      return [];
    }

    // Add the parameter index to the context
    const newContext = { ...context, paramIndex: index };
    return generateParamBindings(param, [baseCode, index], newContext);
  });
}

function generateCompoundReference(name, context) {
  const parts = name.split(".");
  if (parts.length === 1) {
    // Not a compound reference
    return null;
  }

  // Check first part to see if it's a global or local parameter
  const [head, ...tail] = parts;
  const headCode = generateLocalOrGlobalReference(head, context);
  if (headCode === null) {
    // Head isn't global/parameter reference, so not a compound reference
    return null;
  }

  // Special case: ignore compound references that start with Dev globals. In
  // shell mode we add the Dev members directly to the globals so that, e.g.,
  // Dev.copy can be invoked with `copy`. But we don't want a reference like
  // `copy.js` as a reference to the `js` property of the `copy` method.

  // TODO

  let result = headCode;

  // Process the remaining parts as property accesses
  while (tail.length > 0) {
    const part = tail.shift();
    result = [ops.property, result, part];
  }

  return result;
}

function generateLocalOrGlobalReference(name, context) {
  const normalized = trailingSlash.remove(name);
  const globals = context.globals ?? {};

  const local = findLocal(normalized, context);
  if (local) {
    const { type, depth } = local;
    if (type === LOCAL_PARAMS) {
      // Arrow function parameter
      return [
        [ops.params, depth],
        [ops.literal, name],
      ];
    } else if (type === LOCAL_KEYS) {
      // Inherited object key
      return [[ops.inherited, depth], name];
    } else {
      throw new Error(`Unsupported local type: ${type}`);
    }
  }

  // Not found in locals, check globals
  if (normalized in globals) {
    let result = globals[normalized];
    if (Array.isArray(result)) {
      // Wrap in ops.array so this array won't get interpreted as code
      result = [ops.array, ...result];
    }
    return result;
  }

  return null;
}

/**
 * From the given groupings of object properties, which represents either
 * spreads or grouped consecutive properties, return the merge.
 *
 * Example:
 *
 *      {
 *        a: 1
 *        ...more
 *        b: 2
 *      }
 *
 *  will be treated as:
 *
 *      {
 *        a: 1
 *        b: 2
 *        _result: ops.merge(
 *          { a }
 *          more
 *          { b }
 *        )
 *      }._result
 *
 * This allows object properties in different groups to reference each other. In
 * the code below, the top-level object is the "outer" object and the ones
 * inside the merge are "inner" objects.
 */
function generateMergedObject(codes) {
  const outerProperties = [];
  const mergeArguments = [];

  for (const code of codes) {
    if (code instanceof Array && code[0] === ops.array) {
      outerProperties.push(...code.slice(1));
      const refCodes = code
        .slice(1)
        .map(([key]) => [key, [ops.getter, [[ops.inherited, 1], key]]]);
      const innerObject = [ops.object, null, ...refCodes];
      mergeArguments.push(innerObject);
    } else {
      mergeArguments.push(code);
    }
  }

  outerProperties.push(["_result", [ops.merge, ...mergeArguments]]);

  const resultCode = [[ops.object, null, ...outerProperties], "_result"];

  // Final result needs to be reparented to the runtime context parent
  return [ops.reparent, resultCode];
}

function generateObjectBindings(properties, baseCode, context) {
  const listedProperties = [];
  return properties.flatMap((property) => {
    switch (property.type) {
      case "RestElement":
        // A rest parameter in an object binding excludes the properties that
        // have been listed so far.
        const excludeCode = [ops.array, ...listedProperties];
        const restCode = [ops.paramRest, baseCode, excludeCode];
        return generateParamBindings(property.argument, restCode, context);

      case "Property":
        // Extract the `key` from the base code
        const keyCode = [baseCode, property.key.name];
        listedProperties.push(property.key.name);
        return generateParamBindings(property.value, keyCode, context);

      default:
        throw new Error(
          `Unsupported object binding property type: ${property.type}`,
        );
    }
  });
}

/**
 * Generate an ops.optional call for an optional property access and remaining
 * accesses.
 *
 * We're asked to handle something of the form
 *
 *     base?.key.x.y.z
 *
 * The chain short-circuits on null or undefined, so we wrap the attempt to
 * access `key` and the remaining chain `.x.y.z` in a lambda function. The
 * lambda has a single parameter, `__optional__`, which represents the evaluated
 * value of `base`. We transform the above to:
 *
 *     ((__optional__) =>
 *       __optional__ == null
 *         ? undefined
 *         : __optional__.key.x.y.z
 *     )(base)
 *
 * This transforms `base?.key` into a call `base.key` that's only made if `base`
 * exists. If the remaining chain contains optional properties, they'll generate
 * nested lambdas.
 *
 * @param {any} baseCode - The code for the base object
 * @param {any} keyCode - The code for the current property key being accessed
 * @param {Array} chain - The remaining accesses in the chain
 * @param {Object} context - The context for code generation
 */
function generateOptionalAccess(baseCode, keyCode, chain, context) {
  return generateOptionalWrapper(baseCode, (paramCode) => {
    // Create a new base for the rest of the chain
    const optionalKeyCode = [ops.property, paramCode, keyCode];
    // Apply the remaining accesses to the property value
    return generateAccessChain(optionalKeyCode, chain, context);
  });
}

/**
 * Generate a lambda wrapper for optional operations.
 *
 * Both optional property access and optional function calls need to wrap their
 * operation in a lambda that short-circuits if the base value is null/undefined.
 *
 * @param {any} baseCode - The code for the base value
 * @param {Function} bodyCodeFn - Function that takes the parameter name code and returns the body code
 * @returns {Array} The ops code for the optional operation
 */
function generateOptionalWrapper(baseCode, bodyCodeFn) {
  // The lambda will bind the 0th argument passed to it to `__optional__`.
  const bindingCode = [["__optional__", [[ops.params, 0], 0]]];

  // Incorporate a reference to that bound parameter into the body code.
  const paramCode = [
    [ops.params, 0],
    [ops.literal, "__optional__"],
  ];
  const bodyCode = bodyCodeFn(paramCode);

  const lambdaCode = [ops.lambda, 1, bindingCode, bodyCode];

  return [ops.optional, baseCode, lambdaCode];
}

/**
 * Generate the code for a parameter assignment.
 */
function generateParamAssignment(param, baseCode, context) {
  const valueCode = gen(param.right, context);
  const defaultCode = [ops.defaultValue, baseCode, valueCode];
  if (param.left.type === "Identifier") {
    // Assignment to a variable like `a = 1`
    return [[param.left.name, defaultCode]];
  } else {
    // Complex assignment, e.g., `[a, b] = [1, 2]`

    // Generate a temporary binding for the complex assignment
    const { paramIndex } = context;
    const tempName = `__temp${paramIndex}__`;
    // Use the temporary variable in the bindings for the assignment
    const assignmentBindings = generateParamBindings(
      param.left,
      [[ops.inherited, 0], tempName],
      context,
    );
    return [[tempName, defaultCode], ...assignmentBindings];
  }
}

/**
 * Generate the bindings for a single arrow function parameter. This can
 * return multiple bindings for a single parameter.
 */
function generateParamBindings(param, baseCode, context) {
  switch (param.type) {
    case "Identifier":
      return [[param.name, baseCode]];

    case "ArrayPattern":
      return generateArrayBindings(param.elements, baseCode, context);

    case "AssignmentPattern":
      return generateParamAssignment(param, baseCode, context);

    case "ObjectPattern":
      return generateObjectBindings(param.properties, baseCode, context);

    case "RestElement":
      // Rest element: collect remaining arguments via .slice(). RestElement is
      // only called from generateArrayBindings, which always wraps the base
      // code with an index (e.g., [[params, 0], 2]). We extract the unindexed
      // part and apply .slice() to it.
      const { paramIndex } = context;
      const unindexedBase = baseCode[0];
      const slicedBaseCode = [[unindexedBase, "slice"], paramIndex];

      // The rest element's argument can be a binding pattern, so we recursively
      // process it with the sliced base code
      return generateParamBindings(param.argument, slicedBaseCode, context);

    default:
      throw new Error(`Unsupported parameter type: ${param.type}`);
  }
}

function generateScopeReference(name, context) {
  if (trailingSlash.remove(name) === "~") {
    // Home directory is a special case
    return [ops.homeDirectory];
  }

  const refCachePath = SystemCacheMap.joinPath(context.cachePath, "_refs");
  return [ops.scope, refCachePath, name];
}

/**
 * Given an ObjectExpression's properties, inline any properites which are
 * themselves ObjectExpressions. This transforms `{ a, ...{ b: 1 }}` into `{ a,
 * b: 1 }`.
 */
function inlineObjectExpressions(properties) {
  return properties.flatMap((prop) =>
    prop.type === "SpreadElement" && prop.argument.type === "ObjectExpression"
      ? inlineObjectExpressions(prop.argument.properties)
      : [prop],
  );
}

/**
 * Collect all nodes in a MemberExpression chain into an order that can be
 * handled left to right.
 *
 * The ESTree representation of a MemberExpression chain is unfortunately not
 * the shape we want. Something like `a.b.c` is represented as nested
 * MemberExpressions:
 *
 *     {
 *       type: "MemberExpression",
 *       object: {
 *         type: "MemberExpression",
 *         object: { type: "Identifier", name: "a" },
 *         property: { type: "Identifier", name: "b" },
 *       },
 *       property: { type: "Identifier", name: "c" },
 *     }
 *
 * So the root of the tree is the *last* access, and the leftmost leaf is the
 * base object.
 *
 * We flatten this along the left side of the tree and return the nodes from the
 * bottom up.
 */
function memberAccessChain(node) {
  // If object is a MemberExpression, recursively collect from it
  const chain =
    node.object.type === "MemberExpression"
      ? memberAccessChain(node.object)
      : [];
  chain.push(node);
  return chain;
}
