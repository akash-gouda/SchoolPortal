'use server'

import { redirect } from 'next/navigation'
import { appAuth, schoolPayload } from '@/lib/app-auth'
import { dayKey, roles, statuses } from '@/lib/school'

export async function authenticate(mode: 'signin' | 'signup', form: FormData) {
  if (mode !== 'signin' && mode !== 'signup') return { error: 'Choose sign in or create account.' }
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const password = String(form.get('password') ?? '')
  const role = roles.find(option => option === form.get('role'))
  const name = String(form.get('name') ?? '').trim()
  if (!role || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length > 128) {
    return { error: 'Enter a valid email, password, and role.' }
  }
  if (mode === 'signup' && (name.length < 2 || name.length > 100 || password.length < 12 || password !== form.get('confirm'))) {
    return { error: 'Enter your full name and matching passwords of at least 12 characters.' }
  }
  try {
    if (mode === 'signup') {
      await (await schoolPayload()).create({
        collection: 'users', overrideAccess: false, context: { portalSignup: true },
        data: { name, email, password, role },
      })
    }
    if (!await appAuth.login(email, password, role)) return { error: 'Could not sign in with that email, password, and role.' }
  } catch {
    return { error: mode === 'signup' ? 'Could not create the account. If you already have an account, try signing in.' : 'Could not sign in with that email, password, and role.' }
  }
  redirect('/portal')
}

export async function signOut() {
  await appAuth.logout()
  redirect('/')
}

export async function saveAttendance(classId: unknown, submitted: unknown) {
  if (typeof classId !== 'string' || !classId || classId.length > 128 || !Array.isArray(submitted) || !submitted.length || submitted.length > 150) return { error: 'Choose a class and mark its roster.' }
  const entries = []
  const seen = new Set<string>()
  for (const row of submitted) {
    if (!row || typeof row.studentCode !== 'string' || !row.studentCode || row.studentCode.length > 40 || seen.has(row.studentCode)) return { error: 'Check the roster and try again.' }
    const status = statuses.find(option => option === row.status)
    if (!status) return { error: 'Mark every student before submitting.' }
    seen.add(row.studentCode)
    entries.push({ studentCode: row.studentCode as string, status })
  }
  const user = await appAuth.currentUser()
  if (!user?.approved || user.role === 'Parent') return { error: 'An approved school account is required.' }
  try {
    const payload = await schoolPayload()
    const matching = await payload.find({ collection: 'school-classes', where: { id: { equals: classId } }, limit: 1, depth: 0, user, overrideAccess: false })
    const classroom = matching.docs[0]
    if (!classroom) return { error: 'This class is not available to your account.' }
    const previous = await payload.find({ collection: 'attendance-records', where: { and: [{ classroom: { equals: classroom.id } }, { date: { equals: dayKey() } }] }, limit: 1, depth: 0, user, overrideAccess: false })
    if (previous.totalDocs) return { error: 'Attendance has already been submitted for this class today.' }
    const record = await payload.create({
      collection: 'attendance-records', depth: 0, user, overrideAccess: false, context: { portalAttendance: true },
      data: { classroom: classroom.id, entries, date: '', recordKey: '', recordedBy: user.id },
    })
    return { saved: record.createdAt }
  } catch {
    return { error: 'Attendance could not be saved. Check that the roster is up to date and today’s record hasn’t already been submitted.' }
  }
}
