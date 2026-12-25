#!/usr/bin/env node
// oxlint-disable no-console

import fs from 'node:fs'
import path from 'node:path'

import { parseSync } from 'vite'

import { analyzeDemoPresentation, compareDemoPresentation } from './demo-presentation.mjs'

const __dirname = import.meta.dirname
const ROOT = path.resolve(__dirname, '..')
const SRC_DIR = path.join(ROOT, 'src')
const DOCS_DIR = path.join(ROOT, 'docs')
const BASE_UI_ROOT = path.join(ROOT, 'ref', 'base-ui', 'packages', 'react')
const BASE_UI_SRC = path.join(BASE_UI_ROOT, 'src')
const BASE_UI_DOCS = path.join(ROOT, 'ref', 'base-ui', 'docs', 'src', 'app', '(docs)', 'react')

/** Framework/styling JSX props ignored when comparing demo example content parity. */
const IGNORED_DEMO_PROPS = new Set([
  'className',
  'class',
  'style',
  'key',
  'ref',
  'children',
  'id',
  'role',
  'tabIndex',
  'tabindex',
  'title',
])

/** React-only demo props/APIs that do not have 1:1 JSX equivalents in SolidJS 2.0 demos. */
const REACT_ONLY_DEMO_PROPS = new Set(['Form.action', 'NavigationMenu.Link.render'])
const REACT_ONLY_DEMO_APIS = new Set(['useMediaQuery'])

/** Canonicalize React camelCase HTML props to Solid/HTML lowercase equivalents in demos. */
const DEMO_PROP_ALIASES = {
  autoComplete: 'autocomplete',
  autoFocus: 'autofocus',
  readOnly: 'readonly',
  maxLength: 'maxlength',
  minLength: 'minlength',
  noValidate: 'novalidate',
}

/** Canonicalize Base UI preview namespace aliases in demos. */
const DEMO_IDENTIFIER_ALIASES = {
  PasswordFieldPreview: 'PasswordField',
  ListboxPreview: 'Listbox',
}

/** React-only utilities intentionally excluded from brace-ui (SolidJS 2.0). */
const EXCLUDED_BASE_UI_MODULES = new Set(['merge-props', 'use-render'])

function isExcludedModule(name) {
  return EXCLUDED_BASE_UI_MODULES.has(name) || name.startsWith('unstable-')
}

/** Provider / utility modules whose docs live under docs/pages/utils/. */
const UTILS_DOC_MODULES = new Set(['csp-provider', 'direction-provider'])

/** Modules that intentionally share a docs page with a companion module. */
const DOC_PAGE_ALIASES = {
  radio: 'radio-group',
}

/** Modules that do not require an interactive visual demo under docs/src/demos/. */
const NO_DEMO_MODULES = new Set(['csp-provider', 'radio'])

/** React-specific or internal store test suites that do not apply to SolidJS 2.0. */
const IGNORED_TEST_PATTERNS = [/\.react17$/, /^store$/, /^menuTreeEvents$/]

/**
 * Base framework/HTML types skipped during recursive prop extraction so we
 * compare component-specific public API props rather than hundreds of DOM attributes.
 */
const IGNORED_BASE_TYPES = new Set([
  'BaseUIComponentProps',
  'BaseUIComponentPropsWithState',
  'HTMLProps',
  'Record',
  'React.HTMLAttributes',
  'React.ButtonHTMLAttributes',
  'React.InputHTMLAttributes',
  'React.LabelHTMLAttributes',
  'React.FormHTMLAttributes',
  'React.FieldsetHTMLAttributes',
  'React.AnchorHTMLAttributes',
  'React.ImgHTMLAttributes',
  'React.ComponentPropsWithoutRef',
  'React.ComponentPropsWithRef',
  'React.ComponentProps',
  'JSX.HTMLAttributes',
  'JSX.ButtonHTMLAttributes',
  'JSX.InputHTMLAttributes',
  'ElementPropsOf',
  'ComponentProps',
])

/** Standard framework props that differ by design between React and SolidJS 2.0. */
const IGNORED_PROP_NAMES = new Set([
  'className',
  'class',
  'style',
  'render',
  'ref',
  'children',
  'key',
])

/**
 * Universal HTML element attributes automatically inherited whenever a local
 * component extends `BaseUIComponentProps<Tag, State>`. Base UI sometimes
 * re-declares these on interfaces solely for JSDoc or narrower event typing.
 */
const UNIVERSAL_DOM_PROPS = new Set([
  'id',
  'onClick',
  'onFocus',
  'onBlur',
  'onKeyDown',
  'onKeyUp',
  'onMouseDown',
  'onMouseUp',
  'onMouseEnter',
  'onMouseLeave',
  'onPointerDown',
  'onPointerUp',
  'tabIndex',
  'role',
  'title',
  'dir',
  'hidden',
  'slot',
])

/**
 * Parse CLI arguments.
 */
function parseArgs(argv) {
  const args = {
    component: null,
    json: false,
    showClean: false,
    verbose: false,
    help: false,
  }

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--json') {
      args.json = true
    } else if (token === '--all' || token === '--show-clean') {
      args.showClean = true
    } else if (token === '--verbose' || token === '-v') {
      args.verbose = true
    } else if (token === '--help' || token === '-h') {
      args.help = true
    } else if (token === '--component' || token === '-c') {
      args.component = argv[i + 1] ?? null
      i += 1
    } else if (token.startsWith('--component=')) {
      args.component = token.slice('--component='.length)
    }
  }

  return args
}

function readTextIfExists(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8')
  } catch {
    return null
  }
}

/**
 * Recursively collect all files under a directory, returning paths relative to dir.
 */
function walkFiles(dir, prefix = '') {
  if (!fs.existsSync(dir)) {
    return []
  }
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, rel))
    } else if (entry.isFile()) {
      results.push(rel)
    }
  }
  return results.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

// ---------------------------------------------------------------------------
// AST Cache & Module Resolution (powered by Vite's `parseSync`)
// ---------------------------------------------------------------------------

const fileInfoCache = new Map()

function getFileInfo(filePath) {
  if (fileInfoCache.has(filePath)) {
    return fileInfoCache.get(filePath)
  }
  const code = readTextIfExists(filePath)
  if (code === null) {
    return null
  }

  const { program } = parseSync(filePath, code)
  const imports = new Map() // localName -> { source, importedName }
  const reExports = new Map() // exportedName -> { source, importedName, isType }
  const exportAlls = [] // { source, isType, exportedAs }
  const valueExports = new Set()
  const typeExports = new Set()
  const decls = new Map() // name -> ASTNode[]

  const addDecl = (name, node) => {
    if (!decls.has(name)) {
      decls.set(name, [])
    }
    decls.get(name).push(node)
  }

  for (const stmt of program.body) {
    if (stmt.type === 'ImportDeclaration') {
      const source = stmt.source.value
      for (const spec of stmt.specifiers) {
        if (spec.type === 'ImportSpecifier') {
          imports.set(spec.local.name, { source, importedName: spec.imported.name })
        } else if (spec.type === 'ImportDefaultSpecifier') {
          imports.set(spec.local.name, { source, importedName: 'default' })
        } else if (spec.type === 'ImportNamespaceSpecifier') {
          imports.set(spec.local.name, { source, importedName: '*' })
        }
      }
    } else if (stmt.type === 'ExportAllDeclaration') {
      const isType = stmt.exportKind === 'type'
      const exportedAs = stmt.exported?.name ?? null
      exportAlls.push({ source: stmt.source.value, isType, exportedAs })
      if (exportedAs) {
        if (isType) {
          typeExports.add(exportedAs)
        } else {
          valueExports.add(exportedAs)
        }
      }
    } else if (stmt.type === 'ExportNamedDeclaration') {
      const stmtIsType = stmt.exportKind === 'type'
      if (stmt.source) {
        for (const spec of stmt.specifiers) {
          const isType = stmtIsType || spec.exportKind === 'type'
          const expName = spec.exported.name
          reExports.set(expName, {
            source: stmt.source.value,
            importedName: spec.local.name,
            isType,
          })
          if (isType) {
            typeExports.add(expName)
          } else {
            valueExports.add(expName)
          }
        }
      } else if (stmt.declaration) {
        const d = stmt.declaration
        const isTypeDecl =
          stmtIsType || d.type === 'TSInterfaceDeclaration' || d.type === 'TSTypeAliasDeclaration'
        if (d.id?.name) {
          addDecl(d.id.name, d)
          if (isTypeDecl) {
            typeExports.add(d.id.name)
          } else {
            valueExports.add(d.id.name)
          }
        } else if (d.type === 'VariableDeclaration') {
          for (const v of d.declarations) {
            if (v.id?.name) {
              addDecl(v.id.name, v)
              valueExports.add(v.id.name)
            }
          }
        }
      } else {
        for (const spec of stmt.specifiers) {
          const isType = stmtIsType || spec.exportKind === 'type'
          const expName = spec.exported.name
          if (expName !== spec.local.name) {
            reExports.set(expName, { source: null, importedName: spec.local.name, isType })
          }
          if (isType) {
            typeExports.add(expName)
          } else {
            valueExports.add(expName)
          }
        }
      }
    } else if (stmt.id?.name) {
      addDecl(stmt.id.name, stmt)
    } else if (stmt.type === 'VariableDeclaration') {
      for (const v of stmt.declarations) {
        if (v.id?.name) {
          addDecl(v.id.name, v)
        }
      }
    }
  }

  const info = {
    filePath,
    program,
    imports,
    reExports,
    exportAlls,
    valueExports,
    typeExports,
    decls,
  }
  fileInfoCache.set(filePath, info)
  return info
}

