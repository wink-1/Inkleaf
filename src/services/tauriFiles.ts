import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'

import type { FileTreeNode, RecentState } from '@/stores/document'

const markdownFilters = [
  {
    name: 'Markdown',
    extensions: ['md', 'markdown', 'txt'],
  },
]

export function isTauriRuntime() {
  return Boolean('__TAURI_INTERNALS__' in window)
}

export async function pickMarkdownFile() {
  ensureTauriRuntime()

  const selected = await open({
    multiple: false,
    filters: markdownFilters,
  })

  return typeof selected === 'string' ? selected : null
}

export async function pickMarkdownFolder() {
  ensureTauriRuntime()

  const selected = await open({
    directory: true,
    multiple: false,
  })

  return typeof selected === 'string' ? selected : null
}

export async function pickMarkdownSavePath(defaultPath?: string | null) {
  ensureTauriRuntime()

  const selected = await save({
    defaultPath: defaultPath ?? '未命名.md',
    filters: markdownFilters,
  })

  return selected ? ensureMarkdownExtension(selected) : null
}

export async function readMarkdownFile(path: string) {
  ensureTauriRuntime()
  return invoke<string>('read_markdown_file', { path })
}

export async function writeMarkdownFile(path: string, content: string) {
  ensureTauriRuntime()
  await invoke<void>('write_markdown_file', { path, content })
}

export async function readDirectoryTree(path: string) {
  ensureTauriRuntime()
  return invoke<FileTreeNode[]>('read_directory_tree', { path })
}

export async function getRecentState() {
  ensureTauriRuntime()
  return invoke<RecentState>('get_recent_state')
}

export async function saveRecentState(state: RecentState) {
  ensureTauriRuntime()
  await invoke<void>('save_recent_state', { state })
}

export async function takePendingOpenFiles() {
  ensureTauriRuntime()
  return invoke<string[]>('take_pending_open_files')
}

function ensureTauriRuntime() {
  if (!isTauriRuntime()) {
    throw new Error('文件和工作区操作需要在 Tauri 桌面应用中运行。')
  }
}

function ensureMarkdownExtension(path: string) {
  return /\.(md|markdown|txt)$/i.test(path) ? path : `${path}.md`
}
