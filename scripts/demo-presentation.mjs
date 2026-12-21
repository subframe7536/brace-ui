import { parseSync } from 'vite'

const PREVIEW_NAMES = { ListboxPreview: 'Listbox', PasswordFieldPreview: 'PasswordField' }

function tagName(node) {
  if (node?.type === 'JSXMemberExpression') {
    return `${tagName(node.object)}.${tagName(node.property)}`
  }
  return node?.name ?? ''
}

function childrenOf(node) {
  return Object.values(node)
    .flat()
    .filter((child) => child && typeof child.type === 'string')
}

function expression(node) {
  return node?.type === 'JSXExpressionContainer' ? node.expression : node
}

function renderNodes(node) {
  if (!node) {
    return []
  }
  if (node.type === 'JSXElement' || node.type === 'JSXFragment') {
    return [node]
  }
  if (
    ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type)
  ) {
    return renderNodes(node.body)
  }
  if (node.type === 'BlockStatement') {
    return node.body.flatMap((statement) =>
      statement.type === 'ReturnStatement' || statement.type === 'IfStatement'
        ? renderNodes(statement)
        : [],
    )
  }
  if (node.type === 'IfStatement' || node.type === 'ConditionalExpression') {
    return [...renderNodes(node.consequent), ...renderNodes(node.alternate)]
  }
  if (node.type === 'ReturnStatement') {
    return renderNodes(node.argument)
  }
  if (
    node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    ['map', 'flatMap'].includes(node.callee.property.name) &&
    !node.callee.computed
  ) {
    return renderNodes(node.arguments[0])
  }
  return childrenOf(node).flatMap(renderNodes)
}

function bindConstants(body, bindings) {
  for (const statement of body ?? []) {
    if (statement.type === 'VariableDeclaration' && statement.kind === 'const') {
      for (const declaration of statement.declarations) {
        if (declaration.id.type === 'Identifier' && declaration.init) {
          bindings.set(declaration.id.name, declaration.init)
        }
      }
    }
  }
}

function staticClass(node, bindings, seen = new Set()) {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value
  }
  if (node?.type === 'TemplateLiteral') {
    const parts = node.expressions.map((part) => staticClass(part, bindings, seen))
    if (parts.every((part) => part !== null)) {
      return node.quasis
        .map((quasi, index) => (quasi.value.cooked ?? '') + (parts[index] ?? ''))
        .join('')
    }
  }
  if (node?.type === 'Identifier' && !seen.has(node.name)) {
    return staticClass(bindings.get(node.name), bindings, new Set([...seen, node.name]))
  }
  if (node?.type === 'ArrayExpression') {
    const parts = node.elements.map((element) => staticClass(element, bindings, seen))
    if (parts.every((part) => part !== null)) {
      return parts.join(' ')
    }
  }
  if (node?.type === 'BinaryExpression' && node.operator === '+') {
    const left = staticClass(node.left, bindings, seen)
    const right = staticClass(node.right, bindings, seen)
    if (left !== null && right !== null) {
      return left + right
    }
  }
  return null
}

function classInfo(opening, source, constants) {
  const attrs = opening.attributes.filter((attr) =>
    ['class', 'className', 'classList'].includes(attr.name?.name),
  )
  if (attrs.length === 0) {
    return { kind: 'static', tokens: [], attrs }
  }
  const [attr] = attrs
  const literal = staticClass(expression(attr.value), constants)
  if (attrs.length === 1 && attr.name.name !== 'classList' && typeof literal === 'string') {
    return { kind: 'static', tokens: literal.trim().split(/\s+/).filter(Boolean), literal, attrs }
  }
  return {
    kind: 'dynamic',
    code: attrs.map((a) => source.slice(a.value?.start ?? a.start, a.end)).join(' '),
    attrs,
  }
}

