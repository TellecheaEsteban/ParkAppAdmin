import { useEffect, useState } from 'react'
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native'
import { Feather } from '@expo/vector-icons'
import {
  Screen, SectionHeader, Card, Badge, Btn, Input, Select, MonoId, ListRow,
  DetailField, ActionModal, EmptyState, LoadingBlock, ErrorBlock,
} from '../components'
import { usersApi, AdminEmployee, EmployeePayload } from '../api/admin.users.api'
import { parkingsApi } from '../api/admin.parkings.api'
import { useAsync, describeError } from '../hooks/useAsync'
import { useParkingFilter } from '../hooks/useParkingFilter'
import { useAuth } from '../auth/context'
import { useNav } from '../nav'
import { ENV } from '../config/env'
import { colors, alpha, themedStyles } from '../theme'

const roleLabel: Record<string, string> = { MANAGER: 'Encargado', ATTENDANT: 'Operario' }
const roleOptions = [
  { value: 'ATTENDANT', label: 'Operario' },
  { value: 'MANAGER', label: 'Encargado' },
]

const parkingsLabel = (e: AdminEmployee) => (e.parkings.length ? e.parkings.join(', ') : '—')

const blockReasons = [
  { value: '', label: 'Seleccionar motivo' },
  { value: 'Baja del parking', label: 'Baja del parking' },
  { value: 'Incumplimiento', label: 'Incumplimiento' },
  { value: 'Licencia', label: 'Licencia' },
  { value: 'Otro', label: 'Otro' },
]

export function UsersScreen() {
  const { navigate } = useNav()
  const { principal } = useAuth()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [showNew, setShowNew] = useState(false)

  const { parkingId, node: parkingFilter } = useParkingFilter()
  const state = useAsync(() => usersApi.list({ parkingId }), [principal.id, parkingId])

  if (state.status === 'loading') return <Screen><SectionHeader title="Empleados" /><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><SectionHeader title="Empleados" /><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const employees = state.data
  const filtered = employees.filter(e =>
    (e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.email.toLowerCase().includes(search.toLowerCase()) ||
      e.parkings.join(' ').toLowerCase().includes(search.toLowerCase())) &&
    (!statusFilter || e.status === statusFilter),
  )

  return (
    <Screen>
      <SectionHeader
        title="Empleados"
        subtitle={`${employees.length} en tus estacionamientos`}
        actions={<Btn variant="primary" size="sm" onPress={() => setShowNew(true)}>+ Nuevo</Btn>}
      />
      <Card>
        <View style={u_.filters}>
          <Input placeholder="Buscar por nombre, email o parking..." value={search} onChangeText={setSearch} style={{ flex: 1 }} />
          <Select value={statusFilter} onChange={setStatusFilter} options={[
            { value: '', label: 'Todos' }, { value: 'ACTIVE', label: 'Activos' },
            { value: 'SUSPENDED', label: 'Suspendidos' },
          ]} />
        </View>
        {parkingFilter && <View style={u_.parkingFilterRow}>{parkingFilter}</View>}
        {filtered.length === 0 ? (
          <EmptyState
            icon="users"
            title="Sin empleados"
            message={employees.length === 0 ? 'No hay empleados en tus estacionamientos.' : 'No hay empleados para estos filtros.'}
          />
        ) : filtered.map(emp => (
          <ListRow
            key={emp.id}
            onPress={() => navigate('user-detail', { id: emp.id })}
            title={
              <View style={u_.rowTitleWrap}>
                <Text style={u_.rowTitle}>{emp.name}</Text>
                <Badge status={emp.status} />
              </View>
            }
            subtitle={`${roleLabel[emp.role] ?? emp.role} · ${parkingsLabel(emp)}`}
          />
        ))}
      </Card>

      <EmployeeFormModal
        visible={showNew}
        onClose={() => setShowNew(false)}
        onSaved={() => { setShowNew(false); state.reload() }}
      />
    </Screen>
  )
}

