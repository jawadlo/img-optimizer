/** The message alone, without the prefix Electron adds to errors from the main process. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'Something went wrong'
  return error.message.replace(/^Error invoking remote method '[^']*': (?:\w*Error: )?/, '')
}
