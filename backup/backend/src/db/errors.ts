const UNIQUE_VIOLATION = '23505'
const FOREIGN_KEY_VIOLATION = '23503'

function violatedConstraint(
  error: unknown,
  violation: string,
): string | undefined {
  // Drizzle wraps the error of the driver in `cause`.
  for (let current = error; current instanceof Error; current = current.cause) {
    const { code, constraint } = current as {
      code?: unknown
      constraint?: unknown
    }
    if (code === violation) {
      return typeof constraint === 'string' ? constraint : ''
    }
  }
  return undefined
}

/**
 * The name of the unique constraint or unique index that the failed
 * statement violated, or undefined when it failed for another reason.
 */
export function violatedUniqueConstraint(error: unknown): string | undefined {
  return violatedConstraint(error, UNIQUE_VIOLATION)
}

/**
 * The name of the foreign key that the failed statement violated, or
 * undefined when it failed for another reason.
 */
export function violatedForeignKey(error: unknown): string | undefined {
  return violatedConstraint(error, FOREIGN_KEY_VIOLATION)
}
