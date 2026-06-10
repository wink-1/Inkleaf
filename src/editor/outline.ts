import type { Editor } from '@tiptap/core'

export type OutlineItem = {
  id: string
  level: number
  title: string
  pos: number
}

export function extractOutline(editor: Editor | null | undefined): OutlineItem[] {
  if (!editor) return []

  const items: OutlineItem[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name !== 'heading') return

    const title = node.textContent.trim()
    if (!title) return

    items.push({
      id: `${pos}-${node.attrs.level}-${title}`,
      level: node.attrs.level,
      title,
      pos,
    })
  })

  return items
}

export function currentCodeBlockLanguage(editor: Editor | null | undefined) {
  if (!editor) return null

  const { $from } = editor.state.selection
  for (let depth = $from.depth; depth >= 0; depth -= 1) {
    const node = $from.node(depth)
    if (node.type.name === 'codeBlock') {
      return (node.attrs.language as string | null) || 'plaintext'
    }
  }

  return null
}

export function setCodeBlockLanguage(editor: Editor | null | undefined, language: string) {
  if (!editor || currentCodeBlockLanguage(editor) === null) return false

  return editor.chain().focus().updateAttributes('codeBlock', { language }).run()
}
