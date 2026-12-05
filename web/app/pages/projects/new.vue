<script setup lang="ts">
import { isValidCover, projectSchema } from '~/schemas/project'

type Field = 'name' | 'client' | 'startDate' | 'endDate'

useHead({ title: 'Novo projeto' })
definePageMeta({ search: false })

const store = useProjectsStore()

const form = reactive({
  name: '',
  client: '',
  startDate: '',
  endDate: '',
  cover: undefined as File | undefined,
})

const touched = reactive(new Set<Field>())
const fileInput = ref<HTMLInputElement>()
const coverError = ref('')
const coverUrl = ref('')

const result = computed(() => projectSchema.safeParse(form))

const errors = computed(() => {
  const messages: Partial<Record<Field, string>> = {}
  for (const issue of result.value.error?.issues ?? []) {
    const field = issue.path[0] as Field
    messages[field] ??= issue.message
  }
  return messages
})

function errorOf(field: Field) {
  return touched.has(field) ? errors.value[field] : undefined
}

function textInputClass(invalid: boolean) {
  return invalid ? 'rounded-xs border-danger text-danger' : 'rounded-md border-muted text-ink focus:border-primary'
}

function dateInputClass(invalid: boolean, value: string) {
  return [invalid ? 'border-danger text-danger' : 'border-muted text-ink focus:border-primary', { 'has-value': value }]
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
  form.cover = undefined
}

watch(() => form.cover, (file) => {
  if (coverUrl.value) URL.revokeObjectURL(coverUrl.value)
  coverUrl.value = file ? URL.createObjectURL(file) : ''
})

onBeforeUnmount(() => {
  if (coverUrl.value) URL.revokeObjectURL(coverUrl.value)
})

async function submit() {
  if (!result.value.success) return
  store.create(result.value.data)
  await navigateTo('/')
}
</script>

<template>
  <div class="pb-[60px]">
    <nav class="mt-[67px] ml-[45px]">
      <NuxtLink to="/" class="flex w-fit items-center gap-2 text-body leading-none text-primary">
        <IconArrowLeft />
        Voltar
      </NuxtLink>
      <h1 class="mt-[19px] text-heading leading-8 text-title">Novo projeto</h1>
    </nav>

    <section class="mx-10 mt-[33px] rounded-md border border-border py-[52px]">
      <form class="mx-auto flex w-full max-w-[704px] flex-col gap-8" novalidate @submit.prevent="submit">
        <FormField id="name" v-slot="{ invalid, describedby }" label="Nome do projeto" required :error="errorOf('name')">
          <input
            id="name"
            v-model="form.name"
            type="text"
            required
            :aria-invalid="invalid"
            :aria-describedby="describedby"
            class="h-10 w-full border bg-white px-4 text-body outline-none"
            :class="textInputClass(invalid)"
            @blur="touched.add('name')"
          >
        </FormField>

        <FormField id="client" v-slot="{ invalid, describedby }" label="Cliente" required :error="errorOf('client')">
          <input
            id="client"
            v-model="form.client"
            type="text"
            required
            :aria-invalid="invalid"
            :aria-describedby="describedby"
            class="h-10 w-full border bg-white px-4 text-body outline-none"
            :class="textInputClass(invalid)"
            @blur="touched.add('client')"
          >
        </FormField>

        <div class="flex gap-10">
          <FormField id="start-date" v-slot="{ invalid, describedby }" class="flex-1" label="Data de Início" required :error="errorOf('startDate')">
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
              >
              <IconCalendar class="pointer-events-none absolute top-2 right-2 text-muted" />
            </div>
          </FormField>

          <FormField id="end-date" v-slot="{ invalid, describedby }" class="flex-1" label="Data Final" required :error="errorOf('endDate')">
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
              >
              <IconCalendarCheck class="pointer-events-none absolute top-2 right-2 text-muted" />
            </div>
          </FormField>
        </div>

        <div class="flex flex-col gap-1">
          <span class="text-label text-primary">Capa do projeto</span>

          <div v-if="coverUrl" class="relative">
            <img :src="coverUrl" alt="Capa do projeto" class="aspect-video w-full rounded-md object-cover">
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
              <p class="mt-4 text-body text-muted">Escolha uma imagem .jpg ou .png no seu dispositivo</p>
              <button
                type="button"
                class="mt-6 h-10 w-36 rounded-pill border border-primary bg-white text-body leading-6 text-primary"
                @click="fileInput?.click()"
              >
                Selecionar
              </button>
            </div>
            <p v-if="coverError" class="mt-1 text-caption text-danger">{{ coverError }}</p>
          </div>

          <input ref="fileInput" type="file" accept="image/jpeg,image/png" class="hidden" @change="onFileChange">
        </div>

        <button
          type="submit"
          :disabled="!result.success"
          class="h-[52px] w-full rounded-pill bg-primary text-button-lg text-white disabled:bg-primary-disabled"
        >
          Salvar projeto
        </button>
      </form>
    </section>
  </div>
</template>
