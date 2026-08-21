export interface LabMutation {
  type: 'REMOVE_FIELD' | 'RENAME_FIELD' | 'CHANGE_VALUE'
  field: string
  value?: number
}

export interface MutationResult {
  mutated: Record<string, unknown>
  description: string
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v))
}

export function listRawFields(raw: Record<string, unknown>): string[] {
  return Object.keys(raw).filter((k) => k !== 'product_url' && k !== 'product_page_url')
}

export function applyMutation(raw: Record<string, unknown>, mutation: LabMutation): MutationResult {
  const mutated = clone(raw)

  if (mutation.type === 'REMOVE_FIELD') {
    delete mutated[mutation.field]
    if (mutation.field === 'price') {
      // price may be nested {value,currency} — removing the wrapper kills extraction entirely
      delete mutated.price
      delete mutated.current_price
      delete mutated.offer_price
    }
    return { mutated, description: `Field "${mutation.field}" removed from collector output (selector died)` }
  }

  if (mutation.type === 'RENAME_FIELD') {
    const brokenKey = `${mutation.field}__renamed`
    if (mutation.field in mutated) {
      mutated[brokenKey] = mutated[mutation.field]
      delete mutated[mutation.field]
    } else if (mutation.field === 'price') {
      for (const alias of ['current_price', 'offer_price']) {
        if (alias in mutated) {
          mutated[`${alias}__renamed`] = mutated[alias]
          delete mutated[alias]
          break
        }
      }
    }
    return { mutated, description: `Field "${mutation.field}" renamed to "${brokenKey}" (site markup changed)` }
  }

  if (mutation.type === 'CHANGE_VALUE') {
    if (typeof mutation.value !== 'number' || !isFinite(mutation.value)) {
      throw new Error('CHANGE_VALUE requires a numeric value')
    }
    if (mutation.field === 'price') {
      if (mutated.price && typeof mutated.price === 'object') {
        ;(mutated.price as Record<string, unknown>).value = mutation.value
      } else {
        mutated.price = mutation.value
      }
    } else {
      mutated[mutation.field] = mutation.value
    }
    return { mutated, description: `Field "${mutation.field}" changed to ${mutation.value} (legitimate site update)` }
  }

  throw new Error(`Unknown mutation type: ${mutation.type}`)
}
