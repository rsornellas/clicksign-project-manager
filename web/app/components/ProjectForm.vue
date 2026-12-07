<script setup lang="ts">
import { isValidCover, projectSchema, type ProjectChanges } from '~/schemas/project'
import { ProjectSaveError, type Project, type ProjectField as Field } from '~/stores/projects'

const props = defineProps<{
  project?: Project
  save: (changes: ProjectChanges) => Promise<void> | void
}>()

const form = reactive({
  name: props.project?.name ?? '',
  client: props.project?.client ?? '',
  startDate: props.project?.startDate ?? '',
  endDate: props.project?.endDate ?? '',
  cover: undefined as File | null | undefined,
})

const touched = reactive(new Set<Field>())
const serverErrors = ref<Partial<Record<Field, string>>>({})
const saveFailed = ref(false)
const saving = ref(false)

const linkedFields: Field[][] = [['name'], ['client'], ['startDate', 'endDate'], ['cover']]

for (const fields of linkedFields) {
  watch(
    () => fields.map((field) => form[field]),
    () => {
      const cleared = Object.fromEntries(fields.map((field) => [field, undefined]))
      serverErrors.value = { ...serverErrors.value, ...cleared }
    },
  )
}
const fileInput = ref<HTMLInputElement>()
const coverError = ref('')
const fileUrl = ref('')
const coverUrl = computed(
  () => fileUrl.value || (form.cover === undefined && props.project?.coverUrl) || '',
)

const result = computed(() => projectSchema.safeParse({ ...form, cover: form.cover ?? undefined }))

const errors = computed(() => {
  const messages: Partial<Record<Field, string>> = {}
  for (const issue of result.value.error?.issues ?? []) {
    const field = issue.path[0] as Field
    messages[field] ??= issue.message
  }
  return messages
})

function errorOf(field: Field) {
  return (touched.has(field) ? errors.value[field] : undefined) ?? serverErrors.value[field]
}

function textInputClass(invalid: boolean) {
  return invalid ? 'border-danger text-danger' : 'border-muted text-ink focus:border-primary'
}

function dateInputClass(invalid: boolean, value: string) {
  return [
    invalid ? 'border-danger text-danger' : 'border-muted text-ink focus:border-primary',
    { 'has-value': value },
  ]
}

function setCover(file?: File) {
  if (!file) return

  if (!isValidCover(file)) {
    coverError.value = 'Escolha uma imagem .jpg ou .png de até 5 MB'
    return
  }

  coverError.value = ''
  form.cover = file
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  setCover(input.files?.[0])
  input.value = ''
}

function onDrop(event: DragEvent) {
  setCover(event.dataTransfer?.files[0])
}

function removeCover() {
  form.cover = null
}

watch(
  () => form.cover,
  (file) => {
    if (fileUrl.value) URL.revokeObjectURL(fileUrl.value)
    fileUrl.value = file ? URL.createObjectURL(file) : ''
  },
)

onBeforeUnmount(() => {
  if (fileUrl.value) URL.revokeObjectURL(fileUrl.value)
})

