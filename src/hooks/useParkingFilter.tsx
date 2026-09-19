import { useEffect, useMemo, useState } from 'react'
import { Select } from '../components'
import { parkingsApi } from '../api/admin.parkings.api'

/**
 * "Todos mis parkings + filtro por uno". Loads the parkings the caller can see
 * (the backend already scopes `GET /admin/parkings` to an owner) and renders a
 * <Select>. Screens pass the returned `parkingId` to their list endpoint —
 * every scoped list accepts `?parkingId`.
 *
 * The picker hides itself when there is nothing to choose between (0-1 parking).
 */
export function useParkingFilter() {
  const [parkingId, setParkingId] = useState('')
  const [options, setOptions] = useState<{ value: string; label: string }[]>([])

  useEffect(() => {
    let cancelled = false
    parkingsApi
      .list()
      .then((rows) => {
        if (cancelled) return
        setOptions(
          [{ value: '', label: 'Todos los estacionamientos' }].concat(
            rows
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => ({ value: p.id, label: p.name })),
          ),
        )
      })
      .catch(() => setOptions([]))
    return () => {
      cancelled = true
    }
  }, [])

  const node = useMemo(() => {
    if (options.length <= 2) return null
    return <Select value={parkingId} onChange={setParkingId} options={options} />
  }, [options, parkingId])

  return { parkingId: parkingId || undefined, node }
}
