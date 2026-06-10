export type CodeLanguage = {
  label: string
  value: string
}

export const codeLanguages: CodeLanguage[] = [
  { label: 'Plain text', value: 'plaintext' },
  { label: 'JavaScript', value: 'javascript' },
  { label: 'TypeScript', value: 'typescript' },
  { label: 'Java', value: 'java' },
  { label: 'Python', value: 'python' },
  { label: 'Rust', value: 'rust' },
  { label: 'Go', value: 'go' },
  { label: 'C', value: 'c' },
  { label: 'C++', value: 'cpp' },
  { label: 'JSON', value: 'json' },
  { label: 'Bash', value: 'bash' },
  { label: 'Markdown', value: 'markdown' },
  { label: 'YAML', value: 'yaml' },
  { label: 'CSS', value: 'css' },
  { label: 'HTML', value: 'xml' },
]

export function languageLabel(value: string | null | undefined) {
  return codeLanguages.find((language) => language.value === value)?.label ?? value ?? 'Plain text'
}