export function UserDetailScreen() {
  const { params } = useNav()
  const [showBlock, setShowBlock] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [blockReason, setBlockReason] = useState('')

  const state = useAsync(() => usersApi.getById(params.id as string), [params.id])

  if (state.status === 'loading') return <Screen><LoadingBlock /></Screen>
  if (state.status === 'error') return <Screen><ErrorBlock message={state.error} onRetry={state.reload} /></Screen>

  const emp = state.data

  const doStatus = async (status: string) => {
    await usersApi.updateStatus(emp.id, status, blockReason || undefined)
    setShowBlock(false)
    setBlockReason('')
    state.reload()
  }

  return (
    <Screen>
      <View style={u_.headerRow}>
        <View style={u_.avatar}><Text style={u_.avatarText}>{emp.name.charAt(0)}</Text></View>
        <View style={{ flex: 1 }}>
          <View style={u_.rowTitleWrap}><Text style={u_.detailTitle}>{emp.name}</Text><Badge status={emp.status} /></View>
          <Text style={u_.metaText}>{roleLabel[emp.role] ?? emp.role} · {parkingsLabel(emp)}</Text>
          <Text style={u_.metaText}>{emp.email}</Text>
          <MonoId value={emp.id} />
        </View>
      </View>

      <View style={u_.actionsRow}>
        <Btn variant="secondary" size="sm" onPress={() => setShowEdit(true)}>Editar</Btn>
        {ENV.authMode !== 'auth0' && <Btn variant="secondary" size="sm" onPress={() => {}}>Reiniciar contraseña</Btn>}
        {emp.status === 'ACTIVE' && <Btn variant="danger" size="sm" onPress={() => setShowBlock(true)}>Suspender</Btn>}
        {emp.status !== 'ACTIVE' && <Btn variant="primary" size="sm" onPress={() => doStatus('ACTIVE')}>Reactivar</Btn>}
      </View>

      <Card style={{ padding: 16 }}>
        <Text style={u_.sectionLabel}>Datos del empleado</Text>
        <View style={u_.fieldsWrap}>
          <DetailField label="Nombre" value={emp.firstName} />
          <DetailField label="Apellido" value={emp.lastName} />
          <DetailField label="Rol" value={roleLabel[emp.role] ?? emp.role} />
          <DetailField label="Estacionamientos" value={parkingsLabel(emp)} />
          <DetailField label="Email" value={emp.email} />
          <DetailField label="Teléfono" value={emp.phone ?? '—'} />
          <DetailField label="Alta" value={emp.createdAt} />
        </View>
      </Card>

      <EmployeeFormModal
        visible={showEdit}
        employee={emp}
        onClose={() => setShowEdit(false)}
        onSaved={() => { setShowEdit(false); state.reload() }}
      />

      <ActionModal visible={showBlock} onClose={() => setShowBlock(false)}>
        <Text style={u_.modalTitle}>Suspender empleado</Text>
        <Text style={u_.metaText}>{emp.name} · {parkingsLabel(emp)}</Text>
        <Text style={[u_.fieldLabelBlock, { marginTop: 12 }]}>Motivo *</Text>
        <Select value={blockReason} onChange={setBlockReason} options={blockReasons} />
        <View style={u_.modalActions}>
          <Btn variant="secondary" onPress={() => setShowBlock(false)}>Cancelar</Btn>
          <Btn variant="danger" disabled={!blockReason} onPress={() => doStatus('SUSPENDED')}>Confirmar</Btn>
        </View>
      </ActionModal>
    </Screen>
  )
}

// ── Create / edit employee ─────────────────────────────────────────────────────

// Under Auth0 employees have no password here — they sign up with their email.
const usesAuth0 = ENV.authMode === 'auth0'

const emptyForm = { firstName: '', lastName: '', email: '', password: '', role: 'ATTENDANT' }

