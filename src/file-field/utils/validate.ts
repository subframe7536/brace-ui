export type FileFieldRejectionReason =
  | 'file-too-large'
  | 'file-too-small'
  | 'file-invalid-type'
  | 'too-many-files'
  | 'duplicate'
  | 'custom'

export interface FileFieldRejection {
  /**
   * The file that was rejected.
   */
  file: File
  /**
   * The primary reason why the file was rejected.
   */
  reason: FileFieldRejectionReason
  /**
   * All validation reasons that failed for this file.
   * Contains a single entry unless `collectAllRejectionReasons` is enabled.
   */
  reasons?: ReadonlyArray<FileFieldRejectionReason> | undefined
  /**
   * Optional error message returned by a custom `validate` callback.
   */
  message?: string | undefined
}

export interface ValidateFilesOptions {
  accept?: string | ReadonlyArray<string> | undefined
  multiple?: boolean | undefined
  directory?: boolean | undefined
  maxFiles?: number | undefined
  maxSize?: number | undefined
  minSize?: number | undefined
  validate?: ((file: File) => string | null | undefined) | undefined
  allowDuplicates?: boolean | undefined
  /**
   * When `true`, evaluates all validation rules for each file and populates `rejection.reasons`
   * with every matching failure reason instead of stopping at the first failure.
   * @default false
   */
  collectAllRejectionReasons?: boolean | undefined
}

export interface ValidateFilesResult {
  accepted: Array<File>
  rejected: Array<FileFieldRejection>
  nextFiles: Array<File>
}

/**
 * Normalizes an `accept` prop value into a comma-separated string suitable for `<input accept>`.
 */
export function normalizeAccept(accept?: string | ReadonlyArray<string>): string | undefined {
  if (!accept) {
    return undefined
  }
  const raw = typeof accept === 'string' ? accept : accept.join(',')
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

/**
 * Parses an `accept` prop into normalized lowercase tokens (MIME types, MIME wildcards, or extensions).
 */
export function parseAcceptTokens(accept?: string | ReadonlyArray<string>): Array<string> {
  if (!accept) {
    return []
  }
  const entries = typeof accept === 'string' ? [accept] : accept
  const tokens: Array<string> = []
  for (const entry of entries) {
    for (const part of entry.split(',')) {
      const normalized = part.trim().toLowerCase()
      if (normalized.length > 0) {
        tokens.push(normalized)
      }
    }
  }
  return tokens
}

/**
 * Returns whether a `File` matches at least one parsed `accept` token.
 */
export function matchesAccept(file: File, tokens: ReadonlyArray<string>): boolean {
  if (tokens.length === 0) {
    return true
  }
  const fileType = file.type.toLowerCase()
  if (fileType === 'application/x-moz-file') {
    return true
  }
  const fileName = file.name.toLowerCase()

  for (const token of tokens) {
    if (token === '*' || token === '*/*') {
      return true
    }
    if (token.startsWith('.')) {
      if (fileName.endsWith(token)) {
        return true
      }
    } else if (token.endsWith('/*')) {
      const prefix = token.slice(0, -1)
      if (fileType.startsWith(prefix)) {
        return true
      }
    } else if (fileType === token) {
      return true
    }
  }

  return false
}

/**
 * Best-effort check for whether a dragged `DataTransferItem` MIME type matches `accept` tokens.
 * Returns `true` when the item's type is unknown or when extension-only tokens are configured.
 */
export function matchesDraggedItemType(mimeType: string, tokens: ReadonlyArray<string>): boolean {
  if (tokens.length === 0 || !mimeType) {
    return true
  }
  const normalizedType = mimeType.toLowerCase()
  if (normalizedType === 'application/x-moz-file') {
    return true
  }
  let hasExtensionOnly = true

  for (const token of tokens) {
    if (token === '*' || token === '*/*') {
      return true
    }
    if (token.startsWith('.')) {
      continue
    }
    hasExtensionOnly = false
    if (token.endsWith('/*')) {
      if (normalizedType.startsWith(token.slice(0, -1))) {
        return true
      }
    } else if (normalizedType === token) {
      return true
    }
  }

  return hasExtensionOnly
}

/**
 * Compares two `File` instances for equality by reference or metadata signature.
 */
export function isDuplicateFile(a: File, b: File): boolean {
  return (
    a === b ||
    (a.name === b.name &&
      a.size === b.size &&
      a.lastModified === b.lastModified &&
      a.type === b.type &&
      (a.webkitRelativePath || '') === (b.webkitRelativePath || ''))
  )
}

/**
 * Compares two file arrays for shallow equality.
 */
export function areFileArraysEqual(a: ReadonlyArray<File>, b: ReadonlyArray<File>): boolean {
  if (a === b) {
    return true
  }
  if (a.length !== b.length) {
    return false
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return false
    }
  }
  return true
}

