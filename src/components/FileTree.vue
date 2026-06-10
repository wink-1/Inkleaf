<script setup lang="ts">
import { ChevronDown, ChevronRight, FileText, Folder } from 'lucide-vue-next'
import { ref } from 'vue'

import type { FileTreeNode } from '@/stores/document'

defineProps<{
  nodes: FileTreeNode[]
  activePath: string | null
}>()

const emit = defineEmits<{
  openFile: [path: string]
}>()

const collapsed = ref(new Set<string>())

function toggle(path: string) {
  const next = new Set(collapsed.value)
  if (next.has(path)) {
    next.delete(path)
  } else {
    next.add(path)
  }
  collapsed.value = next
}
</script>

<template>
  <ul class="file-tree-list">
    <li v-for="node in nodes" :key="node.path">
      <button
        class="file-tree-item"
        :class="{ active: node.path === activePath }"
        type="button"
        :title="node.path"
        @click="node.kind === 'directory' ? toggle(node.path) : emit('openFile', node.path)"
      >
        <ChevronRight v-if="node.kind === 'directory' && collapsed.has(node.path)" :size="14" />
        <ChevronDown v-else-if="node.kind === 'directory'" :size="14" />
        <FileText v-if="node.kind === 'file'" :size="14" />
        <Folder v-else :size="14" />
        <span>{{ node.name }}</span>
      </button>

      <FileTree
        v-if="node.kind === 'directory' && !collapsed.has(node.path)"
        :nodes="node.children ?? []"
        :active-path="activePath"
        @open-file="emit('openFile', $event)"
      />
    </li>
  </ul>
</template>