async function submit() {
  if (!result.value.success || saving.value) return

  saving.value = true
  saveFailed.value = false
  try {
    await props.save({ ...result.value.data, cover: form.cover })
  } catch (error) {
    if (!(error instanceof ProjectSaveError)) throw error
    serverErrors.value = error.fields
    saveFailed.value = error.general
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form
    class="mx-auto flex w-full max-w-[704px] flex-col gap-8"
    novalidate
    @submit.prevent="submit"
  >
    <FormField
      id="name"
      v-slot="{ invalid, describedby }"
      label="Nome do projeto"
      required
      :error="errorOf('name')"
    >
      <input
        id="name"
        v-model="form.name"
        type="text"
        required
        :aria-invalid="invalid"
        :aria-describedby="describedby"
        class="h-10 w-full rounded-xs border bg-white px-4 text-body outline-none"
        :class="textInputClass(invalid)"
        @blur="touched.add('name')"
      />
    </FormField>

    <FormField
      id="client"
      v-slot="{ invalid, describedby }"
      label="Cliente"
      required
      :error="errorOf('client')"
    >
      <input
        id="client"
        v-model="form.client"
        type="text"
        required
        :aria-invalid="invalid"
        :aria-describedby="describedby"
        class="h-10 w-full rounded-xs border bg-white px-4 text-body outline-none"
        :class="textInputClass(invalid)"
        @blur="touched.add('client')"
      />
    </FormField>

    <div class="flex gap-10">
      <FormField
        id="start-date"
        v-slot="{ invalid, describedby }"
        class="flex-1"
        label="Data de Início"
        required
        :error="errorOf('startDate')"
      >
        <div class="relative">
          <input
            id="start-date"
            v-model="form.startDate"
            type="date"
            required
            :aria-invalid="invalid"
            :aria-describedby="describedby"
            class="relative h-10 w-full rounded-xs border bg-white px-4 pr-10 text-body outline-none"
            :class="dateInputClass(invalid, form.startDate)"
            @blur="touched.add('startDate')"
          />
          <IconCalendar class="pointer-events-none absolute top-2 right-2 text-muted" />
        </div>
      </FormField>

      <FormField
        id="end-date"
        v-slot="{ invalid, describedby }"
        class="flex-1"
        label="Data Final"
        required
        :error="errorOf('endDate')"
      >
        <div class="relative">
          <input
            id="end-date"
            v-model="form.endDate"
            type="date"
            required
            :aria-invalid="invalid"
            :aria-describedby="describedby"
            class="relative h-10 w-full rounded-xs border bg-white px-4 pr-10 text-body outline-none"
            :class="dateInputClass(invalid, form.endDate)"
            @blur="touched.add('endDate')"
          />
          <IconCalendarCheck class="pointer-events-none absolute top-2 right-2 text-muted" />
        </div>
      </FormField>
    </div>

    <div class="flex flex-col gap-1">
      <span class="text-label text-primary">Capa do projeto</span>

      <div v-if="coverUrl" class="relative">
        <img
          :src="coverUrl"
          alt="Capa do projeto"
          class="aspect-video w-full rounded-md object-cover"
        />
        <button
          type="button"
          aria-label="Remover capa"
          class="absolute top-6 right-6 flex size-8 items-center justify-center rounded-full bg-white text-primary shadow-default"
          @click="removeCover"
        >
          <IconTrash />
        </button>
      </div>

      <div v-else>
        <div
          class="flex h-[174px] flex-col items-center justify-center rounded-xs border border-dashed border-muted"
          @dragover.prevent
          @drop.prevent="onDrop"
        >
          <IconUpload class="text-muted" />
          <p class="mt-4 text-body text-muted">
            Escolha uma imagem .jpg ou .png no seu dispositivo
          </p>
          <button
            type="button"
            class="mt-6 h-10 w-36 rounded-pill border border-primary bg-white text-body leading-6 text-primary"
            @click="fileInput?.click()"
          >
            Selecionar
          </button>
        </div>
      </div>
      <p
        v-if="coverError || serverErrors.cover"
        id="cover-error"
        class="mt-1 text-caption text-danger"
      >
        {{ coverError || serverErrors.cover }}
      </p>

      <input
        ref="fileInput"
        type="file"
        accept="image/jpeg,image/png"
        class="hidden"
        @change="onFileChange"
      />
    </div>

    <button
      type="submit"
      :disabled="!result.success || saving"
      class="h-[52px] w-full rounded-pill bg-primary text-button-lg text-white disabled:bg-primary-disabled"
    >
      Salvar projeto
    </button>
    <p v-if="saveFailed" role="alert" class="-mt-7 text-caption text-danger">
      Não foi possível salvar o projeto. Tente novamente.
    </p>
  </form>
</template>