function resolveRelativeFile(fromFile, specifier) {
  if (!specifier || !specifier.startsWith('.')) {
    return null
  }
  const base = path.resolve(path.dirname(fromFile), specifier)
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate
    }
  }
  return null
}

function parseIndexModules(indexPath) {
  const info = getFileInfo(indexPath)
  if (!info) {
    return []
  }
  const modules = new Set()
  for (const exp of info.exportAlls) {
    if (exp.source.startsWith('./')) {
      const mod = exp.source.slice(2)
      if (mod && mod !== 'types') {
        modules.add(mod)
      }
    }
  }
  return [...modules].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

function parseExportedNames(filePath) {
  const info = getFileInfo(filePath)
  if (!info) {
    return []
  }
  return [...info.valueExports].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

function parseExportedTypes(filePath) {
  const info = getFileInfo(filePath)
  if (!info) {
    return { namedTypes: [], typeAllSources: [] }
  }
  const typeAllSources = info.exportAlls
    .filter((exp) => exp.isType && !exp.exportedAs)
    .map((exp) => exp.source)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  return {
    namedTypes: [...info.typeExports].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    typeAllSources,
  }
}

/**
 * Inspect `export namespace <symbolName>` in a part file (following local re-exports)
 * to verify namespace existence and exported type/value members (`Props`, `State`, `Actions`, etc.).
 */
function getNamespaceMembers(filePath, symbolName, visited = new Set()) {
  const visitKey = `${filePath}::${symbolName}`
  if (visited.has(visitKey)) {
    return { hasNamespace: false, members: [] }
  }
  visited.add(visitKey)

  const info = getFileInfo(filePath)
  if (!info) {
    return { hasNamespace: false, members: [] }
  }

  const members = new Set()
  let hasNamespace = false

  for (const node of info.decls.get(symbolName) ?? []) {
    if (node.type === 'TSModuleDeclaration' && node.body?.body) {
      hasNamespace = true
      for (const stmt of node.body.body) {
        if (stmt.type === 'ExportNamedDeclaration') {
          if (stmt.declaration?.id?.name) {
            members.add(stmt.declaration.id.name)
          }
          for (const spec of stmt.specifiers ?? []) {
            if (spec.exported?.name) {
              members.add(spec.exported.name)
            }
          }
        } else if (stmt.id?.name) {
          members.add(stmt.id.name)
        }
      }
    }
  }

  if (!hasNamespace && info.reExports.has(symbolName)) {
    const re = info.reExports.get(symbolName)
    if (!re.source) {
      return getNamespaceMembers(filePath, re.importedName, visited)
    }
    const target = resolveRelativeFile(filePath, re.source)
    if (target) {
      return getNamespaceMembers(target, re.importedName, visited)
    }
  }

  return { hasNamespace, members: [...members].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)) }
}

/**
 * Extract `export const REASONS = { ... } as const` key-value pairs via AST.
 */
function extractReasonsMap(filePath) {
  const info = getFileInfo(filePath)
  const map = new Map()
  if (!info) {
    return map
  }
  for (const node of info.decls.get('REASONS') ?? []) {
    let init = node.init
    if (init?.type === 'TSAsExpression' || init?.type === 'TSSatisfiesExpression') {
      init = init.expression
    }
    if (init?.type === 'ObjectExpression') {
      for (const prop of init.properties ?? []) {
        if (prop.type !== 'Property') {
          continue
        }
        const key = getMemberKey(prop.key)
        const val = getStringLiteralValue(prop.value)
        if (key) {
          map.set(key, val)
        }
      }
    }
  }
  return map
}

// ---------------------------------------------------------------------------
// DataAttributes & CssVars AST Extraction (keys + string values)
// ---------------------------------------------------------------------------

function getMemberKey(node) {
  if (!node) {
    return null
  }
  if (node.type === 'Identifier') {
    return node.name
  }
  if (node.type === 'Literal') {
    return String(node.value)
  }
  return null
}

function getStringLiteralValue(node) {
  if (!node) {
    return null
  }
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return node.value
  }
  if (node.type === 'TSAsExpression' || node.type === 'TSSatisfiesExpression') {
    return getStringLiteralValue(node.expression)
  }
  return null
}

/**
 * Parse exported keys (and their string literal values when statically known)
 * from a *DataAttributes.ts or *CssVars.ts file via AST.
 */
function parseAttributeEntries(filePath, visited = new Set()) {
  if (visited.has(filePath)) {
    return new Map()
  }
  visited.add(filePath)

  const info = getFileInfo(filePath)
  if (!info) {
    return new Map()
  }

  const entries = new Map() // key -> string | null

  for (const stmt of info.program.body) {
    if (stmt.type === 'ExportAllDeclaration' && stmt.exportKind !== 'type' && stmt.source) {
      const target = resolveRelativeFile(filePath, stmt.source.value)
      if (target) {
        for (const [k, v] of parseAttributeEntries(target, visited).entries()) {
          entries.set(k, v)
        }
      }
      continue
    }
    if (stmt.type !== 'ExportNamedDeclaration') {
      continue
    }
    if (stmt.exportKind === 'type') {
      continue
    }

    if (stmt.declaration) {
      const d = stmt.declaration
      if (d.type === 'TSEnumDeclaration') {
        const members = d.body?.members ?? d.members ?? []
        for (const member of members) {
          const key = getMemberKey(member.id)
          if (key) {
            entries.set(key, getStringLiteralValue(member.initializer))
          }
        }
      } else if (d.type === 'VariableDeclaration') {
        for (const decl of d.declarations) {
          if (decl.id?.type === 'Identifier') {
            entries.set(decl.id.name, getStringLiteralValue(decl.init))
          }
        }
      }
    } else if (stmt.source) {
      const target = resolveRelativeFile(filePath, stmt.source.value)
      const targetEntries = target ? parseAttributeEntries(target, visited) : new Map()
      for (const spec of stmt.specifiers) {
        if (spec.exportKind === 'type') {
          continue
        }
        const exported = spec.exported.name
        const local = spec.local.name
        entries.set(exported, targetEntries.get(local) ?? null)
      }
    }
  }

  return entries
}

// ---------------------------------------------------------------------------
// Deep Recursive Type Resolver for Component Props & State
// ---------------------------------------------------------------------------

function getQualifiedName(node) {
  if (!node) {
    return ''
  }
  if (node.type === 'Identifier') {
    return node.name
  }
  if (node.type === 'TSQualifiedName') {
    return `${getQualifiedName(node.left)}.${node.right.name}`
  }
  if (node.type === 'MemberExpression') {
    return `${getQualifiedName(node.object)}.${node.property?.name ?? ''}`
  }
  return ''
}

function extractStringLiterals(node) {
  const out = new Set()
  if (!node) {
    return out
  }
  if (node.type === 'TSLiteralType' && node.literal?.type === 'Literal') {
    out.add(String(node.literal.value))
  } else if (node.type === 'TSUnionType') {
    for (const t of node.types) {
      for (const s of extractStringLiterals(t)) {
        out.add(s)
      }
    }
  } else if (node.type === 'TSParenthesizedType') {
    for (const s of extractStringLiterals(node.typeAnnotation)) {
      out.add(s)
    }
  }
  return out
}

function resolveSymbol(filePath, name, visited = new Set()) {
  const visitKey = `${filePath}::${name}`
  if (visited.has(visitKey)) {
    return []
  }
  visited.add(visitKey)

  const info = getFileInfo(filePath)
  if (!info) {
    return []
  }

  const parts = name.split('.')
  if (parts.length === 1) {
    const localDecls = info.decls.get(name)
    if (localDecls && localDecls.length > 0) {
      return localDecls.map((node) => ({ filePath, node }))
    }
    if (info.reExports.has(name)) {
      const re = info.reExports.get(name)
      if (!re.source) {
        return resolveSymbol(filePath, re.importedName, visited)
      }
      const target = resolveRelativeFile(filePath, re.source)
      if (target) {
        return resolveSymbol(target, re.importedName, visited)
      }
    }
    if (info.imports.has(name)) {
      const imp = info.imports.get(name)
      const target = resolveRelativeFile(filePath, imp.source)
      if (target) {
        return resolveSymbol(target, imp.importedName, visited)
      }
    }
    for (const expAll of info.exportAlls) {
      if (expAll.exportedAs) {
        continue
      }
      const target = resolveRelativeFile(filePath, expAll.source)
      if (target) {
        const found = resolveSymbol(target, name, visited)
        if (found.length > 0) {
          return found
        }
      }
    }
    return []
  }

  // Qualified name: Root.Member(.Sub...)
  const [root, ...rest] = parts
  const rootDecls = resolveSymbol(filePath, root, new Set(visited))
  const results = []
  for (const { filePath: rFile, node } of rootDecls) {
    if (node.type === 'TSModuleDeclaration' && node.body?.body) {
      let currentNodes = [node]
      for (let idx = 0; idx < rest.length; idx += 1) {
        const segment = rest[idx]
        const nextNodes = []
        for (const cur of currentNodes) {
          if (cur.type !== 'TSModuleDeclaration' || !cur.body?.body) {
            continue
          }
          for (const stmt of cur.body.body) {
            const d = stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt
            if (d?.id?.name === segment) {
              nextNodes.push(d)
            }
          }
        }
        currentNodes = nextNodes
      }
      for (const matched of currentNodes) {
        results.push({ filePath: rFile, node: matched })
      }
    }
  }
  if (results.length === 0 && info.imports.has(root)) {
    const imp = info.imports.get(root)
    if (imp.importedName === '*') {
      const target = resolveRelativeFile(filePath, imp.source)
      if (target) {
        return resolveSymbol(target, rest.join('.'), visited)
      }
    }
  }
  return results
}

