import { useCallback, useEffect, useState } from 'react'
import { EMPTY_FILTERS, hasActiveFilters, type DashboardFilters } from './overview'

type ChartKey = 'chartBucket' | 'chartLocation' | 'chartProduct' | 'chartType'

/** Slicer and chart-selection state for the executive dashboard. Escape clears everything. */
export function useDashboardFilters() {
  const [filters, setFilters] = useState<DashboardFilters>(EMPTY_FILTERS)

  const set = useCallback(<K extends keyof DashboardFilters>(key: K, value: DashboardFilters[K]) => {
    setFilters((current) => ({ ...current, [key]: value }))
  }, [])

  const toggle = useCallback(<K extends ChartKey>(key: K, value: NonNullable<DashboardFilters[K]>) => {
    setFilters((current) => ({ ...current, [key]: current[key] === value ? null : value }))
  }, [])

  const remove = useCallback((key: keyof DashboardFilters) => {
    setFilters((current) => ({ ...current, [key]: EMPTY_FILTERS[key] }))
  }, [])

  const clear = useCallback(() => setFilters(EMPTY_FILTERS), [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFilters(EMPTY_FILTERS)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return { filters, set, toggle, remove, clear, active: hasActiveFilters(filters) }
}
