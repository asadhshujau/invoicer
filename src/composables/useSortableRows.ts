import Sortable from 'sortablejs'
import { onScopeDispose, watch, type Ref } from 'vue'
import { useIsDesktop, useMediaQuery } from './useMediaQuery'

export interface SortableRowsOptions {
  /** Selector for the rows that can be dragged; each has its id in `data-<idAttribute>`. */
  rows: string
  /** The dataset key holding a row's id, e.g. `lineId` for `data-line-id`. */
  idKey: string
  /** Selector for the grip inside a row: a drag starts only there. */
  handle: string
  /** Whether dragging is on. Off in the paged view, where nothing is editable. */
  enabled: Readonly<Ref<boolean>>
  /** A row was dropped at `toIndex` among the rows. Called only when it moved. */
  onMove: (id: string, toIndex: number) => void
}

function scrollSensitivity(desktop: boolean): number {
  return desktop ? 40 : 96
}

/** How long a finger rests on the grip before a drag starts, so scrolling still works. */
export const TOUCH_HOLD_MS = 200

/**
 * Drag-and-drop for a list of rows (PLAN.md D8), by mouse, pen and touch. The data
 * decides the order, not the DOM: SortableJS moves the row while it is dragged, and on
 * drop the row is put back where Vue left it before `onMove` changes the order, so Vue
 * stays the only thing that arranges the list.
 *
 * Every drag has a keyboard equivalent, which the caller provides (Alt+↑/↓ and the row
 * menu in the line items).
 */
export function useSortableRows(
  list: Readonly<Ref<HTMLElement | null>>,
  options: SortableRowsOptions,
) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const isDesktop = useIsDesktop()
  let sortable: Sortable | null = null
  // The node after the dragged row when the drag began, so the row can go back exactly
  // there, among Vue's own anchors, not just among the rows.
  let returnBefore: Node | null = null

  function destroy(): void {
    sortable?.destroy()
    sortable = null
  }

  watch(
    [list, options.enabled],
    ([element, enabled]) => {
      destroy()
      if (!element || !enabled) return
      sortable = Sortable.create(element, {
        draggable: options.rows,
        handle: options.handle,
        animation: reducedMotion.value ? 0 : 150,
        // The same pointer-driven drag in every browser, rather than each one's native
        // drag and drop: the dragged row looks the same everywhere, and Safari's and
        // Firefox's quirks with fields inside a draggable row never arise.
        forceFallback: true,
        // A press-and-hold on the grip starts a drag on touch; moving sooner scrolls.
        delay: TOUCH_HOLD_MS,
        delayOnTouchOnly: true,
        touchStartThreshold: 5,
        // How near the window's edge a drag scrolls it. The bottom bar on phones and
        // tablets covers the foot of the screen, so there it starts earlier.
        scrollSensitivity: scrollSensitivity(isDesktop.value),
        ghostClass: 'sortable-ghost',
        chosenClass: 'sortable-chosen',
        dragClass: 'sortable-drag',
        onStart(event) {
          returnBefore = event.item.nextSibling
        },
        onEnd(event) {
          const { item, from, oldDraggableIndex, newDraggableIndex } = event
          const before = returnBefore
          returnBefore = null
          if (oldDraggableIndex === newDraggableIndex || newDraggableIndex === undefined) return
          from.insertBefore(item, before)
          const id = item.dataset[options.idKey]
          if (id) options.onMove(id, newDraggableIndex)
        },
      })
    },
    { immediate: true, flush: 'post' },
  )

  watch(reducedMotion, (reduce) => sortable?.option('animation', reduce ? 0 : 150))
  watch(isDesktop, (desktop) => sortable?.option('scrollSensitivity', scrollSensitivity(desktop)))

  onScopeDispose(destroy)
}