function extractTypeInfoFromNode(filePath, node, visited = new Set()) {
  const keys = new Set()
  let extendsBaseUI = false

  if (!node) {
    return { keys, extendsBaseUI }
  }

  const merge = (res) => {
    for (const k of res.keys) {
      keys.add(k)
    }
    if (res.extendsBaseUI) {
      extendsBaseUI = true
    }
  }

  if (node.type === 'TSTypeLiteral') {
    for (const member of node.members) {
      if (member.type === 'TSPropertySignature' || member.type === 'TSMethodSignature') {
        const k = getMemberKey(member.key)
        if (k) {
          keys.add(k)
        }
      }
    }
    return { keys, extendsBaseUI }
  }

  if (node.type === 'TSInterfaceDeclaration') {
    for (const member of node.body?.body ?? []) {
      if (member.type === 'TSPropertySignature' || member.type === 'TSMethodSignature') {
        const k = getMemberKey(member.key)
        if (k) {
          keys.add(k)
        }
      }
    }
    for (const ext of node.extends ?? []) {
      const qname = getQualifiedName(ext.expression)
      if (!qname) {
        continue
      }
      if (qname === 'BaseUIComponentProps' || qname === 'BaseUIComponentPropsWithState') {
        extendsBaseUI = true
        continue
      }
      if (IGNORED_BASE_TYPES.has(qname)) {
        continue
      }
      const typeArgs = ext.typeArguments?.params ?? []
      if (qname === 'Omit' && typeArgs.length >= 2) {
        const base = extractTypeInfoFromNode(filePath, typeArgs[0], visited)
        const omitted = extractStringLiterals(typeArgs[1])
        if (base.extendsBaseUI) {
          extendsBaseUI = true
        }
        for (const k of base.keys) {
          if (!omitted.has(k)) {
            keys.add(k)
          }
        }
      } else if (qname === 'Pick' && typeArgs.length >= 2) {
        for (const k of extractStringLiterals(typeArgs[1])) {
          keys.add(k)
        }
      } else if (['Partial', 'Required', 'Readonly'].includes(qname) && typeArgs.length >= 1) {
        merge(extractTypeInfoFromNode(filePath, typeArgs[0], visited))
      } else {
        for (const r of resolveSymbol(filePath, qname)) {
          const vKey = `${r.filePath}::${qname}`
          if (visited.has(vKey)) {
            continue
          }
          const nextVisited = new Set(visited)
          nextVisited.add(vKey)
          merge(extractTypeInfoFromNode(r.filePath, r.node, nextVisited))
        }
      }
    }
    return { keys, extendsBaseUI }
  }

  if (node.type === 'TSTypeAliasDeclaration') {
    return extractTypeInfoFromNode(filePath, node.typeAnnotation, visited)
  }

  if (node.type === 'TSIntersectionType' || node.type === 'TSUnionType') {
    for (const t of node.types) {
      merge(extractTypeInfoFromNode(filePath, t, visited))
    }
    return { keys, extendsBaseUI }
  }

  if (node.type === 'TSParenthesizedType') {
    return extractTypeInfoFromNode(filePath, node.typeAnnotation, visited)
  }

  if (node.type === 'TSIndexedAccessType') {
    const objInfo = extractTypeInfoFromNode(filePath, node.objectType, visited)
    return { keys: new Set(), extendsBaseUI: objInfo.extendsBaseUI }
  }

  if (node.type === 'TSTypeQuery') {
    const qname = getQualifiedName(node.exprName)
    if (qname) {
      for (const r of resolveSymbol(filePath, qname)) {
        const vKey = `${r.filePath}::${qname}`
        if (visited.has(vKey)) {
          continue
        }
        const nextVisited = new Set(visited)
        nextVisited.add(vKey)
        merge(extractTypeInfoFromNode(r.filePath, r.node, nextVisited))
      }
    }
    return { keys, extendsBaseUI }
  }

  if (node.type === 'TSTypeReference') {
    const qname = getQualifiedName(node.typeName)
    if (!qname) {
      return { keys, extendsBaseUI }
    }
    if (qname === 'BaseUIComponentProps' || qname === 'BaseUIComponentPropsWithState') {
      return { keys, extendsBaseUI: true }
    }
    if (IGNORED_BASE_TYPES.has(qname)) {
      return { keys, extendsBaseUI }
    }
    const typeArgs = node.typeArguments?.params ?? []
    if (qname === 'Omit' && typeArgs.length >= 2) {
      const base = extractTypeInfoFromNode(filePath, typeArgs[0], visited)
      const omitted = extractStringLiterals(typeArgs[1])
      if (base.extendsBaseUI) {
        extendsBaseUI = true
      }
      for (const k of base.keys) {
        if (!omitted.has(k)) {
          keys.add(k)
        }
      }
      return { keys, extendsBaseUI }
    }
    if (qname === 'Pick' && typeArgs.length >= 2) {
      for (const k of extractStringLiterals(typeArgs[1])) {
        keys.add(k)
      }
      return { keys, extendsBaseUI }
    }
    if (qname === 'Extract' && typeArgs.length >= 2) {
      return extractTypeInfoFromNode(filePath, typeArgs[0], visited)
    }
    if (qname === 'Exclude' && typeArgs.length >= 2) {
      const base = extractTypeInfoFromNode(filePath, typeArgs[0], visited)
      const excluded = extractStringLiterals(typeArgs[1])
      if (base.extendsBaseUI) {
        extendsBaseUI = true
      }
      for (const k of base.keys) {
        if (!excluded.has(k)) {
          keys.add(k)
        }
      }
      return { keys, extendsBaseUI }
    }
    if (
      ['Partial', 'Required', 'Readonly', 'NonNullable'].includes(qname) &&
      typeArgs.length >= 1
    ) {
      return extractTypeInfoFromNode(filePath, typeArgs[0], visited)
    }
    for (const r of resolveSymbol(filePath, qname)) {
      const vKey = `${r.filePath}::${qname}`
      if (visited.has(vKey)) {
        continue
      }
      const nextVisited = new Set(visited)
      nextVisited.add(vKey)
      merge(extractTypeInfoFromNode(r.filePath, r.node, nextVisited))
    }
    return { keys, extendsBaseUI }
  }

  return { keys, extendsBaseUI }
}

function getComponentTypeInfo(filePath, localName, kind /* 'Props' | 'State' */) {
  let nodes = resolveSymbol(filePath, `${localName}.${kind}`)
  if (nodes.length === 0) {
    nodes = resolveSymbol(filePath, `${localName}${kind}`)
  }
  const keys = new Set()
  let extendsBaseUI = false
  for (const r of nodes) {
    const res = extractTypeInfoFromNode(r.filePath, r.node)
    if (res.extendsBaseUI) {
      extendsBaseUI = true
    }
    for (const k of res.keys) {
      if (kind === 'Props' && IGNORED_PROP_NAMES.has(k)) {
        continue
      }
      keys.add(k)
    }
  }
  return {
    found: nodes.length > 0,
    keys: [...keys].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    extendsBaseUI,
  }
}

function getModulePartSources(modDir) {
  const partsFile = path.join(modDir, 'index.parts.ts')
  const indexFile = path.join(modDir, 'index.ts')
  const entryFile = fs.existsSync(partsFile) ? partsFile : indexFile
  const info = getFileInfo(entryFile)
  if (!info) {
    return new Map()
  }
  const map = new Map()
  for (const [expName, re] of info.reExports) {
    if (re.isType) {
      continue
    }
    if (expName.endsWith('DataAttributes') || expName.endsWith('CssVars')) {
      continue
    }
    const target = resolveRelativeFile(entryFile, re.source)
    if (target) {
      map.set(expName, { file: target, localName: re.importedName })
    }
  }
  return map
}

// ---------------------------------------------------------------------------
// Test File AST Analysis (test cases, describe groups, prop: groups, skipped)
// ---------------------------------------------------------------------------

function getCalleeKind(callee) {
  if (!callee) {
    return ''
  }
  if (callee.type === 'Identifier') {
    return callee.name
  }
  if (callee.type === 'MemberExpression') {
    const obj = getCalleeKind(callee.object)
    const prop = callee.property?.name ?? ''
    return obj ? `${obj}.${prop}` : prop
  }
  if (callee.type === 'CallExpression') {
    // e.g. it.each([...])('title', ...) or describe.skipIf(cond)('title', ...)
    return `${getCalleeKind(callee.callee)}()`
  }
  return ''
}

function extractTitleArg(arg) {
  if (!arg) {
    return null
  }
  if (arg.type === 'Literal' && typeof arg.value === 'string') {
    return arg.value
  }
  if (arg.type === 'TemplateLiteral') {
    return arg.quasis.map((q) => q.value.raw).join('*')
  }
  return null
}

