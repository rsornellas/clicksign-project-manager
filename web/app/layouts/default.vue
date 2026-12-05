<template>
  <div class="flex min-h-screen flex-col bg-background">
    <Topbar />
    <main class="flex flex-1 flex-col">
      <slot />
    </main>
    <RemoveProjectModal />
  </div>
</template>
