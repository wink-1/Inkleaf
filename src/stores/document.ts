import { defineStore } from 'pinia'

export type MarkdownDocument = {
  path: string | null
  markdown: string
}

export type FileTreeNode = {
  name: string
  path: string
  kind: 'file' | 'directory'
  children?: FileTreeNode[]
}

export type DocumentTab = MarkdownDocument & {
  id: string
  title: string
  dirty: boolean
  lastSavedAt: string | null
}

export type WorkspaceSettings = {
  autoSave: boolean
  editorWidth: number
  fontSize: number
  codeTheme: 'github-dark' | 'github-light'
  layoutMode: 'writing' | 'workspace'
  sidebarVisible: boolean
  outlineVisible: boolean
}

export type RecentState = {
  recentFiles: string[]
  recentFolders: string[]
  settings: WorkspaceSettings
}

const defaultSettings: WorkspaceSettings = {
  autoSave: false,
  editorWidth: 1120,
  fontSize: 17,
  codeTheme: 'github-dark',
  layoutMode: 'writing',
  sidebarVisible: false,
  outlineVisible: false,
}

export const useDocumentStore = defineStore('document', {
  state: () => {
    const initialTab = createUntitledTab()

    return {
      tabs: [initialTab] as DocumentTab[],
      activeTabId: initialTab.id,
      openFolder: null as string | null,
      fileTree: [] as FileTreeNode[],
      recentFiles: [] as string[],
      recentFolders: [] as string[],
      settings: { ...defaultSettings } as WorkspaceSettings,
    }
  },
  getters: {
    activeTab: (state) => state.tabs.find((tab) => tab.id === state.activeTabId) ?? state.tabs[0],
    path(): string | null {
      return this.activeTab?.path ?? null
    },
    title(): string {
      return this.activeTab?.title ?? '未命名.md'
    },
    markdown(): string {
      return this.activeTab?.markdown ?? ''
    },
    dirty(): boolean {
      return Boolean(this.activeTab?.dirty)
    },
    lastSavedAt(): string | null {
      return this.activeTab?.lastSavedAt ?? null
    },
    hasDirtyTabs: (state) => state.tabs.some((tab) => tab.dirty),
    wordCount(): number {
      return countWords(this.markdown)
    },
  },
  actions: {
    resetNew() {
      this.tabs = [createUntitledTab()]
      this.activeTabId = this.tabs[0].id
    },
    createNewTab() {
      const tab = createUntitledTab(nextUntitledNumber(this.tabs))
      this.tabs.push(tab)
      this.activeTabId = tab.id
      return tab
    },
    loadDocument(document: MarkdownDocument) {
      const tab = this.activeTab
      if (!tab) return

      Object.assign(tab, createTabFromDocument(document))
      this.activeTabId = tab.id
      this.addRecentFile(document.path)
    },
    openDocument(document: MarkdownDocument) {
      if (document.path) {
        const existing = this.tabs.find((tab) => tab.path === document.path)
        if (existing) {
          this.activeTabId = existing.id
          return existing
        }
      }

      const tab = createTabFromDocument(document)
      if (this.tabs.length === 1 && !this.tabs[0].path && !this.tabs[0].markdown && !this.tabs[0].dirty) {
        this.tabs = [tab]
      } else {
        this.tabs.push(tab)
      }
      this.activeTabId = tab.id
      this.addRecentFile(document.path)
      return tab
    },
    activateTab(id: string) {
      if (this.tabs.some((tab) => tab.id === id)) {
        this.activeTabId = id
      }
    },
    closeTab(id: string) {
      const index = this.tabs.findIndex((tab) => tab.id === id)
      if (index === -1) return null

      const [closed] = this.tabs.splice(index, 1)
      if (!this.tabs.length) {
        this.tabs.push(createUntitledTab())
      }
      if (this.activeTabId === id) {
        this.activeTabId = this.tabs[Math.max(0, index - 1)]?.id ?? this.tabs[0].id
      }
      return closed
    },
    updateMarkdown(markdown: string) {
      const tab = this.activeTab
      if (!tab || markdown === tab.markdown) return

      tab.markdown = markdown
      tab.dirty = true
    },
    updateActiveTabSnapshot(markdown: string, markDirty = false) {
      const tab = this.activeTab
      if (!tab) return

      tab.markdown = markdown
      if (markDirty) tab.dirty = true
    },
    markSaved(document: MarkdownDocument) {
      const tab = this.activeTab
      if (!tab) return

      tab.path = document.path
      tab.title = document.path ? basename(document.path) : tab.title
      tab.markdown = document.markdown
      tab.dirty = false
      tab.lastSavedAt = new Date().toISOString()
      this.addRecentFile(document.path)
    },
    setOpenFolder(path: string | null, tree: FileTreeNode[] = []) {
      this.openFolder = path
      this.fileTree = tree
      this.settings.sidebarVisible = Boolean(path)
      this.settings.layoutMode = path ? 'workspace' : 'writing'
      this.addRecentFolder(path)
    },
    applyRecentState(state: Partial<RecentState> | null | undefined) {
      if (!state) return

      this.recentFiles = dedupePaths(state.recentFiles ?? [])
      this.recentFolders = dedupePaths(state.recentFolders ?? [])
      this.settings = normalizeSettings(state.settings)
    },
    updateSettings(settings: Partial<WorkspaceSettings>) {
      this.settings = { ...this.settings, ...settings }
    },
    setSidebarVisible(visible: boolean) {
      this.settings.sidebarVisible = visible
      this.settings.layoutMode = visible ? 'workspace' : 'writing'
    },
    toggleSidebar() {
      this.setSidebarVisible(!this.settings.sidebarVisible)
    },
    setOutlineVisible(visible: boolean) {
      this.settings.outlineVisible = visible
    },
    toggleOutline() {
      this.setOutlineVisible(!this.settings.outlineVisible)
    },
    addRecentFile(path: string | null | undefined) {
      if (!path) return
      this.recentFiles = dedupePaths([path, ...this.recentFiles]).slice(0, 10)
    },
    addRecentFolder(path: string | null | undefined) {
      if (!path) return
      this.recentFolders = dedupePaths([path, ...this.recentFolders]).slice(0, 10)
    },
    recentState(): RecentState {
      return {
        recentFiles: this.recentFiles,
        recentFolders: this.recentFolders,
        settings: this.settings,
      }
    },
  },
})