function analyzeTestFile(filePath) {
  const info = getFileInfo(filePath)
  if (!info) {
    return {
      testCount: 0,
      skippedCount: 0,
      conformanceCount: 0,
      describes: [],
      propGroups: [],
      testTitles: [],
    }
  }

  let testCount = 0
  let skippedCount = 0
  let conformanceCount = 0
  const describes = []
  const propGroups = new Set()
  const testTitles = []

  function visit(node, stack, inSkippedDescribe) {
    if (!node || typeof node !== 'object') {
      return
    }

    if (node.type === 'CallExpression') {
      const kind = getCalleeKind(node.callee)
      const title = extractTitleArg(node.arguments?.[0])

      if (kind === 'describeConformance') {
        conformanceCount += 1
        return
      }

      if (
        /^describe(\.(only|concurrent|sequential|skip|todo|skipIf\(\)|runIf\(\)|each\(\)))?$/.test(
          kind,
        )
      ) {
        const isSkipped = inSkippedDescribe || kind === 'describe.skip' || kind === 'describe.todo'
        const nextStack = title ? [...stack, title] : stack
        if (title && stack.length > 0) {
          describes.push(title)
          const propMatch = title.match(/^prop:\s*([A-Za-z0-9_$]+)/)
          if (propMatch) {
            propGroups.add(propMatch[1])
          }
        }
        for (const arg of node.arguments.slice(1)) {
          visit(arg, nextStack, isSkipped)
        }
        return
      }

      if (
        /^(it|test)(\.(only|concurrent|sequential|fails|skip|todo|skipIf\(\)|runIf\(\)|each\(\)))?$/.test(
          kind,
        )
      ) {
        const isSkipped =
          inSkippedDescribe ||
          kind === 'it.skip' ||
          kind === 'test.skip' ||
          kind === 'it.todo' ||
          kind === 'test.todo'
        if (isSkipped) {
          skippedCount += 1
        } else {
          testCount += 1
        }
        if (title) {
          testTitles.push([...stack, title].join(' > '))
        }
        return
      }
    }

    for (const k of Object.keys(node)) {
      if (k === 'start' || k === 'end') {
        continue
      }
      const v = node[k]
      if (Array.isArray(v)) {
        for (const item of v) {
          visit(item, stack, inSkippedDescribe)
        }
      } else if (v && typeof v === 'object' && v.type) {
        visit(v, stack, inSkippedDescribe)
      }
    }
  }

  visit(info.program, [], false)

  return {
    testCount,
    skippedCount,
    conformanceCount,
    describes,
    propGroups: [...propGroups].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    testTitles,
  }
}

// ---------------------------------------------------------------------------
// Module Parity Check
// ---------------------------------------------------------------------------

function indexByBasename(relPaths) {
  const map = new Map()
  for (const rel of relPaths) {
    map.set(path.basename(rel), rel)
  }
  return map
}

function diffSets(expected, actual) {
  const actualSet = new Set(actual)
  const expectedSet = new Set(expected)
  return {
    missing: expected.filter((item) => !actualSet.has(item)),
    extra: actual.filter((item) => !expectedSet.has(item)),
  }
}

const isTestFile = (f) => /\.test\.tsx?$/.test(f)
const normalizeTestName = (f) => path.basename(f).replace(/\.test\.tsx?$/, '')
const isIgnoredTest = (name) => IGNORED_TEST_PATTERNS.some((re) => re.test(name))

// ---------------------------------------------------------------------------
// Docs Example Parity (Coverage + AST Structural Comparison vs ref/base-ui)
// ---------------------------------------------------------------------------

function walkAst(node, visitor) {
  if (!node || typeof node !== 'object') {
    return
  }
  visitor(node)
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'span') {
      continue
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        walkAst(item, visitor)
      }
    } else if (value && typeof value === 'object') {
      walkAst(value, visitor)
    }
  }
}

function getJsxTagName(node) {
  if (!node) {
    return null
  }
  if (node.type === 'JSXIdentifier') {
    return node.name
  }
  if (node.type === 'JSXMemberExpression') {
    const obj = getJsxTagName(node.object)
    const prop = getJsxTagName(node.property)
    return obj && prop ? `${obj}.${prop}` : null
  }
  return null
}

function getMemberCallName(node) {
  if (!node) {
    return null
  }
  if (node.type === 'Identifier') {
    return node.name
  }
  if (node.type === 'MemberExpression' && !node.computed) {
    const obj = getMemberCallName(node.object)
    const prop = node.property?.type === 'Identifier' ? node.property.name : null
    return obj && prop ? `${obj}.${prop}` : null
  }
  return null
}

function isUiPackageImport(source) {
  return (
    source === '@base-ui/react' ||
    source.startsWith('@base-ui/react/') ||
    source === 'brace-ui' ||
    source.startsWith('brace-ui/')
  )
}

/**
 * Extract UI component parts, API calls, and component-specific props used in a
 * demo `.tsx` file via AST, normalizing `@base-ui/react/*` and `brace-ui/*`.
 */
function analyzeDemoFile(filePath) {
  const info = getFileInfo(filePath)
  if (!info) {
    return null
  }

  // Map local identifier -> canonical exported name from @base-ui/react or brace-ui
  const uiIdentifiers = new Map()
  for (const [localName, imp] of info.imports.entries()) {
    if (isUiPackageImport(imp.source)) {
      const rawName = imp.importedName === 'default' ? localName : imp.importedName
      uiIdentifiers.set(localName, DEMO_IDENTIFIER_ALIASES[rawName] ?? rawName)
    }
  }

  const parts = new Set()
  const apis = new Set()
  const propsByPart = new Map() // canonicalPart -> Set<propName>

  const resolveCanonicalTag = (rawTag) => {
    if (!rawTag) {
      return null
    }
    const segments = rawTag.split('.')
    const rootId = segments[0]
    if (!uiIdentifiers.has(rootId)) {
      return null
    }
    const canonicalRoot = uiIdentifiers.get(rootId)
    return segments.length > 1 ? `${canonicalRoot}.${segments.slice(1).join('.')}` : canonicalRoot
  }

  walkAst(info.program, (node) => {
    if (node.type === 'JSXOpeningElement') {
      const canonicalTag = resolveCanonicalTag(getJsxTagName(node.name))
      if (!canonicalTag) {
        return
      }
      parts.add(canonicalTag)

      if (!propsByPart.has(canonicalTag)) {
        propsByPart.set(canonicalTag, new Set())
      }
      const propSet = propsByPart.get(canonicalTag)

      // Detect `render={<SomeUiComponent />}` so forwarded props on the host element
      // (e.g. `<Toolbar.Button render={<Toggle />} value="align-left" />`) match
      // SolidJS `<Toolbar.Button render={(p) => <Toggle {...p} value="align-left" />} />`.
      let renderTargetTag = null
      for (const attr of node.attributes ?? []) {
        if (attr.type === 'JSXAttribute' && attr.name?.name === 'render') {
          const expr = attr.value?.expression
          if (expr?.type === 'JSXElement') {
            renderTargetTag = resolveCanonicalTag(getJsxTagName(expr.openingElement?.name))
          }
        }
      }

      for (const attr of node.attributes ?? []) {
        if (attr.type !== 'JSXAttribute' || attr.name?.type !== 'JSXIdentifier') {
          continue
        }
        const rawPropName = attr.name.name
        const propName = DEMO_PROP_ALIASES[rawPropName] ?? rawPropName
        if (
          IGNORED_DEMO_PROPS.has(propName) ||
          propName.startsWith('aria-') ||
          propName.startsWith('data-')
        ) {
          continue
        }
        propSet.add(propName)
        if (renderTargetTag && propName !== 'render') {
          if (!propsByPart.has(renderTargetTag)) {
            propsByPart.set(renderTargetTag, new Set())
          }
          propsByPart.get(renderTargetTag).add(propName)
        }
      }
    } else if (node.type === 'CallExpression') {
      const callName = getMemberCallName(node.callee)
      if (!callName) {
        return
      }
      const segments = callName.split('.')
      const rootId = segments[0]
      if (!uiIdentifiers.has(rootId)) {
        return
      }
      const canonicalRoot = uiIdentifiers.get(rootId)
      const canonicalCall =
        segments.length > 1 ? `${canonicalRoot}.${segments.slice(1).join('.')}` : canonicalRoot
      apis.add(canonicalCall)
    }
  })

  return { parts, apis, propsByPart }
}

function resolveBaseDemoSourceFile(baseDemoDir) {
  const candidates = [
    path.join(baseDemoDir, 'tailwind', 'index.tsx'),
    path.join(baseDemoDir, 'css-modules', 'index.tsx'),
    path.join(baseDemoDir, 'index.tsx'),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate
    }
  }
  return null
}

// Solid keeps the same interactive button mounted when its inner icon changes,
// so toggling it cannot discard keyboard focus. Base UI branches at the button.
const ALLOWED_DEMO_STRUCTURE = {
  'toggle/hero': [
    ['/Toggle[1]:render/button[1]/HeartOutlineIcon[2]', undefined, 'HeartOutlineIcon'],
    ['/Toggle[1]:render/button[2]', 'button', undefined],
  ],
}