export function analyzeDemoPresentation(file, source, localName) {
  const { program, errors } = parseSync(file, source)
  if (errors.length > 0) {
    return { error: errors[0].message }
  }
  const imports = new Map()
  const solidControls = new Map()
  const fragments = new Set(['React.Fragment'])
  const bindings = new Map()
  let defaultExport
  const namedFunctions = []
  for (const statement of program.body) {
    const node = statement.declaration ?? statement
    if (statement.type === 'ExportDefaultDeclaration') {
      defaultExport = node
    }
    if (node.type === 'ImportDeclaration') {
      for (const spec of node.specifiers) {
        if (node.source.value === 'react') {
          if (spec.imported?.name === 'Fragment') {
            fragments.add(spec.local.name)
          } else if (!spec.imported) {
            fragments.add(`${spec.local.name}.Fragment`)
          }
        }
        if (node.source.value === 'solid-js') {
          solidControls.set(spec.local.name, spec.imported?.name)
        }
        if (/^(?:brace-ui|@base-ui\/react)(?:\/|$)/.test(node.source.value)) {
          const name = spec.imported?.name ?? spec.local.name
          imports.set(spec.local.name, PREVIEW_NAMES[name] ?? name)
        }
      }
    } else if (node.type === 'FunctionDeclaration' && node.id) {
      bindings.set(node.id.name, node)
      if (statement.type === 'ExportNamedDeclaration') {
        namedFunctions.push(node)
      }
    } else if (node.type === 'VariableDeclaration' && node.kind === 'const') {
      for (const decl of node.declarations) {
        if (decl.id.type === 'Identifier' && decl.init) {
          bindings.set(decl.id.name, decl.init)
        }
      }
    }
  }
  const entry =
    defaultExport ??
    bindings.get(localName) ??
    (namedFunctions.length === 1 ? namedFunctions[0] : undefined)
  const root = entry?.type === 'Identifier' ? bindings.get(entry.name) : entry
  const nodes = renderNodes(root)
  if (nodes.length === 0) {
    return { error: 'demo entry has no statically identifiable JSX return' }
  }

  const scope = new Set()
  function project(node, constants) {
    if (node.type === 'JSXFragment') {
      return node.children.flatMap((child) =>
        renderNodes(child).flatMap((child) => project(child, constants)),
      )
    }
    const { openingElement: opening } = node
    const raw = tagName(opening.name)
    const [head, ...rest] = raw.split('.')
    const tag = [imports.get(head) ?? head, ...rest].join('.')
    const children = node.children.flatMap((child) =>
      renderNodes(child).flatMap((child) => project(child, constants)),
    )
    if (fragments.has(raw) || ['For', 'Show', 'Index', 'Repeat'].includes(solidControls.get(raw))) {
      // Solid control-flow components do not add DOM wrappers.
      const fallback = opening.attributes.find((attr) => attr.name?.name === 'fallback')
      return [
        ...children,
        ...renderNodes(expression(fallback?.value)).flatMap((child) => project(child, constants)),
      ]
    }
    const render = opening.attributes.find((attr) => attr.name?.name === 'render')
    const target = renderNodes(expression(render?.value)).flatMap((child) =>
      project(child, constants),
    )
    const helper = !imports.has(head) && bindings.get(raw)
    if (helper && !scope.has(raw)) {
      scope.add(raw)
      const helperConstants = new Map(bindings)
      bindConstants(helper.body?.body, helperConstants)
      children.push(...renderNodes(helper).flatMap((child) => project(child, helperConstants)))
      scope.delete(raw)
    }
    return [{ tag, children, target, opening, classes: classInfo(opening, source, constants) }]
  }

  const constants = new Map(bindings)
  bindConstants(root?.body?.body, constants)

  return {
    name: root?.id?.name ?? (entry?.type === 'Identifier' ? entry.name : null),
    hasDefault: Boolean(defaultExport),
    nodes: nodes.flatMap((child) => project(child, constants)),
  }
}

export function compareDemoPresentation(base, local, compareClasses = true) {
  if (base.error || local.error) {
    return [{ kind: 'analysis', actual: base.error ?? local.error }]
  }
  const differences = []
  if (!local.hasDefault) {
    differences.push({ kind: 'export', expected: 'default export', actual: 'named export' })
  }
  if (base.name !== local.name) {
    differences.push({ kind: 'name', expected: base.name, actual: local.name })
  }
  function compare(expected, actual, path) {
    const count = Math.max(expected.length, actual.length)
    for (let index = 0; index < count; index += 1) {
      const a = expected[index]
      const b = actual[index]
      const location = `${path}/${a?.tag ?? b?.tag}[${index + 1}]`
      if (a?.tag !== b?.tag) {
        differences.push({ kind: 'structure', location, expected: a?.tag, actual: b?.tag })
        continue
      }
      if (compareClasses && a.classes && b.classes) {
        if (a.classes.kind !== 'static' || b.classes.kind !== 'static') {
          differences.push({ kind: 'dynamic-class', location })
        } else if (a.classes.tokens.join(' ') !== b.classes.tokens.join(' ')) {
          differences.push({
            kind: 'class',
            location,
            expected: a.classes.tokens,
            actual: b.classes.tokens,
          })
        }
      }
      compare(a.children, b.children, location)
      compare(a.target ?? [], b.target ?? [], `${location}:render`)
    }
  }
  compare(base.nodes, local.nodes, '')
  return differences
}
