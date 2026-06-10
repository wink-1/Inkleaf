import type { FileTreeNode, MarkdownDocument } from '@/stores/document'
import {
  pickMarkdownFile,
  pickMarkdownFolder,
  pickMarkdownSavePath,
  readDirectoryTree,
  readMarkdownFile,
  writeMarkdownFile,
} from '@/services/tauriFiles'

export async function openMarkdownDocument(path?: string | null): Promise<MarkdownDocument | null> {
  const selectedPath = path ?? (await pickMarkdownFile())
  if (!selectedPath) return null

  const markdown = await readMarkdownFile(selectedPath)
  return { path: selectedPath, markdown }
}

export async function openMarkdownFolder(): Promise<{ path: string; tree: FileTreeNode[] } | null> {
  const path = await pickMarkdownFolder()
  if (!path) return null

  const tree = await readDirectoryTree(path)
  return { path, tree }
}

export async function saveMarkdownDocument(document: MarkdownDocument): Promise<MarkdownDocument | null> {
  if (!document.path) {
    return saveMarkdownDocumentAs(document.markdown)
  }

  await writeMarkdownFile(document.path, document.markdown)
  return document
}

export async function saveMarkdownDocumentAs(markdown: string, currentPath?: string | null): Promise<MarkdownDocument | null> {
  const path = await pickMarkdownSavePath(currentPath)
  if (!path) return null

  await writeMarkdownFile(path, markdown)
  return { path, markdown }
}
