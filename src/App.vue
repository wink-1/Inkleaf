<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import {
  FilePlus2,
  FolderOpen,
  ListTree,
  Moon,
  PanelRight,
  Redo2,
  Save,
  SaveAll,
  Settings,
  Sun,
  Undo2,
  X,
} from 'lucide-vue-next'

import FileTree from '@/components/FileTree.vue'
import { createEditorExtensions } from '@/editor/extensions'
import { applyMarkdownShortcuts } from '@/editor/markdownShortcuts'
import { extractOutline } from '@/editor/outline'
import {
  openMarkdownDocument,
  openMarkdownFolder,
  saveMarkdownDocument,
  saveMarkdownDocumentAs,
} from '@/services/documentWorkflow'
import { getRecentState, isTauriRuntime, saveRecentState, takePendingOpenFiles } from '@/services/tauriFiles'
import { useDocumentStore, type DocumentTab } from '@/stores/document'

const documentStore = useDocumentStore()
const isDark = ref(localStorage.getItem('inkleaf-theme') === 'dark')
const isBusy = ref(false)
const errorMessage = ref<string | null>(null)
const toastMessage = ref<string | null>(null)
const showSettings = ref(false)
const suppressEditorUpdate = ref(false)
const outline = ref(extractOutline(null))
const cursorLabel = ref('1:1')
let unlistenMenu: UnlistenFn | null = null
let unlistenOpenFiles: UnlistenFn | null = null
let autoSaveTimer: number | null = null
let persistTimer: number | null = null

const editor = useEditor({
  extensions: createEditorExtensions(),
  content: '',
  contentType: 'markdown',
  autofocus: 'end',
  editorProps: {
    attributes: {
      class: 'prose-editor',
      spellcheck: 'true',
    },
  },
  onUpdate: ({ editor }) => {
    if (suppressEditorUpdate.value) return
    if (applyMarkdownShortcuts(editor)) return

    documentStore.updateMarkdown(editor.getMarkdown())
    refreshEditorMetadata()
  },
  onSelectionUpdate: refreshEditorMetadata,
  onCreate: refreshEditorMetadata,
})

const activeTab = computed(() => documentStore.activeTab)
const currentMarkdown = computed(() => editor.value?.getMarkdown() ?? documentStore.markdown)
const canUndo = computed(() => editor.value?.can().undo() ?? false)
const canRedo = computed(() => editor.value?.can().redo() ?? false)
const showSidebar = computed(() => documentStore.settings.sidebarVisible)
const showOutline = computed(() => documentStore.settings.outlineVisible && outline.value.length > 0)
const workspaceStyle = computed(() => ({
  '--editor-width': `${documentStore.settings.editorWidth}px`,
  '--editor-font-size': `${documentStore.settings.fontSize}px`,
}))
const workspaceClasses = computed(() => ({
  'with-sidebar': showSidebar.value,
  'with-outline': showOutline.value,
}))

function setEditorMarkdown(markdown: string) {
  if (!editor.value) return

  suppressEditorUpdate.value = true
  editor.value.commands.setContent(markdown, {
    contentType: 'markdown',
    emitUpdate: false,
  })

  nextTick(() => {
    suppressEditorUpdate.value = false
    refreshEditorMetadata()
  })
}

function snapshotActiveTab() {
  documentStore.updateActiveTabSnapshot(currentMarkdown.value)
}

function confirmCloseTab(tab: DocumentTab) {
  if (!tab.dirty) return true
  return window.confirm(`"${tab.title}" 还没有保存。要关闭这个标签吗？`)
}

async function runFileAction(action: () => Promise<void>) {
  errorMessage.value = null
  isBusy.value = true

  try {
    await action()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : String(error)
  } finally {
    isBusy.value = false
  }
}

async function newDocument() {
  snapshotActiveTab()
  const tab = documentStore.createNewTab()
  setEditorMarkdown(tab.markdown)
  editor.value?.commands.focus('end')
}

async function openDocument(path?: string) {
  snapshotActiveTab()

  await runFileAction(async () => {
    const opened = await openMarkdownDocument(path)
    if (!opened) return

    const tab = documentStore.openDocument(opened)
    setEditorMarkdown(tab.markdown)
    editor.value?.commands.focus('end')
    showToast(`已打开 ${tab.title}`)
  })
}

