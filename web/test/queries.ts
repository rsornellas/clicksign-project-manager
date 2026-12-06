import type { DOMWrapper, VueWrapper } from '@vue/test-utils'

type Role = 'button' | 'switch' | 'link'

const roleSelectors: Record<Role, string> = {
  button: 'button:not([role]), [role="button"]',
  switch: '[role="switch"]',
  link: 'a[href]',
}

function accessibleName(element: Element) {
  const label = element.getAttribute('aria-label')
  if (label) return label.trim()

  const labels = (element as HTMLButtonElement).labels
  if (labels?.length) return [...labels].map((item) => item.textContent?.trim()).join(' ')

  return element.textContent?.trim() ?? ''
}

export function queryByRole(
  app: VueWrapper,
  role: Role,
  name: string,
): DOMWrapper<Element> | undefined {
  return app.findAll(roleSelectors[role]).find((item) => accessibleName(item.element) === name)
}

export function getByRole(app: VueWrapper, role: Role, name: string) {
  const element = queryByRole(app, role, name)
  if (!element) throw new Error(`Nenhum ${role} com o nome "${name}"`)
  return element
}
