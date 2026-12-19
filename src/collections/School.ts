import { APIError, type Access, type CollectionConfig, type Field } from 'payload'
import { dayKey, roles, statuses } from '@/lib/school'

type Actor = { collection?: string; id: string | number; role?: string; approved?: boolean }
const admin = (user?: Actor | null) => user?.collection === 'admins'
const app = (user?: Actor | null) => user?.collection === 'users'
const educator = (user?: Actor | null) => app(user) && user?.approved === true && (user.role === 'Staff' || user.role === 'Principal')
const adminOnly: Access = ({ req }) => admin(req.user)
const lock = { create: () => false, update: () => false }
const classesRead: Access = ({ req }) => {
  const user = req.user as Actor | null
  if (admin(user)) return true
  if (!user || !educator(user)) return false
  return user.role === 'Principal' ? true : { teacher: { equals: user.id } }
}
const marks: Field[] = [
  { name: 'label', type: 'text', required: true, maxLength: 100 },
  { name: 'score', type: 'number', required: true, min: 0, max: 100 },
  { name: 'benchmark', type: 'number', min: 0, max: 100 },
]

export const Users: CollectionConfig = {
  slug: 'users',
  admin: { useAsTitle: 'name', group: 'School portal' },
  auth: { tokenExpiration: 7200, maxLoginAttempts: 5, lockTime: 600000, forgotPassword: { expiration: 900000 } },
  access: {
    admin: () => false,
    create: ({ req }) => admin(req.user) || (!req.user && req.context.portalSignup === true),
    read: ({ req }) => admin(req.user) || (app(req.user) && req.user ? { id: { equals: req.user.id } } : false),
    update: adminOnly,
    delete: adminOnly,
  },
  fields: [
    { name: 'name', type: 'text', required: true, maxLength: 100 },
    { name: 'role', type: 'select', required: true, options: [...roles], access: { update: ({ req }) => admin(req.user) } },
    { name: 'approved', type: 'checkbox', defaultValue: false, access: { create: ({ req }) => admin(req.user), update: ({ req }) => admin(req.user) } },
  ],
}

export const SchoolClasses: CollectionConfig = {
  slug: 'school-classes',
  admin: { useAsTitle: 'title', group: 'School portal' },
  access: { read: classesRead, create: adminOnly, update: adminOnly, delete: adminOnly },
  hooks: { beforeValidate: [({ data }) => {
    if (Array.isArray(data?.roster)) {
      const codes = data.roster.map((student: { studentCode?: string }) => student.studentCode?.trim())
      if (new Set(codes).size !== codes.length) throw new APIError('Student IDs must be unique in a class.', 400)
    }
    return data
  }] },
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 100 },
    { name: 'room', type: 'text', required: true, maxLength: 50 },
    { name: 'period', type: 'number', required: true, min: 1, max: 24 },
    { name: 'teacher', type: 'relationship', relationTo: 'users', required: true, index: true, maxDepth: 0, filterOptions: { role: { equals: 'Staff' }, approved: { equals: true } } },
    { name: 'roster', type: 'array', maxRows: 150, fields: [
      { name: 'studentCode', label: 'Student ID', type: 'text', required: true, maxLength: 40 },
      { name: 'name', type: 'text', required: true, maxLength: 100 },
    ] },
    { name: 'assessments', type: 'array', maxRows: 50, fields: marks },
    { name: 'entered', type: 'number', min: 0, defaultValue: 0 },
    { name: 'expected', type: 'number', min: 0, defaultValue: 0 },
    { name: 'previous', label: 'Previous term average', type: 'number', min: 0, max: 100 },
  ],
}

export const FamilyReports: CollectionConfig = {
  slug: 'family-reports',
  admin: { useAsTitle: 'name', group: 'School portal' },
  access: {
    read: ({ req }) => {
      const user = req.user as Actor | null
      if (admin(user)) return true
      return app(user) && user?.role === 'Parent' ? { guardian: { equals: user.id } } : false
    },
    create: adminOnly, update: adminOnly, delete: adminOnly,
  },
  hooks: { beforeChange: [async ({ data, originalDoc, req }) => {
    if ((data.present ?? originalDoc?.present ?? 0) > (data.total ?? originalDoc?.total ?? 0)) throw new APIError('Days present cannot exceed school days.', 400)
    if (data.guardian !== undefined) {
      const linked = await req.payload.findByID({ collection: 'users', id: data.guardian, req, user: req.user, overrideAccess: false, depth: 0 })
      if (linked.role !== 'Parent') throw new APIError('Reports must be linked to a parent account.', 400)
    }
    return data
  }] },
  fields: [
    { name: 'guardian', type: 'relationship', relationTo: 'users', maxDepth: 0, required: true, index: true, filterOptions: { role: { equals: 'Parent' } } },
    { name: 'name', label: 'Student name', type: 'text', required: true },
    { name: 'grade', type: 'text', required: true },
    { name: 'classroom', type: 'text', required: true },
    { name: 'previous', label: 'Previous term average', type: 'number', min: 0, max: 100 },
    { name: 'marks', type: 'array', maxRows: 50, fields: marks },
    { name: 'present', label: 'Days present', type: 'number', min: 0, required: true, defaultValue: 0 },
    { name: 'total', label: 'School days', type: 'number', min: 0, required: true, defaultValue: 0 },
  ],
}

export const Attendance: CollectionConfig = {
  slug: 'attendance-records',
  admin: { useAsTitle: 'date', group: 'School portal' },
  access: {
    create: ({ req }) => educator(req.user as Actor | null) && req.context.portalAttendance === true,
    read: ({ req }) => {
      const user = req.user as Actor | null
      if (admin(user)) return true
      if (!user || !educator(user)) return false
      return user.role === 'Principal' ? true : { recordedBy: { equals: user.id } }
    },
    update: () => false,
    delete: adminOnly,
  },
  hooks: { beforeValidate: [async ({ req, data }) => {
    if (!data || !req.user || !educator(req.user as Actor)) throw new APIError('Attendance access denied.', 403)
    const classroom = await req.payload.findByID({ collection: 'school-classes', id: data.classroom, req, user: req.user, overrideAccess: false, depth: 0 })
    const codes = new Set((classroom.roster ?? []).map(row => row.studentCode))
    const entries = data.entries as { studentCode: string; status: string }[] | undefined
    if (!entries?.length || entries.length !== codes.size || new Set(entries.map(row => row.studentCode)).size !== codes.size || entries.some(row => !codes.has(row.studentCode) || !statuses.some(status => status === row.status))) {
      throw new APIError('Attendance must include one valid status for each student in the class.', 400)
    }
    const date = dayKey()
    return { ...data, date, recordedBy: req.user.id, recordKey: `${classroom.id}:${date}` }
  }] },
  fields: [
    { name: 'classroom', type: 'relationship', relationTo: 'school-classes', required: true, maxDepth: 0, index: true },
    { name: 'recordedBy', type: 'relationship', relationTo: 'users', required: true, maxDepth: 0, index: true, access: lock },
    { name: 'date', type: 'text', required: true, access: lock },
    { name: 'recordKey', type: 'text', required: true, unique: true, access: lock, admin: { hidden: true } },
    { name: 'entries', type: 'array', required: true, minRows: 1, maxRows: 150, fields: [
      { name: 'studentCode', type: 'text', required: true, maxLength: 40 },
      { name: 'status', type: 'select', required: true, options: [...statuses] },
    ] },
  ],
}
