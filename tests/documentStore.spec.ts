import { createPinia, setActivePinia } from 'pinia'

import { basename, countWords, useDocumentStore } from '@/stores/document'

describe('document store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('tracks dirty state across editing and saving', () => {
    const store = useDocumentStore()

    store.loadDocument({ path: '/tmp/example.md', markdown: '# Saved' })
    expect(store.title).toBe('example.md')
    expect(store.dirty).toBe(false)

    store.updateMarkdown('# Changed')
    expect(store.dirty).toBe(true)

    store.markSaved({ path: '/tmp/example.md', markdown: '# Changed' })
    expect(store.dirty).toBe(false)
    expect(store.markdown).toBe('# Changed')
  })

  it('defaults to writing mode with optional panels hidden', () => {
    const store = useDocumentStore()

    expect(store.settings.layoutMode).toBe('writing')
    expect(store.settings.sidebarVisible).toBe(false)
    expect(store.settings.outlineVisible).toBe(false)
    expect(store.settings.editorWidth).toBe(1120)
    expect(store.settings.fontSize).toBe(17)

    store.toggleSidebar()
    expect(store.settings.sidebarVisible).toBe(true)
    expect(store.settings.layoutMode).toBe('workspace')

    store.toggleOutline()
    expect(store.settings.outlineVisible).toBe(true)
  })

  it('normalizes legacy settings after loading recent state', () => {
    const store = useDocumentStore()

    store.applyRecentState({
      settings: {
        autoSave: true,
        editorWidth: 820,
        fontSize: 99,
        codeTheme: 'github-light',
        layoutMode: 'writing',
        sidebarVisible: false,
        outlineVisible: false,
      },
    })

    expect(store.settings.editorWidth).toBe(1120)
    expect(store.settings.fontSize).toBe(24)
    expect(store.settings.codeTheme).toBe('github-light')
  })

  it('resets to a new untitled document', () => {
    const store = useDocumentStore()

    store.loadDocument({ path: 'C:\\docs\\old.md', markdown: 'old' })
    store.updateMarkdown('changed')
    store.resetNew()

    expect(store.path).toBeNull()
    expect(store.title).toContain('未命名')
    expect(store.markdown).toBe('')
    expect(store.dirty).toBe(false)
  })

  it('supports multiple tabs and preserves dirty state per tab', () => {
    const store = useDocumentStore()

    store.openDocument({ path: '/tmp/a.md', markdown: '# A' })
    store.createNewTab()
    store.updateMarkdown('# Draft')

    expect(store.tabs).toHaveLength(2)
    expect(store.dirty).toBe(true)

    store.activateTab('/tmp/a.md')
    expect(store.title).toBe('a.md')
    expect(store.dirty).toBe(false)
  })

  it('counts CJK characters and latin words', () => {
    expect(countWords('你好 world test')).toBe(4)
  })

  it('extracts basenames from posix and windows paths', () => {
    expect(basename('/tmp/example.md')).toBe('example.md')
    expect(basename('C:\\docs\\example.md')).toBe('example.md')
  })
})
