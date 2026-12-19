import { redirect } from 'next/navigation'
import { appAuth, schoolPayload } from '@/lib/app-auth'
import type { ClassView, RecordView, ReportView } from '@/lib/school'
import SchoolPortal from '../school-portal'

export const metadata = { title: 'My school portal', robots: { index: false, follow: false } }

export default async function PortalPage() {
  const user = await appAuth.currentUser()
  if (!user) redirect('/')
  const payload = await schoolPayload()
  const access = { user, overrideAccess: false, depth: 0 } as const
  let classes: ClassView[] = []
  let reports: ReportView[] = []
  let records: RecordView[] = []
  if (user.role === 'Parent') {
    const result = await payload.find({ ...access, collection: 'family-reports', limit: 30, sort: 'name' })
    reports = result.docs.map(doc => ({
      id: String(doc.id), name: doc.name, grade: doc.grade, classroom: doc.classroom,
      marks: doc.marks ?? [], previous: doc.previous, present: doc.present, total: doc.total, updated: doc.updatedAt,
    }))
  } else if (user.approved) {
    const [classResult, recordResult] = await Promise.all([
      payload.find({ ...access, collection: 'school-classes', limit: 100, sort: 'title' }),
      payload.find({ ...access, collection: 'attendance-records', limit: 200, sort: '-createdAt' }),
    ])
    classes = classResult.docs.map(doc => ({
      id: String(doc.id), title: doc.title, room: doc.room, period: doc.period, roster: doc.roster ?? [],
      assessments: doc.assessments ?? [], entered: doc.entered ?? 0, expected: doc.expected ?? 0, previous: doc.previous,
    }))
    const classIds = new Set(classes.map(item => item.id))
    records = recordResult.docs.flatMap(doc => {
      const classId = String(typeof doc.classroom === 'object' ? doc.classroom.id : doc.classroom)
      return classIds.has(classId) ? [{ classId, date: doc.date, saved: doc.createdAt, entries: doc.entries }] : []
    })
  }
  return <SchoolPortal live={{ name: user.name, role: user.role, approved: user.approved ?? false, classes, reports, records }} />
}
