export const roles = ['Principal', 'Staff', 'Parent'] as const
export type Role = (typeof roles)[number]
export const statuses = ['Present', 'Absent', 'Late'] as const
export type Status = (typeof statuses)[number]
export type Entry = { studentCode: string; status: Status }
export type Score = { label: string; score: number; benchmark?: number | null }
export type ClassView = {
  id: string
  title: string
  room: string
  period: number
  roster: { studentCode: string; name: string }[]
  assessments: Score[]
  entered: number
  expected: number
  previous?: number | null
}
export type ReportView = {
  id: string
  name: string
  grade: string
  classroom: string
  previous?: number | null
  marks: Score[]
  present: number
  total: number
  updated: string
}
export type RecordView = { classId: string; date: string; saved: string; entries: Entry[] }
export const mean = (rows: Score[]) => rows.length ? Math.round(rows.reduce((sum, row) => sum + row.score, 0) / rows.length) : null
export const dayKey = () => new Date().toISOString().slice(0, 10)
export const dateLabel = (date: string) => new Intl.DateTimeFormat('en-US', {
  weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
}).format(new Date(`${date.slice(0, 10)}T12:00:00Z`))
