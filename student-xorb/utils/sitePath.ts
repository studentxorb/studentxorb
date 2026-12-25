export function sitePath(path: string): string {
  return (process.env.NEXT_PUBLIC_JOURNAL_BASE_PATH ?? '') + path;
}
