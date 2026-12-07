<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { enter, hidden, leave, shown } from '~/utils/motion'

const removal = useProjectRemoval()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const cancelButton = useTemplateRef<HTMLButtonElement>('cancelButton')
const titleId = useId()
const descriptionId = useId()

watch(removal.pending, async (project) => {
  if (!project || dialog.value?.open) return
  await nextTick()
  dialog.value?.showModal()
  cancelButton.value?.focus()
})

function onExitComplete() {
  if (removal.pending.value) return
  dialog.value?.close()
  removal.restoreFocus()
}
</script>

<template>
  <dialog
    ref="dialog"
    role="alertdialog"
    :aria-labelledby="titleId"
    :aria-describedby="descriptionId"
    class="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-visible bg-transparent p-0 backdrop:bg-transparent"
    @cancel.prevent="removal.cancel()"
  >
    <AnimatePresence @exit-complete="onExitComplete">
      <motion.div
        v-if="removal.pending.value"
        key="backdrop"
        aria-hidden="true"
        class="fixed inset-0 bg-overlay backdrop-blur-[10px]"
        :initial="{ opacity: 0 }"
        :animate="{ opacity: 1, transition: enter }"
        :exit="{ opacity: 0, transition: leave }"
        @click="removal.cancel()"
      />

      <motion.div
        v-if="removal.pending.value"
        key="box"
        class="fixed inset-0 m-auto h-fit w-[582px] max-w-[calc(100vw-32px)] rounded-md bg-surface px-8 pt-12 pb-8 text-center shadow-default"
        :initial="hidden"
        :animate="{ ...shown, transition: enter }"
        :exit="{ ...hidden, transition: leave }"
      >
        <span
          class="absolute -top-8 left-1/2 flex size-16 -translate-x-1/2 items-center justify-center rounded-full bg-primary text-white shadow-default"
        >
          <IconTrash />
        </span>

        <h2 :id="titleId" class="text-modal-title text-title">Remover projeto</h2>

        <hr class="mt-6 border-placeholder" />

        <div :id="descriptionId" class="mx-auto mt-[34px] max-w-[366px]">
          <p class="text-body text-muted">Essa ação removerá definitivamente o projeto:</p>
          <p class="mt-[13px] text-modal-name break-words text-ink">
            {{ removal.pending.value.name }}
          </p>
        </div>

        <div class="mt-8 flex gap-8">
          <button
            ref="cancelButton"
            type="button"
            class="h-[52px] w-[226px] shrink-0 rounded-pill border border-primary text-button-lg text-primary"
            @click="removal.cancel()"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="h-[52px] flex-1 rounded-pill bg-primary text-button-lg text-white"
            :aria-disabled="removal.removing.value"
            @click="removal.confirm()"
          >
            Confirmar
          </button>
        </div>

        <p v-if="removal.failed.value" role="alert" class="mt-4 text-caption text-danger">
          Não foi possível remover o projeto. Tente novamente.
        </p>
      </motion.div>
    </AnimatePresence>
  </dialog>
</template>
