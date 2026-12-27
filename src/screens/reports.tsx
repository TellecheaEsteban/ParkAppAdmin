import { useState } from 'react'
import { View } from 'react-native'
import { Screen, SectionHeader, Tabs } from '../components'
import { useParkingFilter } from '../hooks/useParkingFilter'
import { IncomeReport } from './income'
import { MetricsReport } from './metrics'

/**
 * Reportes: Métricas (one month vs the previous: outcomes, occupancy, demand,
 * overstays) and Ingresos (income of the month, with the CSV export).
 */
export function ReportsScreen() {
  const [view, setView] = useState('Métricas')
  const { parkingId, node: parkingFilter } = useParkingFilter()
  // The filter only shows with 2+ parkings; then name the parking on each row.
  const multiParking = parkingFilter != null && !parkingId

  return (
    <Screen>
      <SectionHeader title="Reportes" subtitle={view === 'Métricas' ? 'Cómo viene tu cochera este mes' : 'Ingresos y reservas completadas del mes'} />
      <Tabs tabs={['Métricas', 'Ingresos']} active={view} onChange={setView} />
      {parkingFilter && <View style={{ marginBottom: 12 }}>{parkingFilter}</View>}
      {view === 'Métricas' ? <MetricsReport parkingId={parkingId} /> : <IncomeReport parkingId={parkingId} showParking={multiParking} />}
    </Screen>
  )
}
