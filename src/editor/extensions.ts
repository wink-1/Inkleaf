import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { Markdown } from '@tiptap/markdown'
import StarterKit from '@tiptap/starter-kit'
import { common, createLowlight } from 'lowlight'

const lowlight = createLowlight(common)

const EnterpriseCodeBlock = CodeBlockLowlight.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      language: {
        default: 'plaintext',
        parseHTML: (element) => element.getAttribute('data-language') || element.getAttribute('class')?.replace('language-', ''),
        renderHTML: (attributes) => ({
          class: `language-${attributes.language || 'plaintext'}`,
          'data-language': attributes.language || 'plaintext',
        }),
      },
    }
  },
})

export function createEditorExtensions() {
  return [
    StarterKit.configure({
      codeBlock: false,
    }),
    EnterpriseCodeBlock.configure({
      lowlight,
      defaultLanguage: 'plaintext',
      languageClassPrefix: 'language-',
      HTMLAttributes: {
        spellcheck: 'false',
      },
    }),
    Markdown.configure({
      indentation: { style: 'space', size: 2 },
    }),
  ]
}