function EmployeeFormModal({ visible, employee, onClose, onSaved }: {
  visible: boolean
  employee?: AdminEmployee
  onClose: () => void
  onSaved: () => void
}) {
  const { principal } = useAuth()
  const editing = !!employee
  const [form, setForm] = useState(emptyForm)
  const [parkingIds, setParkingIds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Only parkings the caller personally owns can be assigned (the backend
  // enforces the same intersection).
  const parkingsQ = useAsync(() => parkingsApi.list(), [])
  const myParkings =
    parkingsQ.status === 'success' ? parkingsQ.data.filter(p => p.ownerId === principal.id) : []

  useEffect(() => {
    if (!visible) return
    setError(null)
    if (employee) {
      setForm({ firstName: employee.firstName, lastName: employee.lastName, email: employee.email, password: '', role: employee.role })
      setParkingIds(employee.parkingIds)
    } else {
      setForm(emptyForm)
      setParkingIds([])
    }
  }, [visible, employee])

  const set = (k: keyof typeof emptyForm) => (v: string) => setForm(p => ({ ...p, [k]: v }))
  const toggleParking = (id: string) =>
    setParkingIds(ids => (ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]))

  const valid =
    form.firstName.trim().length >= 2 &&
    form.lastName.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) &&
    (form.password === '' ? editing || usesAuth0 : form.password.length >= 6) &&
    parkingIds.length > 0

  const submit = async () => {
    if (!valid) return
    setBusy(true)
    setError(null)
    try {
      const base = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        role: form.role as EmployeePayload['role'],
        parkingIds,
      }
      if (editing) {
        await usersApi.update(employee!.id, form.password ? { ...base, password: form.password } : base)
      } else {
        await usersApi.create({ ...base, password: form.password })
      }
      onSaved()
    } catch (e) {
      setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ActionModal visible={visible} onClose={onClose}>
      <Text style={u_.modalTitle}>{editing ? 'Editar empleado' : 'Nuevo empleado'}</Text>
      {editing && <Text style={u_.metaText}>{employee!.email}</Text>}

      <ScrollView style={{ maxHeight: 400, marginTop: 8 }} keyboardShouldPersistTaps="handled">
        <Text style={u_.fieldLabelBlock}>Nombre *</Text>
        <Input placeholder="Juan" value={form.firstName} onChangeText={set('firstName')} maxLength={60} />
        <Text style={[u_.fieldLabelBlock, { marginTop: 12 }]}>Apellido *</Text>
        <Input placeholder="Pérez" value={form.lastName} onChangeText={set('lastName')} maxLength={60} />
        <Text style={[u_.fieldLabelBlock, { marginTop: 12 }]}>Email *</Text>
        <Input placeholder="juan.perez@parkapp.com" value={form.email} onChangeText={set('email')} autoCapitalize="none" maxLength={120} />
        {usesAuth0 ? (
          <Text style={[u_.metaText, { marginTop: 6 }]}>
            El empleado entra creando su cuenta en la app con este email.
          </Text>
        ) : (
          <>
            <Text style={[u_.fieldLabelBlock, { marginTop: 12 }]}>
              Contraseña {editing ? '(dejar vacío para no cambiar)' : '*'}
            </Text>
            <Input placeholder="Mínimo 6 caracteres" value={form.password} onChangeText={set('password')} autoCapitalize="none" secureTextEntry maxLength={64} />
          </>
        )}
        <Text style={[u_.fieldLabelBlock, { marginTop: 12 }]}>Rol</Text>
        <Select value={form.role} onChange={set('role')} options={roleOptions} />

        <Text style={[u_.fieldLabelBlock, { marginTop: 12 }]}>Estacionamientos autorizados *</Text>
        {parkingsQ.status === 'loading' && <Text style={u_.metaText}>Cargando…</Text>}
        {myParkings.length === 0 && parkingsQ.status === 'success' && (
          <Text style={u_.metaText}>No tenés estacionamientos para asignar.</Text>
        )}
        {myParkings.map(pk => {
          const on = parkingIds.includes(pk.id)
          return (
            <Pressable key={pk.id} onPress={() => toggleParking(pk.id)} style={u_.checkRow}>
              <Feather name={on ? 'check-square' : 'square'} size={18} color={on ? colors.primary : colors.mutedForeground} />
              <Text style={u_.checkLabel}>{pk.name}</Text>
            </Pressable>
          )
        })}
      </ScrollView>

      {error && <Text style={[u_.fieldLabelBlock, { color: colors.red, marginTop: 8 }]}>{error}</Text>}

      <View style={u_.modalActions}>
        <Btn variant="secondary" onPress={onClose}>Cancelar</Btn>
        <Btn variant="primary" disabled={!valid || busy} onPress={submit}>
          {busy ? 'Guardando…' : editing ? 'Guardar' : 'Crear empleado'}
        </Btn>
      </View>
    </ActionModal>
  )
}

const u_ = themedStyles(() => StyleSheet.create({
  filters: { flexDirection: 'row', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  parkingFilterRow: { paddingHorizontal: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  rowTitle: { fontSize: 14, fontWeight: '600', color: colors.foreground },

  headerRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: alpha(colors.primary, 20), alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontWeight: '700', color: colors.primary },
  detailTitle: { fontSize: 17, fontWeight: '700', color: colors.foreground },
  metaText: { fontSize: 12, color: colors.mutedForeground },
  actionsRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' },

  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  fieldsWrap: { flexDirection: 'row', flexWrap: 'wrap' },

  modalTitle: { fontSize: 14, fontWeight: '700', color: colors.foreground },
  fieldLabelBlock: { fontSize: 11, color: colors.mutedForeground, marginBottom: 6 },
  modalActions: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end', marginTop: 16 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  checkLabel: { fontSize: 13, color: colors.foreground },
}))