/**
 * Validates incoming files against accept, size, count, duplicate, and custom constraints.
 */
export function validateFiles(
  incomingFiles: ReadonlyArray<File>,
  existingFiles: ReadonlyArray<File>,
  options: ValidateFilesOptions,
): ValidateFilesResult {
  const multiple = Boolean(options.multiple)
  const directory = Boolean(options.directory)
  const allowDuplicates = Boolean(options.allowDuplicates)
  const acceptTokens = parseAcceptTokens(options.accept)
  const baseFiles = multiple ? existingFiles : []
  const effectiveMaxFiles =
    multiple || directory
      ? options.maxFiles
      : options.maxFiles !== undefined
        ? Math.min(options.maxFiles, 1)
        : 1

  const accepted: Array<File> = []
  const rejected: Array<FileFieldRejection> = []

  const collectAll = Boolean(options.collectAllRejectionReasons)

  for (const file of incomingFiles) {
    const reasons: Array<FileFieldRejectionReason> = []
    let customMessage: string | undefined

    if (!matchesAccept(file, acceptTokens)) {
      reasons.push('file-invalid-type')
      if (!collectAll) {
        rejected.push({ file, reason: 'file-invalid-type' })
        continue
      }
    }

    if (options.minSize !== undefined && file.size < options.minSize) {
      reasons.push('file-too-small')
      if (!collectAll) {
        rejected.push({ file, reason: 'file-too-small' })
        continue
      }
    }

    if (options.maxSize !== undefined && file.size > options.maxSize) {
      reasons.push('file-too-large')
      if (!collectAll) {
        rejected.push({ file, reason: 'file-too-large' })
        continue
      }
    }

    if (options.validate) {
      const message = options.validate(file)
      if (typeof message === 'string' && message.length > 0) {
        reasons.push('custom')
        customMessage = message
        if (!collectAll) {
          rejected.push({ file, reason: 'custom', message })
          continue
        }
      }
    }

    if (
      !allowDuplicates &&
      (baseFiles.some((existing) => isDuplicateFile(existing, file)) ||
        accepted.some((existing) => isDuplicateFile(existing, file)))
    ) {
      reasons.push('duplicate')
      if (!collectAll) {
        rejected.push({ file, reason: 'duplicate' })
        continue
      }
    }

    if (
      effectiveMaxFiles !== undefined &&
      baseFiles.length + accepted.length >= effectiveMaxFiles
    ) {
      reasons.push('too-many-files')
      if (!collectAll) {
        rejected.push({ file, reason: 'too-many-files' })
        continue
      }
    }

    if (reasons.length > 0) {
      rejected.push({
        file,
        reason: reasons[0]!,
        reasons,
        ...(customMessage !== undefined ? { message: customMessage } : {}),
      })
      continue
    }

    accepted.push(file)
  }

  const nextFiles =
    accepted.length === 0
      ? [...existingFiles]
      : multiple
        ? [...existingFiles, ...accepted]
        : accepted

  return { accepted, rejected, nextFiles }
}

const SIZE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const

/**
 * Formats a byte count into a human-readable file size string (e.g. `1.5 KB`, `2.25 MB`).
 */
export function formatFileSize(bytes: number, precision?: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B'
  }
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), SIZE_UNITS.length - 1)
  if (unitIndex === 0) {
    return `${Math.round(bytes)} B`
  }
  const value = bytes / 1024 ** unitIndex
  const decimals =
    precision !== undefined && Number.isFinite(precision)
      ? Math.max(0, Math.floor(precision))
      : unitIndex === 1
        ? 1
        : 2
  return `${Number.parseFloat(value.toFixed(decimals))} ${SIZE_UNITS[unitIndex]}`
}
