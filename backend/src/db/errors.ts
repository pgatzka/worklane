const UNIQUE_VIOLATION = '23505'

/**
 * The name of the unique constraint or unique index that the failed
 * statement violated, or undefined when it failed for another reason.
 */
export function violatedUniqueConstraint(error: unknown): string | undefined {
  // Drizzle wraps the error of the driver in `cause`.
  for (let current = error; current instanceof Error; current = current.cause) {
    const { code, constraint } = current as {
      code?: unknown
      constraint?: unknown
    }
    if (code === UNIQUE_VIOLATION) {
      return typeof constraint === 'string' ? constraint : ''
    }
  }
  return undefined
}
