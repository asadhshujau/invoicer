<script setup lang="ts" generic="T extends { id: string }">
import { Search, Trash2 } from '@lucide/vue'
import { computed, nextTick, reactive, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import Button from '@/components/ui/Button.vue'
import IconButton from '@/components/ui/IconButton.vue'
import { inputClass } from '@/components/ui/controlClasses'
import { useUiStore } from '@/stores/ui'

// The list behind Choose client and Add saved item (PLAN.md §4.12, §4.13): tap an entry
// to use it, or the bin to remove it. Toasts sit under an open sheet, so a removal's Undo
// is offered in the list itself, in the removed entry's place, until the list closes.
// A long list gets a search box. The rows are taken when the list opens, so a removed
// entry keeps its place.
const props = defineProps<{
  title: string
  intro: string
  /** Shown once every entry has been removed. */
  emptyText: string
  entries: readonly T[]
  name: (entry: T) => string
  hint: (entry: T) => string
  remove: (entry: T) => Promise<unknown>
  restore: (entry: T) => Promise<unknown>
  /** Given for a list that can be searched: the search box's label, and what matches. */
  search?: { label: string; matches: (entry: T, query: string) => boolean }
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ choose: [entry: T]; closeAutoFocus: [event: Event] }>()
defineSlots<{ aside?: (props: { entry: T }) => unknown }>()

/** Fewer than this fit on a phone screen without searching. */
const SEARCH_FROM = 7

const ui = useUiStore()
const rows = shallowRef<readonly T[]>([])
/** The ids removed since the list opened, each offering its Undo. */
const removed = reactive(new Set<string>())
const query = ref('')
const list = useTemplateRef<HTMLElement>('list')
const searchId = useId()

watch(open, (isOpen) => {
  if (!isOpen) return
  rows.value = [...props.entries]
  removed.clear()
  query.value = ''
})

const searchable = computed(() => props.search !== undefined && rows.value.length >= SEARCH_FROM)
const shown = computed(() => {
  const text = query.value.trim()
  const matches = props.search?.matches
  if (!searchable.value || text === '' || !matches) return rows.value
  return rows.value.filter((entry) => matches(entry, text))
})

async function focusRow(id: string, control: 'choose' | 'undo'): Promise<void> {
  await nextTick()
  list.value
    ?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"] [data-control="${control}"]`)
    ?.focus()
}

async function removeEntry(entry: T): Promise<void> {
  await props.remove(entry)
  removed.add(entry.id)
  ui.announce(`${props.name(entry)} removed`)
  await focusRow(entry.id, 'undo')
}

async function undoRemove(entry: T): Promise<void> {
  await props.restore(entry)
  removed.delete(entry.id)
  await focusRow(entry.id, 'choose')
}
</script>

<template>
  <BottomSheet
    v-model:open="open"
    :title="title"
    :description="intro"
    @close-auto-focus="emit('closeAutoFocus', $event)"
  >
    <p class="text-sm text-fg-muted">{{ intro }}</p>
    <div v-if="searchable && search" class="relative mt-3">
      <label :for="searchId" class="sr-only">{{ search.label }}</label>
      <Search
        class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
        aria-hidden="true"
      />
      <input
        :id="searchId"
        v-model="query"
        type="search"
        enterkeyhint="search"
        autocomplete="off"
        :placeholder="search.label"
        :class="[inputClass, 'w-full pl-9']"
      />
    </div>
    <ul ref="list" class="mt-3 divide-y divide-border" :aria-label="title">
      <li
        v-for="entry in shown"
        :key="entry.id"
        class="flex min-h-16 items-center gap-1 py-1"
        :data-row="entry.id"
      >
        <template v-if="!removed.has(entry.id)">
          <button
            type="button"
            class="flex min-h-touch min-w-0 flex-1 items-center gap-3 rounded-control px-2 py-1.5 text-left outline-none hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus"
            data-control="choose"
            @click="emit('choose', entry)"
          >
            <span class="flex min-w-0 flex-1 flex-col items-start">
              <span class="w-full truncate font-medium">{{ name(entry) }}</span>
              <span
                v-if="hint(entry)"
                class="w-full truncate text-sm text-fg-muted"
                v-text="hint(entry)"
              ></span>
            </span>
            <slot name="aside" :entry="entry" />
          </button>
          <IconButton :label="`Remove ${name(entry)}`" @click="removeEntry(entry)">
            <Trash2 />
          </IconButton>
        </template>
        <template v-else>
          <p class="min-w-0 flex-1 truncate px-2 text-sm text-fg-muted">
            {{ name(entry) }} removed
          </p>
          <Button variant="ghost" data-control="undo" @click="undoRemove(entry)">Undo</Button>
        </template>
      </li>
    </ul>
    <p v-if="rows.every((entry) => removed.has(entry.id))" class="mt-3 text-sm text-fg-muted">
      {{ emptyText }}
    </p>
    <p v-else-if="shown.length === 0" class="mt-3 text-sm text-fg-muted" role="status">
      Nothing matches “{{ query.trim() }}”.
    </p>
  </BottomSheet>
</template>
