import { Editor } from '@tiptap/core'

import { createEditorExtensions } from '@/editor/extensions'
import { applyMarkdownShortcuts } from '@/editor/markdownShortcuts'
import { extractOutline, setCodeBlockLanguage } from '@/editor/outline'

function createMarkdownEditor(markdown = '') {
  return new Editor({
    extensions: createEditorExtensions(),
    content: markdown,
    contentType: 'markdown',
  })
}

function setPlainParagraph(editor: Editor, text: string) {
  editor.commands.setContent({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text }],
      },
    ],
  })
  editor.commands.setTextSelection(text.length + 1)
}

describe('Markdown conversion', () => {
  it('parses headings, lists, quotes, and code blocks into editor JSON', () => {
    const editor = createMarkdownEditor(`# Title

- item

> quote

\`\`\`ts
const value = 1
\`\`\`
`)

    const json = editor.getJSON()

    expect(json.content?.[0]).toMatchObject({
      type: 'heading',
      attrs: { level: 1 },
    })
    expect(json.content?.[1]).toMatchObject({ type: 'bulletList' })
    expect(json.content?.[2]).toMatchObject({ type: 'blockquote' })
    expect(json.content?.[3]).toMatchObject({
      type: 'codeBlock',
      attrs: { language: 'ts' },
    })

    editor.destroy()
  })

  it('serializes editor content back to stable Markdown semantics', () => {
    const editor = createMarkdownEditor(`# Title

This is **bold** and *italic*.

1. first
2. second
`)

    const markdown = editor.getMarkdown()

    expect(markdown).toContain('# Title')
    expect(markdown).toContain('**bold**')
    expect(markdown).toContain('*italic*')
    expect(markdown).toContain('1. first')
    expect(markdown).toContain('2. second')

    editor.destroy()
  })

  it('preserves fenced code block languages', () => {
    const editor = createMarkdownEditor(`\`\`\`java
void dfs(TreeNode root) {
  return;
}
\`\`\`
`)

    expect(editor.getJSON().content?.[0]).toMatchObject({
      type: 'codeBlock',
      attrs: { language: 'java' },
    })
    expect(editor.getMarkdown()).toContain('```java')

    editor.commands.setTextSelection(3)
    expect(setCodeBlockLanguage(editor, 'rust')).toBe(true)
    expect(editor.getMarkdown()).toContain('```rust')

    editor.destroy()
  })

  it('extracts an outline from headings', () => {
    const editor = createMarkdownEditor(`# Title

## Details
`)

    expect(extractOutline(editor).map((item) => [item.level, item.title])).toEqual([
      [1, 'Title'],
      [2, 'Details'],
    ])

    editor.destroy()
  })

  it('converts markdown shortcuts in the active paragraph', () => {
    const editor = createMarkdownEditor()

    setPlainParagraph(editor, '# Heading')
    expect(applyMarkdownShortcuts(editor)).toBe(true)
    expect(editor.getJSON().content?.[0]).toMatchObject({
      type: 'heading',
      attrs: { level: 1 },
    })
    expect(editor.getMarkdown()).toContain('# Heading')

    setPlainParagraph(editor, '- item')
    expect(applyMarkdownShortcuts(editor)).toBe(true)
    expect(editor.getJSON().content?.[0]).toMatchObject({ type: 'bulletList' })

    editor.destroy()
  })
})
