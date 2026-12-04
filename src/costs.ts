export function costPerBag(freight: number, bags: number) {
  if (!Number.isFinite(freight) || !Number.isFinite(bags) || freight < 0 || bags <= 0) return null
  return freight / bags
}

const brlFormat = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatBRL(value: number | null) {
  return value === null || !Number.isFinite(value) ? 'n/a' : brlFormat.format(value)
}