async function openExternalDocuments(paths: string[]) {
  const uniquePaths = [...new Set(paths)].filter(Boolean)
  for (const path of uniquePaths) {
    await openDocument(path)
  }
}

async function handleSystemOpenFiles(paths: string[]) {
  await openExternalDocuments(paths)
  await takePendingOpenFiles().catch(() => undefined)
}

async function openFolder() {
  await runFileAction(async () => {
    const opened = await openMarkdownFolder()
    if (!opened) return

    documentStore.setOpenFolder(opened.path, opened.tree)
    showToast('工作区已打开')
  })
}

function toggleWorkspace() {
  if (documentStore.openFolder) {
    documentStore.toggleSidebar()
    return
  }

  void openFolder()
}

async function saveDocument() {
  await runFileAction(async () => {
    const saved = await saveMarkdownDocument({
      path: documentStore.path,
      markdown: currentMarkdown.value,
    })

    if (saved) {
      documentStore.markSaved(saved)
      showToast('已保存')
    }
  })
}

async function saveDocumentAs() {
  await runFileAction(async () => {
    const saved = await saveMarkdownDocumentAs(currentMarkdown.value, documentStore.path)

    if (saved) {
      documentStore.markSaved(saved)
      showToast('已另存')
    }
  })
}

function activateTab(id: string) {
  if (id === documentStore.activeTabId) return

  snapshotActiveTab()
  documentStore.activateTab(id)
  setEditorMarkdown(documentStore.markdown)
  editor.value?.commands.focus('end')
}

function closeTab(tab: DocumentTab) {
  if (!confirmCloseTab(tab)) return

  if (tab.id === documentStore.activeTabId) {
    snapshotActiveTab()
  }
  documentStore.closeTab(tab.id)
  setEditorMarkdown(documentStore.markdown)
}

function toggleTheme() {
  isDark.value = !isDark.value
}

function jumpToOutline(pos: number) {
  editor.value?.chain().focus().setTextSelection(pos + 1).scrollIntoView().run()
}

function refreshEditorMetadata() {
  outline.value = extractOutline(editor.value)
  cursorLabel.value = cursorPositionLabel()
}

function cursorPositionLabel() {
  if (!editor.value) return '1:1'

  const before = editor.value.state.doc.textBetween(0, editor.value.state.selection.from, '\n', '\n')
  const lines = before.split('\n')
  return `${lines.length}:${(lines.at(-1)?.length ?? 0) + 1}`
}

function showToast(message: string) {
  toastMessage.value = message
  window.setTimeout(() => {
    if (toastMessage.value === message) toastMessage.value = null
  }, 2200)
}

function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (!documentStore.hasDirtyTabs) return

  event.preventDefault()
  event.returnValue = ''
}

function handleKeydown(event: KeyboardEvent) {
  const modifier = event.metaKey || event.ctrlKey
  if (!modifier) return

  const key = event.key.toLowerCase()
  if (key === 's') {
    event.preventDefault()
    void (event.shiftKey ? saveDocumentAs() : saveDocument())
  }
  if (key === 'n') {
    event.preventDefault()
    void newDocument()
  }
  if (key === 'w') {
    event.preventDefault()
    closeTab(activeTab.value)
  }
}

async function handleMenuAction(action: string) {
  if (action === 'new') await newDocument()
  if (action === 'open-file') await openDocument()
  if (action === 'open-folder') await openFolder()
  if (action === 'save') await saveDocument()
  if (action === 'save-as') await saveDocumentAs()
  if (action === 'close-tab') closeTab(activeTab.value)
  if (action === 'toggle-theme') toggleTheme()
  if (action === 'settings') showSettings.value = true
}

watch(
  isDark,
  (value) => {
    localStorage.setItem('inkleaf-theme', value ? 'dark' : 'light')
  },
  { immediate: true },
)

watch(
  () => [documentStore.title, documentStore.dirty] as const,
  ([title, dirty]) => {
    document.title = `${dirty ? '*' : ''}${title} - Inkleaf`
  },
  { immediate: true },
)

watch(
  () => documentStore.settings,
  () => {
    persistRecentState()
  },
  { deep: true },
)