function checkDocsExamples(mod, docSubdir, docSlug, docContent) {
  const baseDemosDir = path.join(BASE_UI_DOCS, docSubdir, docSlug, 'demos')
  const localDemosDir = path.join(DOCS_DIR, 'pages', docSubdir, docSlug, 'demos')

  const baseDemoNames = fs.existsSync(baseDemosDir)
    ? fs
        .readdirSync(baseDemosDir, { withFileTypes: true })
        .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
        .map((e) => e.name)
        .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    : []

  const localDemoFiles = fs.existsSync(localDemosDir)
    ? walkFiles(localDemosDir).filter((f) => /\.tsx?$/.test(f))
    : []
  const localDemoMap = new Map() // slug -> full path
  for (const rel of localDemoFiles) {
    const slug = rel.replace(/\.tsx?$/, '')
    localDemoMap.set(slug, path.join(localDemosDir, rel))
  }

  const missingDemos = []
  const matchedDetails = []
  let contentDriftCount = 0
  let presentationDriftCount = 0

  for (const baseName of baseDemoNames) {
    const baseFile = resolveBaseDemoSourceFile(path.join(baseDemosDir, baseName))
    const localSlug =
      baseName === 'hero'
        ? localDemoMap.has('hero')
          ? 'hero'
          : localDemoMap.has('basic')
            ? 'basic'
            : null
        : localDemoMap.has(baseName)
          ? baseName
          : null

    if (!localSlug) {
      missingDemos.push(baseName)
      continue
    }

    const localFile = localDemoMap.get(localSlug)
    const baseAnalysis = baseFile ? analyzeDemoFile(baseFile) : null
    const localAnalysis = analyzeDemoFile(localFile)

    const missingParts = []
    const missingApis = []
    const missingProps = []

    if (baseAnalysis && localAnalysis) {
      for (const part of [...baseAnalysis.parts].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
        if (!localAnalysis.parts.has(part)) {
          missingParts.push(part)
        }
      }
      for (const api of [...baseAnalysis.apis].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
        if (REACT_ONLY_DEMO_APIS.has(api)) {
          continue
        }
        if (!localAnalysis.apis.has(api)) {
          missingApis.push(api)
        }
      }
      for (const [part, bProps] of baseAnalysis.propsByPart.entries()) {
        if (!localAnalysis.parts.has(part)) {
          continue
        }
        const lProps = localAnalysis.propsByPart.get(part) ?? new Set()
        for (const p of [...bProps].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
          const qualifiedProp = `${part}.${p}`
          if (REACT_ONLY_DEMO_PROPS.has(qualifiedProp)) {
            continue
          }
          // Skip props forwarded via React `render={<Target />}` if the local Solid demo
          // passes that prop directly onto `<Target ... />` inside its `render` function.
          if (!lProps.has(p)) {
            const matchedOnForwardedTarget = [...baseAnalysis.parts].some(
              (otherPart) =>
                otherPart !== part &&
                localAnalysis.parts.has(otherPart) &&
                localAnalysis.propsByPart.get(otherPart)?.has(p),
            )
            if (!matchedOnForwardedTarget) {
              missingProps.push(qualifiedProp)
            }
          }
        }
      }
    }

    const rawPresentationDiffs = compareDemoPresentation(
      baseFile
        ? analyzeDemoPresentation(baseFile, readTextIfExists(baseFile) ?? '')
        : { error: 'no upstream demo entry found' },
      analyzeDemoPresentation(localFile, readTextIfExists(localFile) ?? ''),
      baseFile !== null && path.basename(path.dirname(baseFile)) === 'tailwind',
    )
    const allowances = ALLOWED_DEMO_STRUCTURE[`${mod}/${baseName}`] ?? []
    const acceptedPresentationDiffs = rawPresentationDiffs.filter(
      (diff) =>
        diff.kind === 'structure' &&
        allowances.some(
          ([location, expected, actual]) =>
            diff.location === location && diff.expected === expected && diff.actual === actual,
        ),
    )
    const presentationDiffs = rawPresentationDiffs.filter(
      (diff) => !acceptedPresentationDiffs.includes(diff),
    )
    if (presentationDiffs.length > 0) {
      presentationDriftCount += 1
    }

    const hasDrift = missingParts.length > 0 || missingApis.length > 0 || missingProps.length > 0
    if (hasDrift) {
      contentDriftCount += 1
    }

    matchedDetails.push({
      baseDemo: baseName,
      localDemo: localSlug,
      missingParts,
      missingApis,
      missingProps,
      presentationDiffs,
      acceptedPresentationDiffs,
      styleBaseline:
        baseFile !== null && path.basename(path.dirname(baseFile)) === 'tailwind'
          ? 'tailwind'
          : null,
    })
  }

  const unreferencedDemos = []
  if (docContent) {
    for (const slug of localDemoMap.keys()) {
      if (
        !docContent.includes(`./demos/${slug}'`) &&
        !docContent.includes(`./demos/${slug}"`) &&
        !docContent.includes(`./demos/${slug}.tsx`)
      ) {
        unreferencedDemos.push(slug)
      }
    }
  }

  const manualDemoCodeBlocks = docContent
    ? (
        docContent.match(
          /<Demo\b[^\n]*?>\s*\n\s*```[a-zA-Z0-9_-]*[^\n]*\n[\s\S]*?```\s*\n\s*<\/Demo>/g,
        ) ?? []
      ).length
    : 0

  return {
    baseCount: baseDemoNames.length,
    localCount: localDemoMap.size,
    matchedCount: matchedDetails.length,
    missingDemos,
    unreferencedDemos,
    manualDemoCodeBlocks,
    contentDriftCount,
    presentationDriftCount,
    matchedDetails,
  }
}

