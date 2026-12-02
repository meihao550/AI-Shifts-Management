// デモモード用のモック API。VITE_DEMO=true のビルドでのみ使われ、
// backend なしで全画面に代表データを流し込むための単一差し込み点。
// client.ts が api(axios) の adapter をこれに差し替える。本番ビルドでは一切読まれない。
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import type {
  AllowedLogin,
  AppNotification,
  Availability,
  Employee,
  GenerateShiftResult,
  HourlyStaffingRule,
  Me,
  PairConstraint,
  PayrollReport,
  Shift,
  ShiftAssignment,
  ShiftPattern,
} from '@/types'
import type {
  ShortageAnalytics,
  ShortageForecast,
} from '@/composables/useShortageAnalytics'

// ───────────────────────── 日付ヘルパ ─────────────────────────
// デモは「今月」を対象にする。常設URLでもその時の最新月が開くようにするため。
const now = new Date()
const YEAR = now.getFullYear()
const MONTH = now.getMonth() + 1 // 1-12
const DAYS_IN_MONTH = new Date(YEAR, MONTH, 0).getDate()

function iso(day: number): string {
  return `${YEAR}-${String(MONTH).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

// ───────────────────────── マスタデータ ─────────────────────────
const me: Me = {
  id: 1,
  email: 'demo-admin@example.com',
  name: 'デモ管理者',
  picture_url: null,
  role: 'admin',
  employee_id: 1,
}

const employees: Employee[] = [
  { id: 1, name: '佐藤 花子', email: 'hanako@example.com', age: 38, paid_leave_amount: 12, transport_cost: 500, hourly_wage: 1500, is_dual_worker: false, weekly_shifts: 5, weekly_shifts_pinned: true, insurance_type: 'social', role: 'admin', active: true, available_start_hour: 9, available_end_hour: 18 },
  { id: 2, name: '鈴木 一郎', email: 'ichiro@example.com', age: 27, paid_leave_amount: 8, transport_cost: 400, hourly_wage: 1300, is_dual_worker: false, weekly_shifts: 4, weekly_shifts_pinned: false, insurance_type: 'employment', role: 'employee', active: true, available_start_hour: 13, available_end_hour: 22 },
  { id: 3, name: '高橋 美咲', email: 'misaki@example.com', age: 21, paid_leave_amount: 3, transport_cost: 300, hourly_wage: 1200, is_dual_worker: true, weekly_shifts: 3, weekly_shifts_pinned: false, insurance_type: 'none', role: 'employee', active: true, available_start_hour: null, available_end_hour: null },
  { id: 4, name: '田中 健太', email: 'kenta@example.com', age: 45, paid_leave_amount: 15, transport_cost: 620, hourly_wage: 1400, is_dual_worker: false, weekly_shifts: 5, weekly_shifts_pinned: true, insurance_type: 'social', role: 'employee', active: true, available_start_hour: 9, available_end_hour: 21 },
  { id: 5, name: '伊藤 さやか', email: 'sayaka@example.com', age: 32, paid_leave_amount: 10, transport_cost: 450, hourly_wage: 1350, is_dual_worker: false, weekly_shifts: 4, weekly_shifts_pinned: false, insurance_type: 'employment', role: 'employee', active: true, available_start_hour: 9, available_end_hour: 17 },
  { id: 6, name: '渡辺 大輔', email: 'daisuke@example.com', age: 24, paid_leave_amount: 5, transport_cost: 380, hourly_wage: 1250, is_dual_worker: true, weekly_shifts: 3, weekly_shifts_pinned: false, insurance_type: 'none', role: 'employee', active: true, available_start_hour: 18, available_end_hour: 24 },
  { id: 7, name: '山本 由美', email: 'yumi@example.com', age: 29, paid_leave_amount: 9, transport_cost: 500, hourly_wage: 1320, is_dual_worker: false, weekly_shifts: 4, weekly_shifts_pinned: false, insurance_type: 'employment', role: 'employee', active: true, available_start_hour: 9, available_end_hour: 18 },
  { id: 8, name: '中村 翔', email: 'sho@example.com', age: 36, paid_leave_amount: 11, transport_cost: 540, hourly_wage: 1450, is_dual_worker: false, weekly_shifts: 5, weekly_shifts_pinned: true, insurance_type: 'social', role: 'employee', active: false, available_start_hour: 21, available_end_hour: 24 },
]

// shift_type は code と一致させる。band 色は category(morning/evening/night)で決まる。
const patterns: ShiftPattern[] = [
  { id: 1, code: 'A', label: '早番', start_time: '09:00', end_time: '17:00', category: 'morning', rest_minutes: 60 },
  { id: 2, code: 'B', label: '遅番', start_time: '13:00', end_time: '21:00', category: 'evening', rest_minutes: 60 },
  { id: 3, code: 'N', label: '夜勤', start_time: '21:00', end_time: '09:00', category: 'night', rest_minutes: 120 },
]

// 時間別必要人数(平日/休日)。9〜22時に1〜3名。
const hourlyStaffing: HourlyStaffingRule[] = (() => {
  const rows: HourlyStaffingRule[] = []
  let id = 1
  for (const day of ['weekday', 'weekend_or_holiday'] as const) {
    for (let hour = 9; hour <= 22; hour++) {
      const required = hour >= 12 && hour <= 20 ? (day === 'weekday' ? 2 : 3) : 1
      rows.push({ id: id++, day_category: day, hour, required })
    }
  }
  return rows
})()

const allowedLogins: AllowedLogin[] = employees
  .filter((e) => e.email)
  .map((e) => ({ id: e.id, name: e.name, email: e.email as string, role: e.role, employee_id: e.id }))

const pairConstraints: PairConstraint[] = [{ id: 1, employee_a_id: 3, employee_b_id: 6 }]

const notifications: AppNotification[] = [
  { kind: 'shortage', level: 'warning', message: `${MONTH}月は週末夜間の人手が不足気味です。`, target_year: YEAR, target_month: MONTH },
  { kind: 'paid_leave', level: 'info', message: '田中 健太さんの有給残が残りわずかです。', target_year: YEAR, target_month: MONTH },
  { kind: 'generated', level: 'success', message: `${MONTH}月のシフトを自動生成しました。`, target_year: YEAR, target_month: MONTH },
]

// ───────────────────────── シフト割当生成 ─────────────────────────
// 今月の各日に、ローテーションで早番/遅番/夜勤を割り当てる。見栄え重視の決め打ち。
function buildAssignments(shiftId: number): ShiftAssignment[] {
  const active = employees.filter((e) => e.active)
  const out: ShiftAssignment[] = []
  let id = 1
  for (let day = 1; day <= DAYS_IN_MONTH; day++) {
    // その日の担当を3枠ぶんローテーションで選ぶ
    for (let slot = 0; slot < 3; slot++) {
      const emp = active[(day + slot) % active.length]
      const p = patterns[slot]
      out.push({
        id: id++,
        shift_id: shiftId,
        employee_id: emp.id,
        target_date: iso(day),
        shift_type: p.code,
        start_time: p.start_time,
        end_time: p.end_time,
        crosses_midnight: p.category === 'night',
        rest_minutes: p.rest_minutes,
      })
    }
  }
  return out
}

const shift: Shift = {
  id: 1,
  year: YEAR,
  month: MONTH,
  status: 'published',
  note: 'デモ用に自動生成したシフトです。',
  assignments: buildAssignments(1),
}

// 希望提出(availability)。有給・休み希望・出勤希望を数件。
const availabilities: Availability[] = [
  { id: 1, employee_id: 4, target_date: iso(10), shift_type: null, kind: 'paid_leave', note: '私用' },
  { id: 2, employee_id: 2, target_date: iso(5), shift_type: null, kind: 'unavailable', note: null },
  { id: 3, employee_id: 3, target_date: iso(12), shift_type: 'A', kind: 'preferred', note: '早番希望' },
  { id: 4, employee_id: 5, target_date: iso(20), shift_type: null, kind: 'mandatory', note: '研修' },
]

// ───────────────────────── 人件費レポート ─────────────────────────
const payroll: PayrollReport = (() => {
  const rows = employees
    .filter((e) => e.active)
    .map((e) => {
      const workedHours = e.weekly_shifts * 4 * 7
      const overnightHours = e.available_end_hour === 24 ? 20 : 0
      const baseWage = workedHours * e.hourly_wage
      const overnightPremium = Math.round(overnightHours * e.hourly_wage * 0.25)
      const transport = e.transport_cost * e.weekly_shifts * 4
      return {
        employee_id: e.id,
        employee_name: e.name,
        total_hours: workedHours,
        worked_hours: workedHours,
        overnight_hours: overnightHours,
        base_wage: baseWage,
        overnight_premium: overnightPremium,
        transport_cost_total: transport,
        paid_leave_days: 0,
        paid_leave_total: 0,
        insurance_status: e.insurance_type,
        grand_total: baseWage + overnightPremium + transport,
      }
    })
  const perDay = Array.from({ length: DAYS_IN_MONTH }, (_, i) => ({
    target_date: iso(i + 1),
    total_cost: 45000 + ((i * 3137) % 20000),
    headcount: 3 + (i % 3),
  }))
  return {
    year: YEAR,
    month: MONTH,
    rows,
    per_day: perDay,
    monthly_total: rows.reduce((s, r) => s + r.grand_total, 0),
    warnings: ['中村 翔さんは今月シフト未割当です。'],
  }
})()

// ───────────────────────── 人手不足 分析/予測 ─────────────────────────
const shortageAnalytics: ShortageAnalytics = (() => {
  const slots: ShortageAnalytics['slots'] = []
  for (let weekday = 0; weekday < 7; weekday++) {
    for (let hour = 9; hour <= 22; hour++) {
      const busy = (weekday >= 5 ? 1 : 0) + (hour >= 18 ? 1 : 0)
      const avgRequired = 1 + busy
      const avgFilled = Math.max(0, avgRequired - busy * 0.6)
      slots.push({
        weekday,
        hour,
        samples: 6,
        shortage_rate: Math.round(busy * 0.35 * 100) / 100,
        avg_shortage: Math.round((avgRequired - avgFilled) * 100) / 100,
        avg_required: avgRequired,
        avg_filled: Math.round(avgFilled * 100) / 100,
      })
    }
  }
  const ranking = [...slots].sort((a, b) => b.avg_shortage - a.avg_shortage).slice(0, 10)
  return { months: 6, total_slots: slots.length, slots, ranking }
})()

function buildForecast(year: number, month: number): ShortageForecast {
  const days = new Date(year, month, 0).getDate()
  const slots: ShortageForecast['slots'] = []
  for (let day = 1; day <= days; day++) {
    const weekday = new Date(year, month - 1, day).getDay()
    for (const hour of [12, 18, 20]) {
      const busy = (weekday >= 5 ? 1 : 0) + (hour >= 18 ? 1 : 0)
      if (busy === 0) continue
      slots.push({
        target_date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        weekday,
        hour,
        predicted_shortage: Math.round(busy * 0.8 * 100) / 100,
        required: 1 + busy,
      })
    }
  }
  return { year, month, method: 'model', data_months: 6, caveat: null, slots }
}

// ───────────────────────── ルーティング ─────────────────────────
type Handler = (config: InternalAxiosRequestConfig) => unknown
interface Route {
  method: string
  test: RegExp
  handler: Handler
}

// config.url は baseURL(/api) 配下の相対パス（例 "/employees"）。
const routes: Route[] = [
  { method: 'get', test: /^\/auth\/me$/, handler: () => me },
  { method: 'post', test: /^\/auth\/dev-login$/, handler: () => ({ access_token: 'demo', token_type: 'bearer' }) },
  { method: 'get', test: /^\/notifications$/, handler: () => notifications },
  { method: 'get', test: /^\/employees$/, handler: () => employees },
  { method: 'get', test: /^\/employees\/availabilities$/, handler: () => availabilities },
  { method: 'get', test: /^\/employees\/\d+\/availabilities$/, handler: (c) => {
    const id = Number(c.url?.match(/\/employees\/(\d+)\//)?.[1])
    return availabilities.filter((a) => a.employee_id === id)
  } },
  { method: 'get', test: /^\/pair-constraints$/, handler: () => pairConstraints },
  { method: 'get', test: /^\/rules\/patterns$/, handler: () => patterns },
  { method: 'get', test: /^\/rules\/hourly-staffing$/, handler: () => hourlyStaffing },
  { method: 'get', test: /^\/shifts$/, handler: () => shift },
  { method: 'get', test: /^\/payroll$/, handler: () => payroll },
  { method: 'get', test: /^\/allowed-logins$/, handler: () => allowedLogins },
  { method: 'get', test: /^\/analytics\/shortage$/, handler: () => shortageAnalytics },
  { method: 'get', test: /^\/analytics\/shortage\/forecast$/, handler: (c) => {
    const year = Number(c.params?.year ?? YEAR)
    const month = Number(c.params?.month ?? MONTH)
    return buildForecast(year, month)
  } },
  // 生成: 少し待ってから成功レスポンスを返す（生成中UIを見せるため）。
  { method: 'post', test: /^\/shifts\/generate$/, handler: (): GenerateShiftResult => ({
    shift_id: shift.id,
    year: shift.year,
    month: shift.month,
    status: 'draft',
    assignments: shift.assignments,
    solver_status: 'OPTIMAL',
    solver_seconds: 2.4,
    llm_derived_constraints: null,
    warnings: [],
  }) },
  // 保存/追加/更新/削除系は「成功したふり」。送られた body をそのまま返す。
  { method: 'put', test: /^\/shifts\/\d+\/assignments$/, handler: (c) => parseBody(c) },
]

function parseBody(config: InternalAxiosRequestConfig): unknown {
  if (typeof config.data === 'string') {
    try {
      return JSON.parse(config.data)
    } catch {
      return config.data
    }
  }
  return config.data ?? {}
}

// POST/PATCH/DELETE の汎用フォールバック（従業員・ルール・ペア・許可リストの編集系）。
// 送られた body に id を付けて返すか、空成功を返す。デモは永続化しない。
function fallback(config: InternalAxiosRequestConfig): unknown {
  const method = (config.method ?? 'get').toLowerCase()
  if (method === 'delete') return {}
  const body = parseBody(config)
  if (body && typeof body === 'object' && !Array.isArray(body) && !('id' in body)) {
    return { id: Math.floor(Math.random() * 100000) + 1000, ...body }
  }
  return body
}

function reply(config: InternalAxiosRequestConfig, data: unknown, status = 200): AxiosResponse {
  return {
    data,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    headers: {},
    config,
    request: {},
  }
}

export const mockAdapter: AxiosAdapter = (config) => {
  const method = (config.method ?? 'get').toLowerCase()
  const url = config.url ?? ''
  const route = routes.find((r) => r.method === method && r.test.test(url))

  const isGenerate = method === 'post' && /\/shifts\/generate$/.test(url)
  const delay = isGenerate ? 1800 : 150 // 生成だけ“処理中”を見せるため長め

  return new Promise((resolve) => {
    setTimeout(() => {
      const data = route ? route.handler(config) : fallback(config)
      resolve(reply(config, data))
    }, delay)
  })
}
