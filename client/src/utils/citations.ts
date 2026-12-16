const CITATION = /\[(S\d+)\]/g

/** Turns "[S1]" markers into markdown links we can render as citation chips. */
export function linkifyCitations(content: string): string {
  return content.replace(CITATION, (_m, id: string) => `[${id}](#cite-${id})`)
}

/** Removes citation markers, e.g. for copying an answer as plain text. */
export function stripCitations(content: string): string {
  return content.replace(CITATION, '').replace(/ +([.,;:!?])/g, '$1')
}
