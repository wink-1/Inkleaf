import type { Editor } from '@tiptap/core'

export function applyMarkdownShortcuts(editor: Editor) {
  const { state } = editor
  const { $from } = state.selection
  const node = $from.parent

  if (node.type.name !== 'paragraph') return false

  const text = node.textContent
  const start = $from.start()

  const headingMatch = /^(#{1,6})\s/.exec(text)
  if (headingMatch) {
    const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6
    const prefixLength = level + 1

    return editor
      .chain()
      .deleteRange({ from: start, to: start + prefixLength })
      .setNode('heading', { level })
      .run()
  }

  if (/^[-*+]\s/.test(text)) {
    return editor.chain().deleteRange({ from: start, to: start + 2 }).toggleBulletList().run()
  }

  const orderedListMatch = /^(\d+)\.\s/.exec(text)
  if (orderedListMatch) {
    const prefixLength = orderedListMatch[0].length
    return editor.chain().deleteRange({ from: start, to: start + prefixLength }).toggleOrderedList().run()
  }

  if (/^>\s/.test(text)) {
    return editor.chain().deleteRange({ from: start, to: start + 2 }).toggleBlockquote().run()
  }

  const codeBlockMatch = /^```([A-Za-z0-9_-]*)$/.exec(text)
  if (codeBlockMatch) {
    return editor
      .chain()
      .deleteRange({ from: start, to: start + text.length })
      .setCodeBlock({ language: codeBlockMatch[1] || '' })
      .run()
  }

  return false
}