function checkModule(mod, context) {
  const baseDir = path.join(BASE_UI_SRC, mod)
  const localDir = path.join(SRC_DIR, mod)
  const issues = []

  // 1. Package / Build / Root index wiring
  const wiringMissing = []
  if (!context.rootExports.has(mod)) {
    wiringMissing.push('src/index.ts')
  }
  if (!context.pkgExports.has(`./${mod}`)) {
    wiringMissing.push('package.json#exports')
  }
  if (!context.tsdownText.includes(`'./src/${mod}/index.ts'`)) {
    wiringMissing.push('tsdown.config.ts')
  }
  if (wiringMissing.length > 0) {
    issues.push({ category: 'wiring', message: `Missing exports in: ${wiringMissing.join(', ')}` })
  }

  // 2. Sub-components / Parts & Export Surface (index.parts.ts + index.ts, values + types)
  const basePartsFile = path.join(baseDir, 'index.parts.ts')
  const localPartsFile = path.join(localDir, 'index.parts.ts')
  const baseIndexPath = path.join(baseDir, 'index.ts')
  const localIndexPath = path.join(localDir, 'index.ts')
  const baseHasParts = fs.existsSync(basePartsFile)
  const localHasParts = fs.existsSync(localPartsFile)
  const canonicalizeBaseIndexName = (name) =>
    mod === 'listbox' && name.startsWith('ListboxPreview')
      ? `Listbox${name.slice('ListboxPreview'.length)}`
      : mod === 'password-field' && name.startsWith('PasswordFieldPreview')
        ? `PasswordField${name.slice('PasswordFieldPreview'.length)}`
        : name
  const baseIndexExports = parseExportedNames(baseIndexPath).map(canonicalizeBaseIndexName)
  const localIndexExports = parseExportedNames(localIndexPath)
  const indexExportDiff = diffSets(baseIndexExports, localIndexExports)

  const baseIndexTypes = parseExportedTypes(baseIndexPath)
  const localIndexTypes = parseExportedTypes(localIndexPath)
  const missingTypeExports = baseIndexTypes.namedTypes
    .map(canonicalizeBaseIndexName)
    .filter((t) => !localIndexTypes.namedTypes.includes(t))
  const missingTypeAllSources = baseIndexTypes.typeAllSources.filter(
    (src) => !localIndexTypes.typeAllSources.includes(src),
  )

  const baseExportSet = new Set(baseIndexExports)
  const unexpectedIndexExtras = indexExportDiff.extra.filter((name) => {
    // Allow *CssVars alias when upstream *CssVariables exists
    if (name.endsWith('CssVars') && baseExportSet.has(`${name.slice(0, -4)}Variables`)) {
      return false
    }
    // Allow PasswordField* aliases alongside PasswordFieldPreview*
    if (mod === 'password-field' && name.startsWith('PasswordField')) {
      return false
    }
    return true
  })

  let partsDiff
  if (baseHasParts) {
    const baseParts = parseExportedNames(basePartsFile)
    const localParts = localHasParts ? parseExportedNames(localPartsFile) : []
    partsDiff = diffSets(baseParts, localParts)
    const basePartsTypes = parseExportedTypes(basePartsFile)
    const localPartsTypes = localHasParts ? parseExportedTypes(localPartsFile) : { namedTypes: [] }
    const missingPartsTypes = basePartsTypes.namedTypes.filter(
      (t) => !localPartsTypes.namedTypes.includes(t),
    )
    const extraPartsTypes = localPartsTypes.namedTypes.filter(
      (t) => !basePartsTypes.namedTypes.includes(t),
    )

    if (!localHasParts) {
      issues.push({ category: 'parts', message: 'Missing index.parts.ts' })
    } else {
      if (partsDiff.missing.length > 0) {
        issues.push({
          category: 'parts',
          message: `Missing sub-components in index.parts.ts: ${partsDiff.missing.join(', ')}`,
        })
      }
      if (partsDiff.extra.length > 0) {
        issues.push({
          category: 'parts',
          message: `Extra exports in index.parts.ts: ${partsDiff.extra.join(', ')}`,
        })
      }
      if (missingPartsTypes.length > 0) {
        issues.push({
          category: 'exports',
          message: `Missing type exports in index.parts.ts: ${missingPartsTypes.join(', ')}`,
        })
      }
      if (extraPartsTypes.length > 0) {
        issues.push({
          category: 'exports',
          message: `Disallowed/extra type exports in index.parts.ts: ${extraPartsTypes.join(', ')}`,
        })
      }
    }
    if (indexExportDiff.missing.length > 0) {
      issues.push({
        category: 'exports',
        message: `Missing exports in src/${mod}/index.ts: ${indexExportDiff.missing.join(', ')}`,
      })
    }
  } else {
    partsDiff = indexExportDiff
    if (partsDiff.missing.length > 0) {
      issues.push({
        category: 'parts',
        message: `Missing exports in index.ts: ${partsDiff.missing.join(', ')}`,
      })
    }
  }

  if (unexpectedIndexExtras.length > 0) {
    issues.push({
      category: 'exports',
      message: `Unexpected extra exports in src/${mod}/index.ts: ${unexpectedIndexExtras.join(', ')}`,
    })
  }
  if (missingTypeExports.length > 0) {
    issues.push({
      category: 'exports',
      message: `Missing named type exports in src/${mod}/index.ts: ${missingTypeExports.join(', ')}`,
    })
  }
  if (missingTypeAllSources.length > 0) {
    issues.push({
      category: 'exports',
      message: `Missing \`export type *\` in src/${mod}/index.ts: ${missingTypeAllSources.join(', ')}`,
    })
  }

  // 3. Component Props, State & Namespace Parity (deep AST type resolution)
  const basePartSources = getModulePartSources(baseDir)
  const localPartSources = getModulePartSources(localDir)

  const missingPropsByPart = {}
  const missingStateByPart = {}
  const missingNamespaceMembersByPart = {}
  let totalBaseProps = 0
  let totalMatchedProps = 0

  for (const [partName, bInfo] of basePartSources.entries()) {
    const lInfo = localPartSources.get(partName)
    if (!lInfo) {
      continue
    }

    const bNs = getNamespaceMembers(bInfo.file, bInfo.localName)
    const lNs = getNamespaceMembers(lInfo.file, lInfo.localName)
    if (bNs.hasNamespace) {
      if (!lNs.hasNamespace) {
        missingNamespaceMembersByPart[partName] = bNs.members
        issues.push({
          category: 'namespace',
          message: `${partName} missing merged \`export namespace ${lInfo.localName}\``,
        })
      } else {
        const lMemberSet = new Set(lNs.members)
        const missingMembers = bNs.members.filter((m) => !lMemberSet.has(m))
        if (missingMembers.length > 0) {
          missingNamespaceMembersByPart[partName] = missingMembers
          issues.push({
            category: 'namespace',
            message: `${partName} missing namespace members (${missingMembers.length}): ${missingMembers.join(', ')}`,
          })
        }
      }
    }

    const bProps = getComponentTypeInfo(bInfo.file, bInfo.localName, 'Props')
    const lProps = getComponentTypeInfo(lInfo.file, lInfo.localName, 'Props')
    if (bProps.found) {
      if (bProps.extendsBaseUI && !lProps.extendsBaseUI) {
        issues.push({
          category: 'props',
          message: `${partName} Props does not extend BaseUIComponentProps`,
        })
      }
      const lSet = new Set(lProps.keys)
      const effectiveBaseKeys = bProps.keys.filter(
        (k) => !lProps.extendsBaseUI || !UNIVERSAL_DOM_PROPS.has(k),
      )
      totalBaseProps += effectiveBaseKeys.length
      const missing = effectiveBaseKeys.filter((k) => !lSet.has(k))
      totalMatchedProps += effectiveBaseKeys.length - missing.length
      if (missing.length > 0) {
        missingPropsByPart[partName] = missing
        issues.push({
          category: 'props',
          message: `${partName} missing props (${missing.length}): ${missing.join(', ')}`,
        })
      }
    }

    const bState = getComponentTypeInfo(bInfo.file, bInfo.localName, 'State')
    const lState = getComponentTypeInfo(lInfo.file, lInfo.localName, 'State')
    if (bState.found) {
      const lSet = new Set(lState.keys)
      const missing = bState.keys.filter((k) => !lSet.has(k))
      if (missing.length > 0) {
        missingStateByPart[partName] = missing
        issues.push({
          category: 'state',
          message: `${partName} missing state fields (${missing.length}): ${missing.join(', ')}`,
        })
      }
    }
  }

  // 4. Data Attributes (*DataAttributes.ts — keys + values via AST)
  const baseFiles = walkFiles(baseDir)
  const localFiles = walkFiles(localDir)

  const baseDataAttrFiles = indexByBasename(
    baseFiles.filter((f) => f.endsWith('DataAttributes.ts')),
  )
  const localDataAttrFiles = indexByBasename(
    localFiles.filter((f) => f.endsWith('DataAttributes.ts')),
  )

  const missingDataAttrFiles = []
  const missingDataAttrKeys = {}
  const extraDataAttrKeys = {}
  const mismatchedDataAttrValues = {}

  for (const [basename, baseRel] of baseDataAttrFiles.entries()) {
    const localRel = localDataAttrFiles.get(basename)
    if (!localRel) {
      missingDataAttrFiles.push(basename)
      continue
    }
    const baseEntries = parseAttributeEntries(path.join(baseDir, baseRel))
    const localEntries = parseAttributeEntries(path.join(localDir, localRel))
    const keyDiff = diffSets(
      [...baseEntries.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
      [...localEntries.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    )
    if (keyDiff.missing.length > 0) {
      missingDataAttrKeys[basename] = keyDiff.missing
    }
    if (keyDiff.extra.length > 0) {
      extraDataAttrKeys[basename] = keyDiff.extra
    }
    const valDiffs = []
    for (const [k, bVal] of baseEntries.entries()) {
      if (bVal !== null && localEntries.has(k)) {
        const lVal = localEntries.get(k)
        if (lVal !== null && lVal !== bVal) {
          valDiffs.push(`${k}: expected '${bVal}', got '${lVal}'`)
        }
      }
    }
    if (valDiffs.length > 0) {
      mismatchedDataAttrValues[basename] = valDiffs
    }
  }

  if (missingDataAttrFiles.length > 0) {
    issues.push({
      category: 'data-attributes',
      message: `Missing DataAttributes files: ${missingDataAttrFiles.join(', ')}`,
    })
  }
  for (const [file, keys] of Object.entries(missingDataAttrKeys)) {
    issues.push({
      category: 'data-attributes',
      message: `Missing keys in ${file}: ${keys.join(', ')}`,
    })
  }
  for (const [file, keys] of Object.entries(extraDataAttrKeys)) {
    issues.push({
      category: 'data-attributes',
      message: `Extra keys in ${file}: ${keys.join(', ')}`,
    })
  }
  for (const [file, diffs] of Object.entries(mismatchedDataAttrValues)) {
    issues.push({
      category: 'data-attributes',
      message: `Mismatched values in ${file}: ${diffs.join('; ')}`,
    })
  }

  // 5. CSS Variables (*CssVars.ts — keys + values via AST)
  const baseCssVarFiles = indexByBasename(baseFiles.filter((f) => f.endsWith('CssVars.ts')))
  const localCssVarFiles = indexByBasename(localFiles.filter((f) => f.endsWith('CssVars.ts')))

  const missingCssVarFiles = []
  const missingCssVarKeys = {}
  const extraCssVarKeys = {}
  const mismatchedCssVarValues = {}

  for (const [basename, baseRel] of baseCssVarFiles.entries()) {
    const localRel = localCssVarFiles.get(basename)
    if (!localRel) {
      missingCssVarFiles.push(basename)
      continue
    }
    const baseEntries = parseAttributeEntries(path.join(baseDir, baseRel))
    const localEntries = parseAttributeEntries(path.join(localDir, localRel))
    const keyDiff = diffSets(
      [...baseEntries.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
      [...localEntries.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    )
    if (keyDiff.missing.length > 0) {
      missingCssVarKeys[basename] = keyDiff.missing
    }
    if (keyDiff.extra.length > 0) {
      extraCssVarKeys[basename] = keyDiff.extra
    }
    const valDiffs = []
    for (const [k, bVal] of baseEntries.entries()) {
      if (bVal !== null && localEntries.has(k)) {
        const lVal = localEntries.get(k)
        if (lVal !== null && lVal !== bVal) {
          valDiffs.push(`${k}: expected '${bVal}', got '${lVal}'`)
        }
      }
    }
    if (valDiffs.length > 0) {
      mismatchedCssVarValues[basename] = valDiffs
    }
  }

  if (missingCssVarFiles.length > 0) {
    issues.push({
      category: 'css-vars',
      message: `Missing CssVars files: ${missingCssVarFiles.join(', ')}`,
    })
  }
  for (const [file, keys] of Object.entries(missingCssVarKeys)) {
    issues.push({
      category: 'css-vars',
      message: `Missing keys in ${file}: ${keys.join(', ')}`,
    })
  }
  for (const [file, keys] of Object.entries(extraCssVarKeys)) {
    issues.push({
      category: 'css-vars',
      message: `Extra keys in ${file}: ${keys.join(', ')}`,
    })
  }
  for (const [file, diffs] of Object.entries(mismatchedCssVarValues)) {
    issues.push({
      category: 'css-vars',
      message: `Mismatched values in ${file}: ${diffs.join('; ')}`,
    })
  }

  // 6. Test Suites & Test Case Coverage (AST)
  const baseTestMap = new Map()
  for (const rel of baseFiles.filter(isTestFile)) {
    const name = normalizeTestName(rel)
    if (!isIgnoredTest(name)) {
      baseTestMap.set(name, rel)
    }
  }
  const localTestMap = new Map()
  for (const rel of localFiles.filter(isTestFile)) {
    localTestMap.set(normalizeTestName(rel), rel)
  }

  const testDiff = diffSets(
    [...baseTestMap.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    [...localTestMap.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
  )
  if (testDiff.missing.length > 0) {
    issues.push({
      category: 'tests',
      message: `Missing test suites: ${testDiff.missing.join(', ')}`,
    })
  }

  let baseTestCases = 0
  let localTestCases = 0
  let localSkippedCases = 0
  let baseConformanceCount = 0
  let localConformanceCount = 0
  const testSuiteDetails = []

  const allTestNames = [...new Set([...baseTestMap.keys(), ...localTestMap.keys()])].sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0,
  )
  for (const name of allTestNames) {
    const baseRel = baseTestMap.get(name)
    const localRel = localTestMap.get(name)
    const baseStats = baseRel ? analyzeTestFile(path.join(baseDir, baseRel)) : null
    const localStats = localRel ? analyzeTestFile(path.join(localDir, localRel)) : null

    const bCount = baseStats?.testCount ?? 0
    const lCount = localStats?.testCount ?? 0
    baseTestCases += bCount
    localTestCases += lCount
    localSkippedCases += localStats?.skippedCount ?? 0
    baseConformanceCount += baseStats?.conformanceCount ?? 0
    localConformanceCount += localStats?.conformanceCount ?? 0

    const localPropSet = new Set(localStats?.propGroups ?? [])
    const missingPropTestGroups = (baseStats?.propGroups ?? []).filter((p) => !localPropSet.has(p))

    testSuiteDetails.push({
      suite: name,
      baseCases: bCount,
      localCases: lCount,
      localSkipped: localStats?.skippedCount ?? 0,
      baseConformance: baseStats?.conformanceCount ?? 0,
      localConformance: localStats?.conformanceCount ?? 0,
      missingPropTestGroups,
    })
  }

  const testCaseCoveragePct =
    baseTestCases > 0 ? Math.round((localTestCases / baseTestCases) * 100) : 100

  const suitesWithFewerCases = testSuiteDetails.filter(
    (s) => s.baseCases > 0 && s.localCases < s.baseCases,
  )
  const suitesMissingPropGroups = testSuiteDetails.filter((s) => s.missingPropTestGroups.length > 0)

  if (suitesWithFewerCases.length > 0) {
    const suiteList = suitesWithFewerCases
      .map((s) => `${s.suite} (${s.localCases}/${s.baseCases})`)
      .join(', ')
    issues.push({
      category: 'test-cases',
      message: `Under-covered test suites (${localTestCases}/${baseTestCases}, ${testCaseCoveragePct}%): ${suiteList}`,
    })
  }
  if (suitesMissingPropGroups.length > 0) {
    const missingList = suitesMissingPropGroups
      .map((s) => `${s.suite} [${s.missingPropTestGroups.join(', ')}]`)
      .join('; ')
    issues.push({
      category: 'test-cases',
      message: `Missing 'prop:*' test groups: ${missingList}`,
    })
  }
  if (localSkippedCases > 0) {
    issues.push({
      category: 'test-cases',
      message: `${localSkippedCases} skipped/todo test cases in local suites`,
    })
  }

  // 7. Documentation & Demos (Base UI directory structure + auto-generated types.md / types.ts)
  const docSlug = DOC_PAGE_ALIASES[mod] ?? mod
  const docSubdir = UTILS_DOC_MODULES.has(docSlug) ? 'utils' : 'components'
  const docDirRel = `docs/pages/${docSubdir}/${docSlug}`
  const docRelPath = `${docDirRel}/index.mdx`
  const docFullPath = path.join(ROOT, docRelPath)
  const docContent = readTextIfExists(docFullPath)
  const docHref = `/${docSubdir}/${docSlug}`

  const modTypesDirRel = `docs/pages/${UTILS_DOC_MODULES.has(mod) ? 'utils' : 'components'}/${mod}`
  const typesMdContent = readTextIfExists(path.join(ROOT, modTypesDirRel, 'types.md'))
  const typesTsContent = readTextIfExists(path.join(ROOT, modTypesDirRel, 'types.ts'))

  const docMissing = []
  if (!docContent) {
    docMissing.push(`missing ${docRelPath}`)
  } else {
    if (!context.navText.includes(`'${docHref}'`) && !context.navText.includes(`"${docHref}"`)) {
      docMissing.push(`not linked in docs/src/nav.ts (${docHref})`)
    }
    if (!docContent.includes('<Types')) {
      docMissing.push('missing auto-generated <Types...> reference in index.mdx')
    }
    if (!typesTsContent) {
      docMissing.push(`missing ${modTypesDirRel}/types.ts`)
    }
    if (!typesMdContent) {
      docMissing.push(`missing ${modTypesDirRel}/types.md`)
    } else {
      if (!typesMdContent.includes('Props:**')) {
        docMissing.push(`missing Props table in ${modTypesDirRel}/types.md`)
      }
      if (baseDataAttrFiles.size > 0 && !typesMdContent.includes('Data Attributes:**')) {
        docMissing.push(`missing Data Attributes table in ${modTypesDirRel}/types.md`)
      }
      if (baseCssVarFiles.size > 0 && !typesMdContent.includes('CSS Variables:**')) {
        docMissing.push(`missing CSS Variables table in ${modTypesDirRel}/types.md`)
      }
      if (baseHasParts) {
        const missingDocParts = []
        for (const partName of localPartSources.keys()) {
          if (
            partName.startsWith('use') ||
            partName.startsWith('create') ||
            partName === 'Handle' ||
            partName === 'FilterProvider'
          ) {
            continue
          }
          const headingName =
            mod === 'direction-provider' && partName === 'Provider' ? 'DirectionProvider' : partName
          if (
            !typesMdContent.includes(`## ${headingName}\n`) &&
            !typesMdContent.includes(`### ${headingName}\n`)
          ) {
            missingDocParts.push(headingName)
          }
        }
        if (missingDocParts.length > 0) {
          docMissing.push(
            `missing part sections in ${modTypesDirRel}/types.md: ${missingDocParts.join(', ')}`,
          )
        }
      }
    }
    if (!NO_DEMO_MODULES.has(mod)) {
      const demoDir = path.join(DOCS_DIR, 'pages', docSubdir, docSlug, 'demos')
      const demos = walkFiles(demoDir).filter((f) => /\.tsx?$/.test(f))
      if (demos.length === 0) {
        docMissing.push(`missing demos in ${docDirRel}/demos/`)
      }
    }
  }

  const examples = !NO_DEMO_MODULES.has(mod)
    ? checkDocsExamples(mod, docSubdir, docSlug, docContent)
    : {
        baseCount: 0,
        localCount: 0,
        matchedCount: 0,
        missingDemos: [],
        unreferencedDemos: [],
        manualDemoCodeBlocks: 0,
        contentDriftCount: 0,
        presentationDriftCount: 0,
        matchedDetails: [],
      }

  if (docMissing.length > 0) {
    issues.push({
      category: 'docs',
      message: docMissing.join('; '),
    })
  }

  if (examples.missingDemos.length > 0) {
    issues.push({
      category: 'docs-examples',
      message: `Missing Base UI demos (${examples.missingDemos.length}/${examples.baseCount}): ${examples.missingDemos.join(', ')}`,
    })
  }
  if (examples.contentDriftCount > 0) {
    const drifted = examples.matchedDetails
      .filter(
        (d) => d.missingParts.length > 0 || d.missingApis.length > 0 || d.missingProps.length > 0,
      )
      .map((d) => d.baseDemo)
    issues.push({
      category: 'docs-examples',
      message: `Example content differs from Base UI in ${examples.contentDriftCount}/${examples.matchedCount} matched demos (${drifted.join(', ')})`,
    })
  }
  if (examples.presentationDriftCount > 0) {
    const drifted = examples.matchedDetails.filter((d) => d.presentationDiffs.length > 0)
    issues.push({
      category: 'docs-presentation',
      message: `Demo JSX, classes or exports differ (${drifted.length}/${examples.matchedCount}): ${drifted.map((d) => d.baseDemo).join(', ')}`,
    })
  }
  if (examples.unreferencedDemos.length > 0) {
    issues.push({
      category: 'docs-examples',
      message: `Unreferenced demos in ${docDirRel}/demos/: ${examples.unreferencedDemos.join(', ')}`,
    })
  }
  if (examples.manualDemoCodeBlocks > 0) {
    issues.push({
      category: 'docs-examples',
      message: `${examples.manualDemoCodeBlocks} <Demo> blocks contain manual fenced code instead of auto-generated self-closing <Demo />`,
    })
  }

  return {
    module: mod,
    status: issues.length === 0 ? 'pass' : 'gaps',
    counts: {
      baseTests: baseTestMap.size,
      localTests: localTestMap.size,
      baseTestCases,
      localTestCases,
      testCaseCoveragePct,
      localSkippedCases,
      baseConformanceCount,
      localConformanceCount,
      baseProps: totalBaseProps,
      matchedProps: totalMatchedProps,
      missingPropsCount: totalBaseProps - totalMatchedProps,
      missingStateCount: Object.values(missingStateByPart).reduce((s, arr) => s + arr.length, 0),
      baseDataAttrFiles: baseDataAttrFiles.size,
      localDataAttrFiles: localDataAttrFiles.size,
      baseCssVarFiles: baseCssVarFiles.size,
      localCssVarFiles: localCssVarFiles.size,
      baseExamples: examples.baseCount,
      matchedExamples: examples.matchedCount,
      driftedExamples: examples.contentDriftCount,
    },
    parts: partsDiff,
    missingIndexExports: indexExportDiff.missing,
    missingPropsByPart,
    missingStateByPart,
    missingNamespaceMembersByPart,
    missingDataAttrFiles,
    missingDataAttrKeys,
    extraDataAttrKeys,
    mismatchedDataAttrValues,
    missingCssVarFiles,
    missingCssVarKeys,
    extraCssVarKeys,
    mismatchedCssVarValues,
    missingTests: testDiff.missing,
    testSuiteDetails,
    docMissing,
    examples,
    issues,
  }
}

function checkGlobalParity(localPkg) {
  const globalIssues = []

  // 1. REASONS parity
  const baseReasons = extractReasonsMap(path.join(BASE_UI_SRC, 'internals', 'reasons.ts'))
  const localReasons = extractReasonsMap(path.join(SRC_DIR, 'internals', 'reasons.ts'))
  const missingReasons = [...baseReasons.keys()].filter((k) => !localReasons.has(k))
  const valueDiffReasons = [...baseReasons.keys()].filter(
    (k) => localReasons.has(k) && baseReasons.get(k) !== localReasons.get(k),
  )
  if (missingReasons.length > 0) {
    globalIssues.push({
      category: 'reasons',
      message: `Missing REASONS keys in src/internals/reasons.ts: ${missingReasons.join(', ')}`,
    })
  }
  if (valueDiffReasons.length > 0) {
    globalIssues.push({
      category: 'reasons',
      message: `Mismatched REASONS values: ${valueDiffReasons.map((k) => `${k} ('${baseReasons.get(k)}' vs '${localReasons.get(k)}')`).join(', ')}`,
    })
  }

  // 2. Public brace-ui/types parity (ignoring React-only HTMLProps)
  const baseTypes = parseExportedTypes(
    path.join(BASE_UI_SRC, 'types', 'index.ts'),
  ).namedTypes.filter((t) => t !== 'HTMLProps')
  const localTypes = new Set(parseExportedTypes(path.join(SRC_DIR, 'types', 'index.ts')).namedTypes)
  const missingPublicTypes = baseTypes.filter((t) => !localTypes.has(t))
  if (missingPublicTypes.length > 0) {
    globalIssues.push({
      category: 'types',
      message: `Missing public types in src/types/index.ts: ${missingPublicTypes.join(', ')}`,
    })
  }

  // 3. Public package.json subpath exports outside src/index.ts
  const basePkgPath = path.join(BASE_UI_ROOT, 'package.json')
  if (fs.existsSync(basePkgPath)) {
    const basePkg = JSON.parse(fs.readFileSync(basePkgPath, 'utf8'))
    const localExportKeys = new Set(Object.keys(localPkg.exports ?? {}))
    const missingSubpaths = Object.keys(basePkg.exports ?? {}).filter((sub) => {
      if (sub === '.' || sub === './package.json' || sub.startsWith('./internals')) {
        return false
      }
      const modName = sub.slice(2)
      if (isExcludedModule(modName)) {
        return false
      }
      return !localExportKeys.has(sub)
    })
    if (missingSubpaths.length > 0) {
      globalIssues.push({
        category: 'exports',
        message: `Base UI package.json public subpaths not exported locally: ${missingSubpaths.join(', ')}`,
      })
    }
  }

  return globalIssues
}

function main() {
  const args = parseArgs(process.argv.slice(2))

  if (args.help) {
    console.log(
      [
        'Usage: node scripts/check-parity.mjs [options]',
        '',
        'AST-based parity audit of brace-ui against ref/base-ui (powered by vite parseSync):',
        '  - package/build exports (src/index.ts, package.json, tsdown.config.ts)',
        '  - sub-components / parts (index.parts.ts / index.ts)',
        '  - component Props parity (deep recursive type & inheritance resolution)',
        '  - component State parity (deep recursive state type resolution)',
        '  - data-* attributes (*DataAttributes.ts keys & values)',
        '  - CSS variables (*CssVars.ts keys & values)',
        '  - colocated test suites, test case coverage (it/test counts), & prop:* test groups',
        '  - MDX docs, API tables, nav entries, and demo JSX trees / Tailwind classes',
        '',
        'Options:',
        '  -c, --component <name>  Check a single module (e.g. select, toast)',
        '  -v, --verbose           Show per-suite test case gaps and missing prop:* test groups',
        '  --all, --show-clean     Include modules with 0 gaps in text output',
        '  --json                  Print machine-readable JSON report',
        '  -h, --help              Show this help message',
      ].join('\n'),
    )
    process.exit(0)
  }

  if (!fs.existsSync(BASE_UI_SRC)) {
    console.error(
      `Base UI submodule not found at ${path.relative(ROOT, BASE_UI_SRC)}.\nRun: git submodule update --init ref/base-ui`,
    )
    process.exit(1)
  }

  const baseModules = parseIndexModules(path.join(BASE_UI_SRC, 'index.ts')).filter(
    (m) => !isExcludedModule(m),
  )
  const localRootExports = parseIndexModules(path.join(SRC_DIR, 'index.ts'))
  const localDirs = new Set(
    fs
      .readdirSync(SRC_DIR, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name),
  )

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
  const globalIssues = args.component ? [] : checkGlobalParity(pkg)
  const context = {
    rootExports: new Set(localRootExports),
    pkgExports: new Set(Object.keys(pkg.exports ?? {})),
    tsdownText: readTextIfExists(path.join(ROOT, 'tsdown.config.ts')) ?? '',
    navText: readTextIfExists(path.join(DOCS_DIR, 'src', 'nav.ts')) ?? '',
  }

  const targetModules = args.component ? [args.component] : baseModules
  const migrated = []
  const unmigrated = []

  for (const mod of targetModules) {
    if (!baseModules.includes(mod)) {
      console.error(`Unknown Base UI module: "${mod}"`)
      process.exit(1)
    }
    if (localDirs.has(mod)) {
      migrated.push(checkModule(mod, context))
    } else {
      unmigrated.push(mod)
    }
  }

  const withGaps = migrated.filter((r) => r.issues.length > 0)
  const cleanCount = migrated.length - withGaps.length
  const totalIssues = withGaps.reduce((sum, r) => sum + r.issues.length, 0) + globalIssues.length
  const totalMissingProps = migrated.reduce((sum, r) => sum + r.counts.missingPropsCount, 0)
  const totalMissingState = migrated.reduce((sum, r) => sum + r.counts.missingStateCount, 0)
  const totalBaseCases = migrated.reduce((sum, r) => sum + r.counts.baseTestCases, 0)
  const totalLocalCases = migrated.reduce((sum, r) => sum + r.counts.localTestCases, 0)
  const totalBaseExamples = migrated.reduce((sum, r) => sum + r.counts.baseExamples, 0)
  const totalMatchedExamples = migrated.reduce((sum, r) => sum + r.counts.matchedExamples, 0)
  const totalPresentationDrift = migrated.reduce(
    (sum, r) => sum + r.examples.presentationDriftCount,
    0,
  )
  const totalDriftedExamples = migrated.reduce((sum, r) => sum + r.counts.driftedExamples, 0)
  const overallTestCoveragePct =
    totalBaseCases > 0 ? Math.round((totalLocalCases / totalBaseCases) * 100) : 100

  if (args.json) {
    console.log(
      JSON.stringify(
        {
          summary: {
            totalBaseUiModules: baseModules.length,
            migratedCount: migrated.length,
            unmigratedCount: unmigrated.length,
            cleanCount,
            modulesWithGaps: withGaps.length,
            totalIssues,
            totalMissingProps,
            totalMissingState,
            totalBaseTestCases: totalBaseCases,
            totalLocalTestCases: totalLocalCases,
            overallTestCoveragePct,
            totalBaseExamples,
            totalMatchedExamples,
            totalDriftedExamples,
            totalPresentationDrift,
          },
          unmigrated,
          globalIssues,
          results: migrated,
        },
        null,
        2,
      ),
    )
  } else {
    console.log(
      `Base UI AST Parity Check — ${migrated.length}/${baseModules.length} modules migrated (${cleanCount} clean, ${withGaps.length} with gaps, ${unmigrated.length} not yet migrated)`,
    )
    console.log(
      `Totals: missing props=${totalMissingProps}, missing state fields=${totalMissingState}, test cases=${totalLocalCases}/${totalBaseCases} (${overallTestCoveragePct}%), docs examples=${totalMatchedExamples}/${totalBaseExamples} (${totalDriftedExamples} with API drift; ${totalPresentationDrift} with JSX/class drift)\n`,
    )

    if (globalIssues.length > 0) {
      console.log('[GLOBAL]')
      for (const issue of globalIssues) {
        console.log(`  - [${issue.category}] ${issue.message}`)
      }
    }

    const displayList = args.showClean || args.component ? migrated : withGaps
    for (const r of displayList) {
      const icon = r.issues.length === 0 ? 'PASS' : 'GAPS'
      console.log(
        `[${icon}] ${r.module} (props: ${r.counts.matchedProps}/${r.counts.baseProps}, cases: ${r.counts.localTestCases}/${r.counts.baseTestCases} [${r.counts.testCaseCoveragePct}%], suites: ${r.counts.localTests}/${r.counts.baseTests}, examples: ${r.counts.matchedExamples}/${r.counts.baseExamples})`,
      )
      for (const issue of r.issues) {
        console.log(`  - [${issue.category}] ${issue.message}`)
      }
      if (args.verbose || args.component) {
        const under = r.testSuiteDetails.filter(
          (s) => s.localCases < s.baseCases || s.missingPropTestGroups.length > 0,
        )
        for (const s of under) {
          const propInfo =
            s.missingPropTestGroups.length > 0
              ? ` | missing prop:* tests: ${s.missingPropTestGroups.join(', ')}`
              : ''
          console.log(`      * ${s.suite}: ${s.localCases}/${s.baseCases} cases${propInfo}`)
        }
        for (const d of r.examples.matchedDetails) {
          const diffs = []
          if (d.missingParts.length > 0) {
            diffs.push(`missing parts: ${d.missingParts.join(', ')}`)
          }
          if (d.missingApis.length > 0) {
            diffs.push(`missing APIs: ${d.missingApis.join(', ')}`)
          }
          if (d.missingProps.length > 0) {
            diffs.push(`missing props: ${d.missingProps.join(', ')}`)
          }
          if (diffs.length > 0) {
            console.log(`      * demo ${d.baseDemo} (${d.localDemo}.tsx): ${diffs.join(' | ')}`)
          }
          for (const diff of d.presentationDiffs) {
            const details =
              diff.kind === 'dynamic-class'
                ? 'dynamic class cannot be verified statically'
                : diff.kind === 'analysis'
                  ? diff.actual
                  : `expected ${JSON.stringify(diff.expected)}, got ${JSON.stringify(diff.actual)}`
            console.log(
              `      * demo ${d.baseDemo} (${d.localDemo}.tsx) ${diff.kind}${diff.location ? ` at ${diff.location}` : ''}: ${details}`,
            )
          }
        }
      }
    }

    if (withGaps.length === 0 && !args.showClean && !args.component) {
      console.log('All migrated modules passed AST parity checks with 0 gaps.')
    }

    if (unmigrated.length > 0) {
      console.log(`\nNot yet migrated (${unmigrated.length}): ${unmigrated.join(', ')}`)
    }
  }

  if (totalIssues > 0) {
    process.exit(1)
  }
}

main()