watch(
  () => [documentStore.recentFiles, documentStore.recentFolders] as const,
  () => persistRecentState(),
  { deep: true },
)

watch(
  () => [documentStore.dirty, documentStore.path, documentStore.settings.autoSave, documentStore.markdown] as const,
  () => {
    if (autoSaveTimer) window.clearTimeout(autoSaveTimer)
    if (!documentStore.settings.autoSave || !documentStore.dirty || !documentStore.path) return

    autoSaveTimer = window.setTimeout(() => {
      void saveDocument()
    }, 1500)
  },
)

async function persistRecentState() {
  if (!isTauriRuntime()) return
  if (persistTimer) window.clearTimeout(persistTimer)

  persistTimer = window.setTimeout(() => {
    void saveRecentState(documentStore.recentState()).catch(() => undefined)
  }, 400)
}

onMounted(async () => {
  window.addEventListener('beforeunload', handleBeforeUnload)
  window.addEventListener('keydown', handleKeydown)

  if (isTauriRuntime()) {
    try {
      documentStore.applyRecentState(await getRecentState())
      unlistenMenu = await listen<string>('inkleaf-menu', (event) => {
        void handleMenuAction(event.payload)
      })
      unlistenOpenFiles = await listen<string[]>('inkleaf-open-files', (event) => {
        void handleSystemOpenFiles(event.payload)
      })

      const pendingOpenFiles = await takePendingOpenFiles()
      if (pendingOpenFiles.length) {
        await openExternalDocuments(pendingOpenFiles)
      }
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : String(error)
    }
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  window.removeEventListener('keydown', handleKeydown)
  if (autoSaveTimer) window.clearTimeout(autoSaveTimer)
  if (persistTimer) window.clearTimeout(persistTimer)
  void unlistenMenu?.()
  void unlistenOpenFiles?.()
  editor.value?.destroy()
})
</script>

<template>
  <main class="app-shell" :class="{ dark: isDark }" :style="workspaceStyle">
    <header class="toolbar" aria-label="文档工具栏">
      <div class="toolbar-group">
        <button class="icon-button" type="button" title="新建" :disabled="isBusy" @click="newDocument">
          <FilePlus2 :size="18" />
        </button>
        <button
          class="icon-button"
          :class="{ active: showSidebar }"
          type="button"
          title="打开工作区"
          :disabled="isBusy"
          @click="toggleWorkspace"
        >
          <FolderOpen :size="18" />
        </button>
        <button class="icon-button" type="button" title="打开文件" :disabled="isBusy" @click="openDocument()">
          <PanelRight :size="18" />
        </button>
        <button class="icon-button" type="button" title="保存" :disabled="isBusy" @click="saveDocument">
          <Save :size="18" />
        </button>
        <button class="icon-button" type="button" title="另存为" :disabled="isBusy" @click="saveDocumentAs">
          <SaveAll :size="18" />
        </button>
      </div>

      <div class="toolbar-divider" />

      <div class="toolbar-group">
        <button class="icon-button" type="button" title="撤销" :disabled="!canUndo" @click="editor?.chain().focus().undo().run()">
          <Undo2 :size="18" />
        </button>
        <button class="icon-button" type="button" title="重做" :disabled="!canRedo" @click="editor?.chain().focus().redo().run()">
          <Redo2 :size="18" />
        </button>
      </div>

      <div class="toolbar-spacer" />

      <div class="document-title" :title="documentStore.path ?? documentStore.title">
        <span class="dirty-dot" :class="{ active: documentStore.dirty }" />
        <span>{{ documentStore.title }}</span>
      </div>

      <button class="icon-button" type="button" title="设置" @click="showSettings = true">
        <Settings :size="18" />
      </button>
      <button
        class="icon-button"
        :class="{ active: documentStore.settings.outlineVisible }"
        type="button"
        title="显示/隐藏大纲"
        @click="documentStore.toggleOutline()"
      >
        <ListTree :size="18" />
      </button>
      <button class="icon-button" type="button" title="切换深色模式" @click="toggleTheme">
        <Moon v-if="!isDark" :size="18" />
        <Sun v-else :size="18" />
      </button>
    </header>

    <section v-if="errorMessage" class="error-bar" role="alert">
      {{ errorMessage }}
      <button type="button" @click="errorMessage = null">关闭</button>
    </section>

    <section class="workspace" :class="workspaceClasses">
      <aside v-if="showSidebar" class="sidebar" aria-label="文件树">
        <div class="panel-title">
          <span>工作区</span>
          <button type="button" @click="openFolder">更换</button>
        </div>
        <FileTree
          v-if="documentStore.fileTree.length"
          :nodes="documentStore.fileTree"
          :active-path="documentStore.path"
          @open-file="openDocument"
        />
        <div v-else class="empty-panel">
          <p>当前工作区没有 Markdown 文件。</p>
          <button type="button" @click="openFolder">更换工作区</button>
        </div>
      </aside>

      <section class="editor-column">
        <nav class="tabs" aria-label="打开的文档">
          <button
            v-for="tab in documentStore.tabs"
            :key="tab.id"
            class="tab"
            :class="{ active: tab.id === documentStore.activeTabId }"
            type="button"
            :title="tab.path ?? tab.title"
            @click="activateTab(tab.id)"
          >
            <span class="dirty-dot" :class="{ active: tab.dirty }" />
            <span>{{ tab.title }}</span>
            <X :size="13" @click.stop="closeTab(tab)" />
          </button>
        </nav>

        <section class="editor-stage" aria-label="Markdown 编辑区">
          <EditorContent v-if="editor" :editor="editor" />
        </section>
      </section>

      <aside v-if="showOutline" class="outline-panel" aria-label="文档大纲">
        <div class="panel-title">
          <span>大纲</span>
        </div>
        <button
          v-for="item in outline"
          :key="item.id"
          class="outline-item"
          :style="{ paddingLeft: `${10 + (item.level - 1) * 12}px` }"
          type="button"
          @click="jumpToOutline(item.pos)"
        >
          {{ item.title }}
        </button>
      </aside>
    </section>

    <footer class="statusbar">
      <span>{{ documentStore.path ?? '未保存文档' }}</span>
      <span>{{ documentStore.dirty ? '未保存' : '已保存' }}</span>
      <span>{{ documentStore.wordCount }} 字</span>
      <span>{{ cursorLabel }}</span>
    </footer>

    <section v-if="showSettings" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="设置">
      <div class="settings-modal">
        <header>
          <h2>设置</h2>
          <button class="icon-button" type="button" title="关闭" @click="showSettings = false">
            <X :size="18" />
          </button>
        </header>
        <label>
          <span>布局模式</span>
          <select
            :value="documentStore.settings.layoutMode"
            @change="documentStore.updateSettings({ layoutMode: ($event.target as HTMLSelectElement).value as 'writing' | 'workspace' })"
          >
            <option value="writing">写作模式</option>
            <option value="workspace">工作区模式</option>
          </select>
        </label>
        <label>
          <span>显示工作区</span>
          <input
            type="checkbox"
            :checked="documentStore.settings.sidebarVisible"
            @change="documentStore.setSidebarVisible(($event.target as HTMLInputElement).checked)"
          />
        </label>
        <label>
          <span>显示大纲</span>
          <input
            type="checkbox"
            :checked="documentStore.settings.outlineVisible"
            @change="documentStore.setOutlineVisible(($event.target as HTMLInputElement).checked)"
          />
        </label>
        <label>
          <span>自动保存</span>
          <input
            type="checkbox"
            :checked="documentStore.settings.autoSave"
            @change="documentStore.updateSettings({ autoSave: ($event.target as HTMLInputElement).checked })"
          />
        </label>
        <label>
          <span>字体大小</span>
          <input
            type="range"
            min="14"
            max="24"
            step="1"
            :value="documentStore.settings.fontSize"
            @input="documentStore.updateSettings({ fontSize: Number(($event.target as HTMLInputElement).value) })"
          />
        </label>
        <label>
          <span>代码主题</span>
          <select
            :value="documentStore.settings.codeTheme"
            @change="documentStore.updateSettings({ codeTheme: ($event.target as HTMLSelectElement).value as 'github-dark' | 'github-light' })"
          >
            <option value="github-dark">GitHub Dark</option>
            <option value="github-light">GitHub Light</option>
          </select>
        </label>
      </div>
    </section>

    <div v-if="toastMessage" class="toast" role="status">
      {{ toastMessage }}
    </div>
  </main>
</template>