export function createUntitledTab(index = 1): DocumentTab {
  return {
    id: `untitled-${index}-${randomId()}`,
    path: null,
    title: `未命名${index > 1 ? ` ${index}` : ''}.md`,
    markdown: '',
    dirty: false,
    lastSavedAt: null,
  }
}

export function createTabFromDocument(document: MarkdownDocument): DocumentTab {
  return {
    id: document.path ?? `untitled-${randomId()}`,
    path: document.path,
    title: document.path ? basename(document.path) : '未命名.md',
    markdown: document.markdown,
    dirty: false,
    lastSavedAt: new Date().toISOString(),
  }
}

export function basename(path: string) {
  return path.split(/[\\/]/).filter(Boolean).at(-1) ?? path
}

export function countWords(markdown: string) {
  const cjkCharacters = markdown.match(/[\u3400-\u9fff]/g)?.length ?? 0
  const words = markdown.match(/[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*/g)?.length ?? 0

  return cjkCharacters + words
}

function nextUntitledNumber(tabs: DocumentTab[]) {
  return tabs.filter((tab) => !tab.path).length + 1
}

function dedupePaths(paths: string[]) {
  return Array.from(new Set(paths.filter(Boolean)))
}

function normalizeSettings(settings: Partial<WorkspaceSettings> | null | undefined): WorkspaceSettings {
  const normalized = { ...defaultSettings, ...(settings ?? {}) }
  normalized.editorWidth = defaultSettings.editorWidth
  normalized.fontSize = clampNumber(normalized.fontSize, 14, 24, defaultSettings.fontSize)
  return normalized
}

function clampNumber(value: unknown, min: number, max: number, fallback: number) {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

function randomId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
}
