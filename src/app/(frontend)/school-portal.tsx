'use client'

import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import { authenticate, saveAttendance, signOut } from './school-actions'
import { dateLabel, dayKey, mean, roles, statuses, type ClassView, type Entry, type RecordView, type ReportView, type Role, type Score, type Status } from '@/lib/school'

type View = 'signin' | 'signup' | 'overview' | 'attendance' | 'review' | 'submitted' | 'marks' | 'comparison' | 'parent' | 'progress' | 'people' | 'performance' | 'familyAttendance' | 'messages' | 'history'
type Live = { name: string; role: Role; approved: boolean; classes: ClassView[]; reports: ReportView[]; records: RecordView[] }
const sampleNames = ['Maya Chen', 'Ethan Brooks', 'Sofia Patel', 'Liam Williams', 'Ava Thompson', 'Noah Wilson', 'Isabella Lee', 'Oliver Martin', 'Amelia Scott', 'Lucas Kim', 'Charlotte Evans', 'Henry Green', 'Harper Hall', 'Benjamin Young', 'Evelyn King', 'Jack Moore', 'Mia White', 'Leo Clark', 'Grace Lewis', 'Theo Baker', 'Zoe Robinson', 'Alex Wright', 'Ella Davis', 'James Allen']
const sampleRoster = sampleNames.map((name, i) => ({ name, studentCode: `08-${[104, 118, 121, 132, 147][i] ?? 150 + i}` }))
const points = (label: string, score: number, benchmark?: number): Score => ({ label, score, benchmark })
const samples: ClassView[] = [
  { id: 'science', title: 'Grade 8 Science', room: '204', period: 2, roster: sampleRoster, entered: 14, expected: 18, previous: 75,
    assessments: [points('Quiz 1 · Sep 24', 76), points('Lab report · Oct 02', 82), points('Midterm · Oct 10', 74), points('Project · Oct 18', 80)] },
  { id: 'math', title: 'Grade 9 Mathematics', room: '206', period: 3, roster: sampleRoster.slice(0, 18).map((row, i) => ({ ...row, studentCode: `09-${101 + i}` })), entered: 18, expected: 18, previous: 81,
    assessments: [points('Quiz 1 · Sep 24', 83), points('Midterm · Oct 10', 85)] },
  { id: 'english', title: 'Grade 8 English', room: '202', period: 4, roster: sampleRoster, entered: 16, expected: 18, previous: 80,
    assessments: [points('Essay · Oct 02', 80), points('Reading · Oct 18', 82)] },
]
const sampleReports: ReportView[] = [
  { id: 'maya', name: 'Maya Chen', grade: 'Grade 8', classroom: 'Class 8B', previous: 82, marks: [points('Mathematics', 82, 78), points('Science', 88, 78), points('English', 91, 81), points('History', 83, 79)], present: 23, total: 24, updated: '2024-10-21' },
  { id: 'liam', name: 'Liam Williams', grade: 'Grade 8', classroom: 'Class 8B', previous: 74, marks: [points('Mathematics', 70, 78), points('Science', 73, 78), points('English', 75, 81), points('History', 70, 79)], present: 21, total: 24, updated: '2024-10-21' },
]
const input = 'min-h-12 w-full min-w-0 rounded-xl border border-school-line bg-white px-3 text-[13px] placeholder:text-school-muted'
const link = 'inline-flex min-h-11 items-center font-semi-school font-semibold text-[12px] text-school-teal hover:underline'
const primary = 'min-h-11 w-full rounded-[13px] bg-school-teal px-4 font-semi-school text-sm font-semibold text-white hover:bg-[#086957]'
const muted = 'text-school-muted'
const tones: Record<Status, string> = { Present: 'bg-school-mint text-school-teal', Absent: 'bg-school-rose text-school-red', Late: 'bg-school-cream text-school-amber' }
const metricTones: Record<Status, string> = { Present: 'text-school-teal', Absent: 'text-school-red', Late: 'text-school-amber' }
const pct = (value: number | null) => value == null ? '—' : `${value}%`
const rate = (count: number, total: number) => total ? Math.round(100 * count / total) : null
const delta = (value: number) => `${value < 0 ? '↓' : '↑'} ${Math.abs(value)} pts`
const timeLabel = (date: string) => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(date))

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`min-w-0 rounded-[14px] bg-white px-[14px] py-3 ${className}`}>{children}</div>
}
function Title({ children, sub, className = '' }: { children: ReactNode; sub?: string; className?: string }) {
  return <div className={className}><h1 className="font-bold-school text-[23px] leading-tight font-bold sm:text-[28px]">{children}</h1>{sub && <p className={`mt-0.5 text-[12px] ${muted}`}>{sub}</p>}</div>
}
function Section({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return <div className="flex min-h-[22px] items-center justify-between gap-3"><h2 className="font-semi-school text-[15px] font-semibold">{children}</h2>{aside && <div className={`shrink-0 text-[11px] ${muted}`}>{aside}</div>}</div>
}
function Badge({ children, className = 'bg-school-mint text-school-teal' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex min-h-6 items-center justify-center rounded-[10px] px-2.5 py-1 text-center font-semi-school text-[11px] font-semibold ${className}`}>{children}</span>
}
function Note({ children }: { children: ReactNode }) {
  return <p className={`text-center text-[11px] ${muted}`}>{children}</p>
}
function Metrics({ items }: { items: { label: string; value: string | number; tone?: string; click?: () => void }[] }) {
  return <div className="grid grid-cols-3 gap-2">{items.map(item => <Card key={item.label} className="relative min-h-[62px] !px-[11px] !py-2.5">
    <p className={`font-bold-school text-[20px] leading-none font-bold ${item.tone ?? ''}`}>{item.value}</p>
    <p className={`mt-1 text-[11px] ${muted}`}>{item.label}</p>
    {item.click && <button aria-label={`Open ${item.label.toLowerCase()}`} onClick={item.click} className="absolute inset-0 rounded-[14px]" />}
  </Card>)}</div>
}
function Row({ title, detail, end, onClick }: { title: string; detail?: string; end?: ReactNode; onClick?: () => void }) {
  const content = <><span className="min-w-0"><span className="block font-semi-school text-[13px] leading-tight font-semibold">{title}</span>{detail && <span className={`mt-0.5 block text-[11px] ${muted}`}>{detail}</span>}</span>{end && <span className="min-w-0 text-right text-[11px]">{end}</span>}</>
  const css = 'flex min-h-10 w-full items-center justify-between gap-2 rounded-md text-left'
  return onClick ? <button onClick={onClick} className={`${css} min-h-11 hover:bg-school-circle`}>{content}</button> : <div className={css}>{content}</div>
}
function Bars({ values, showClass = false }: { values: Score[]; showClass?: boolean }) {
  if (!values.length) return <Card><p className={`text-sm ${muted}`}>No marks have been recorded yet.</p></Card>
  return <Card className="grid gap-2 !px-3 !py-2.5">{values.map((row, i) => <div key={`${row.label}-${i}`}>
    <div className="mb-0.5 flex items-baseline justify-between gap-2 font-medium-school text-[11px] font-medium"><span>{row.label}</span><span className="shrink-0 text-school-teal">{row.score}%{showClass && row.benchmark != null && <span className={`ml-2 font-school text-[9px] font-normal ${muted}`}>Class {row.benchmark}%</span>}</span></div>
    <div role="meter" aria-label={row.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={row.score} className="h-[5px] rounded-full bg-school-soft"><div className="h-full rounded-full bg-school-teal" style={{ width: `${row.score}%` }} /></div>
  </div>)}</Card>
}
function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [])
  return <dialog ref={ref} aria-label={title} onCancel={(event) => { event.preventDefault(); close() }} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[14px] bg-white p-5 text-school-ink shadow-xl backdrop:bg-school-ink/30">
    <div className="mb-2 flex items-center justify-between gap-2"><h2 className="font-semi-school text-base font-semibold">{title}</h2><button type="button" aria-label="Close dialog" className="min-h-11 min-w-11 rounded-full bg-school-circle text-xl" onClick={close}>×</button></div>{children}
  </dialog>
}

export default function SchoolPortal({ live }: { live?: Live }) {
  const [role, setRole] = useState<Role>(live?.role ?? 'Staff')
  const [view, setView] = useState<View>(live ? live.role === 'Parent' ? 'parent' : 'overview' : 'signin')
  const [trail, setTrail] = useState<View[]>([])
  const [dialog, setDialog] = useState<'menu' | 'help' | 'class' | 'filter' | null>(null)
  const [error, setError] = useState('')
  const [busy, start] = useTransition()
  const [classId, setClassId] = useState(live?.classes[0]?.id ?? 'science')
  const [reportId, setReportId] = useState(live?.reports[0]?.id ?? 'maya')
  const [termDay, setTermDay] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Status | 'All'>('All')
  const [all, setAll] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, Entry[]>>({})
  const [newRecords, setNewRecords] = useState<RecordView[]>([])
  const [receipt, setReceipt] = useState<RecordView | null>(null)
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)
  useEffect(() => { setTermDay(dayKey()) }, [])
  useEffect(() => {
    if (first.current) { first.current = false; return }
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [view])
  const auth = view === 'signin' || view === 'signup'
  const demo = !live && !auth
  const classes = live?.classes ?? samples
  const reports = live?.reports ?? sampleReports
  const classroom = classes.find(item => item.id === classId) ?? classes[0]
  const report = reports.find(item => item.id === reportId) ?? reports[0]
  const day = demo ? '2024-10-21' : termDay
  const records = [...newRecords, ...(live?.records ?? [])].filter((record, i, list) => list.findIndex(row => row.classId === record.classId && row.date === record.date) === i)
  const todayRecord = records.find(record => record.classId === classroom?.id && record.date === day)
  const defaultEntries = classroom?.roster.map((student, i): Entry => ({
    studentCode: student.studentCode, status: demo && [2, 9].includes(i) ? 'Late' : demo && [3, 16].includes(i) ? 'Absent' : 'Present',
  })) ?? []
  const entries = view === 'submitted' && receipt ? receipt.entries : todayRecord?.entries ?? (classroom && drafts[classroom.id]) ?? (demo ? defaultEntries : [])
  const counts = Object.fromEntries(statuses.map(status => [status, entries.filter(row => row.status === status).length])) as Record<Status, number>
  const person = live?.name ?? 'Ms. Carter'
  const family = ['parent', 'progress', 'familyAttendance', 'messages'].includes(view)
  const go = (next: View) => { if (next !== view) { setTrail(items => [...items, view]); setView(next) }; setDialog(null); setError('') }
  const back = () => { if (trail.length) { setView(trail[trail.length - 1]); setTrail(trail.slice(0, -1)) } else if (!live) setView('signin'); else setView(role === 'Parent' ? 'parent' : 'overview'); setError(''); setDialog(null) }
  const chooseClass = (id: string) => { setClassId(id); setSearch(''); setAll(false); setFilter('All'); setDialog(null) }
  const attendanceMetrics = () => <Metrics items={statuses.map(status => ({ label: status, value: counts[status], tone: metricTones[status] }))} />
  const roster = classroom?.roster ?? []
  const matching = roster.filter(student => `${student.name} ${student.studentCode}`.toLowerCase().includes(search.trim().toLowerCase()) && (filter === 'All' || entries.some(row => row.studentCode === student.studentCode && row.status === filter)))
  const visible = all || search || filter !== 'All' ? matching : matching.slice(0, 5)
  const classSummary = () => classroom && <Card>
    <p className="font-semi-school text-[10px] font-semibold text-school-teal uppercase">{classroom.title}</p>
    <div className="mt-1 flex items-center justify-between gap-2"><p className="font-semi-school text-[14px] font-semibold">{day && dateLabel(day)}</p><Badge className="w-[57%] bg-school-mint text-school-teal">Period {classroom.period}</Badge></div>
    <p className={`mt-1 text-[12px] ${muted}`}>Room {classroom.room} · {person}</p>
  </Card>
  const setStatus = (studentCode: string, status: Status | '') => {
    if (!classroom || todayRecord) return
    const updated = entries.filter(entry => entry.studentCode !== studentCode)
    setDrafts({ ...drafts, [classroom.id]: status ? [...updated, { studentCode, status }] : updated })
  }
  const submitAttendance = () => {
    if (!classroom || !day || entries.length !== roster.length || !entries.length) return
    const finish = (saved: string) => {
      const record = { classId: classroom.id, date: day, saved, entries }
      setReceipt(record); setNewRecords(previous => [record, ...previous]); go('submitted')
    }
    if (demo) { finish(new Date().toISOString()); return }
    start(async () => {
      try {
        const result = await saveAttendance(classroom.id, entries)
        if (result.saved) finish(result.saved)
        else setError(result.error ?? 'Unable to submit attendance.')
      } catch { setError('Unable to submit attendance. Try again.') }
    })
  }

  const titles: Record<View, string> = {
    signin: 'School portal', signup: 'School portal', overview: 'School overview', attendance: 'Attendance', review: 'Attendance', submitted: 'Attendance',
    marks: 'Internal marks', comparison: 'Class comparison', parent: 'Parent portal', progress: 'Student progress', people: 'People & access',
    performance: 'Student performance', familyAttendance: 'Parent portal', messages: 'Parent portal', history: 'Attendance',
  }
  const sectionTabs: { label: string; target: View; active: boolean }[] = family || role === 'Parent' ? [
    { label: 'Home', target: 'parent', active: false }, { label: 'Progress', target: 'progress', active: view === 'parent' || view === 'progress' },
    { label: 'Attendance', target: 'familyAttendance', active: view === 'familyAttendance' }, { label: 'Messages', target: 'messages', active: view === 'messages' },
  ] : [
    { label: 'Overview', target: 'overview', active: view === 'overview' }, { label: 'Attendance', target: 'attendance', active: view === 'attendance' || view === 'history' },
    { label: 'Marks', target: 'marks', active: view === 'marks' || view === 'comparison' || view === 'performance' }, { label: 'People', target: 'people', active: view === 'people' },
  ]
  const cta = view === 'attendance' && classroom && roster.length > 0
    ? { label: todayRecord ? 'View submitted record  →' : 'Review & submit  →', note: todayRecord ? 'Your class record is up to date' : demo ? 'Sample attendance · changes last for this visit' : 'Attendance is saved after you submit', action: () => {
      if (todayRecord) { setReceipt(todayRecord); go('submitted') }
      else if (entries.length !== roster.length) setError(`Mark all ${roster.length} students before reviewing.`)
      else go('review')
    } }
    : view === 'review' ? { label: busy ? 'Submitting…' : 'Confirm & submit  →', note: `Finalizing for ${classroom?.title ?? 'your class'}`, action: submitAttendance }
    : view === 'submitted' ? { label: 'Done  →', note: 'Your class record is up to date', action: () => go('attendance') } : null
  const panel = (children: ReactNode) => <Card><p className={`text-sm ${muted}`}>{children}</p></Card>
  const averageRows = classes.flatMap(item => { const average = mean(item.assessments); return average == null ? [] : [points(item.title, average)] })
  const overall = report ? mean(report.marks) : null
  const change = overall != null && report?.previous != null ? overall - report.previous : null
  const staffAttendance = records.flatMap(record => record.entries)

  return <div className="flex min-h-dvh w-full flex-col bg-school-bg font-school text-school-ink">
    <header className="bg-white">
      <div className={`mx-auto grid min-h-[54px] max-w-5xl grid-cols-[44px_1fr_44px] items-center gap-2 px-4 sm:px-6 ${auth ? 'max-w-[520px]' : ''}`}>
        {auth ? <span /> : <button onClick={back} aria-label="Back" className="grid h-11 w-11 place-items-center rounded-full hover:bg-school-soft"><span aria-hidden className="grid size-[34px] place-items-center rounded-full bg-school-circle text-[26px] leading-none">‹</span></button>}
        <div className="text-center font-semi-school text-base font-semibold">{titles[view]}</div>
        {!auth && <button aria-label="Portal options" aria-haspopup="dialog" onClick={() => setDialog('menu')} className="grid h-11 w-11 place-items-center rounded-full hover:bg-school-soft"><span aria-hidden className="grid size-[34px] place-items-center rounded-full bg-school-circle font-medium-school text-[13px] font-medium">•••</span></button>}
      </div>
    </header>
    <main tabIndex={-1} ref={main} className={`mx-auto w-full flex-1 px-5 pb-5 outline-none ${auth ? 'max-w-[520px] pt-[18px]' : 'max-w-5xl pt-2 sm:px-6 sm:pt-5'}`}>
      {auth ? <form key={view} id="school-login" className="grid gap-3" action={form => {
        setError('')
        start(async () => { const result = await authenticate(view === 'signup' ? 'signup' : 'signin', form); if (result?.error) setError(result.error) })
      }}>
        <Title sub={view === 'signup' ? 'One account for school staff, leaders, and families.' : 'Sign in to continue to your school portal.'}>{view === 'signup' ? 'Create your account' : 'Welcome back'}</Title>
        <fieldset className="min-w-0"><legend className="mb-1.5 font-semi-school text-[12px] font-semibold">Choose your role</legend>
          <div className="grid max-w-[329px] grid-cols-3 gap-[7px]">{roles.map(option => <label key={option} className={`flex min-h-11 cursor-pointer items-center justify-center rounded-[11px] border px-1 text-center text-[11px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-school-teal ${role === option ? 'border-school-teal bg-school-mint font-semi-school font-semibold text-school-teal' : 'border-school-line bg-white font-medium-school font-medium text-school-muted'}`}>
            <input className="sr-only" type="radio" name="role" value={option} checked={role === option} onChange={() => setRole(option)} />{option}
          </label>)}</div>
        </fieldset>
        <fieldset className="grid min-w-0 gap-[9px]"><legend className="mb-1.5 font-semi-school text-[13px] font-semibold">{view === 'signup' ? 'Account details' : 'Sign in details'}</legend>
          {view === 'signup' && <input name="name" aria-label="Full name" placeholder="Full name" autoComplete="name" minLength={2} maxLength={100} required className={input} />}
          <input type="email" name="email" aria-label="School or family email" placeholder="School or family email" autoComplete="email" maxLength={254} required className={input} />
          <input type="password" name="password" aria-label={view === 'signup' ? 'Create password' : 'Password'} placeholder={view === 'signup' ? 'Create password' : '••••••••'} autoComplete={view === 'signup' ? 'new-password' : 'current-password'} minLength={view === 'signup' ? 12 : undefined} maxLength={128} required className={input} />
          {view === 'signup' && <input type="password" name="confirm" aria-label="Confirm password" placeholder="Confirm password" autoComplete="new-password" minLength={12} maxLength={128} required className={input} />}
          {view === 'signin' && <button type="button" className={`${link} -my-2 justify-self-end`} onClick={() => setDialog('help')}>Forgot password?</button>}
        </fieldset>
        {view === 'signin' ? <><Note>Use the email linked to your school or family account.</Note><Note>Secure access for Principal, Staff, and Parent accounts.</Note></> : <Note>Your selected role determines which school panel you see.</Note>}
        <button type="button" onClick={() => go(role === 'Parent' ? 'parent' : 'overview')} className={`${link} justify-self-center`}>Explore sample portal <span aria-hidden className="ml-1">→</span></button>
      </form> : <div className="grid gap-[10px]">
        {view === 'overview' && <>
          <Title sub={demo ? 'Staff + principal dashboard  ·  Sample data' : `${role} dashboard  ·  Term 1`}>Welcome, {person}</Title>
          {live && !live.approved && panel('Your account is pending approval. A school administrator must verify your role before you can view classes or submit attendance.')}
          <section className="grid gap-1.5"><Section aside="Term 1">School today</Section><Metrics items={[
            { label: 'Students', value: demo ? 486 : new Set(classes.flatMap(item => item.roster.map(row => row.studentCode))).size },
            { label: demo ? 'Staff' : 'Classes', value: demo ? 32 : classes.length, tone: 'text-school-teal' },
            { label: 'Attendance', value: demo ? '94%' : pct(rate(staffAttendance.filter(row => row.status === 'Present').length, staffAttendance.length)), tone: 'text-school-teal', click: () => go('attendance') },
          ]} /></section>
          <div className="grid gap-[10px] sm:grid-cols-2">
            <section><Section aside={<button className={link} onClick={() => go('people')}>Manage</button>}>People &amp; access</Section><Card className="!py-1">
              <Row title="Staff directory" end={demo ? '32 staff members' : 'School contacts'} onClick={() => go('people')} />
              <Row title="Parent portal" end={demo ? '412 families linked' : 'Family access'} onClick={() => go(demo ? 'parent' : 'people')} />
            </Card></section>
            <section><Section aside={<button className={link} onClick={() => go('comparison')}>View all</button>}>Internal marks</Section>
              {classes.length ? <Card className="!py-1">{classes.slice(0, 2).map(item => <Row key={item.id} title={item.title} detail={`${item.entered} / ${item.expected} entered`} end={<span className="font-semi-school text-[12px] font-semibold text-school-teal">{pct(mean(item.assessments))} avg</span>} onClick={() => { chooseClass(item.id); go('marks') }} />)}</Card> : panel('No classes assigned yet.')}
            </section>
          </div>
          <section><Section aside={<button className={link} onClick={() => go('performance')}>View all</button>}>Student performance</Section>
            {demo ? <Card className="!py-1">{reports.map(item => <Row key={item.id} title={item.name} detail={item.grade} end={<span className={item.id === 'maya' ? 'text-school-teal' : 'text-school-amber'}>{pct(mean(item.marks))} average · {item.id === 'maya' ? '↑ 4 pts' : 'Needs support'}</span>} onClick={() => { setReportId(item.id); go('progress') }} />)}</Card> : panel('Choose a class in Internal marks to view assessment results.')}
          </section>
          {demo && <Note>Internal marks and performance values are sample data.</Note>}
        </>}

        {view === 'attendance' && <>
          <Title sub={classroom && day ? `${dateLabel(day)}  ·  Period ${classroom.period}` : 'Choose a class to record attendance.'}>Class attendance</Title>
          {!classroom ? panel('No classes are available to this account yet.') : <>
            <Card className="flex items-center justify-between gap-3 !py-2">
              <div><h2 className="font-semi-school text-[15px] font-semibold">{classroom.title}</h2><p className={`text-[12px] ${muted}`}>Room {classroom.room} · {roster.length} students</p></div>
              <button onClick={() => setDialog('class')} className="min-h-11"><Badge>Change</Badge></button>
            </Card>
            {attendanceMetrics()}
            <div className="flex items-center gap-1 rounded-[13px] bg-white px-3">
              <span className="mr-1 font-['Noto_Sans_Math:Regular'] text-lg text-school-muted" aria-hidden>⌕</span>
              <input className="min-h-11 min-w-0 flex-1 text-[13px] placeholder:text-school-muted" aria-label="Search students" placeholder="Search students" type="search" value={search} onChange={event => setSearch(event.target.value)} />
              <button className={link} onClick={() => setDialog('filter')}>{filter === 'All' ? 'Filter' : filter}</button>
            </div>
            <section className="grid gap-1.5"><Section aside={`${visible.length} of ${roster.length}`}>Students</Section>
              {visible.length ? <ul className="divide-y divide-school-line rounded-[14px] bg-white">{visible.map(student => {
                const value = entries.find(row => row.studentCode === student.studentCode)?.status ?? ''
                return <li key={student.studentCode} className="flex min-h-[52px] items-center justify-between gap-2 px-3">
                  <span><span className="block font-semi-school text-[13px] leading-tight font-semibold">{student.name}</span><span className={`block text-[10px] ${muted}`}>ID {student.studentCode}</span></span>
                  {todayRecord ? <Badge className={value ? tones[value] : 'bg-school-soft text-school-muted'}>{value || 'Not recorded'}</Badge>
                    : <select aria-label={`Attendance for ${student.name}`} value={value} onChange={event => setStatus(student.studentCode, event.target.value as Status | '')} className={`my-1 min-h-11 max-w-[46%] rounded-full border-4 border-white px-2 font-semi-school text-[11px] font-semibold ${value ? tones[value] : 'bg-school-soft text-school-muted'}`}>
                      <option value="">Unmarked</option>{statuses.map(status => <option key={status}>{status}</option>)}
                    </select>}
                </li>
              })}</ul> : panel(roster.length ? 'No students match your filters.' : 'This class has no students in its roster.')}
              {!search && filter === 'All' && roster.length > 5 && <button className={`${link} justify-self-center`} onClick={() => setAll(!all)}>{all ? 'Show first 5 students  ‹' : `View all ${roster.length} students  ›`}</button>}
              {!demo && !todayRecord && roster.length > 0 && <button className={`${link} justify-self-center`} onClick={() => setDrafts({ ...drafts, [classroom.id]: roster.map(student => entries.find(row => row.studentCode === student.studentCode) ?? { studentCode: student.studentCode, status: 'Present' }) })}>Mark remaining students present</button>}
            </section>
          </>}
        </>}
        {(view === 'review' || view === 'submitted') && <>
          {view === 'review' ? <Title sub="Confirm this class record before submitting.">Review attendance</Title> : <div className="grid justify-items-center gap-2 py-1 text-center">
            <span aria-hidden className="grid size-[68px] place-items-center rounded-full bg-school-mint text-[35px] font-bold text-school-teal">✓</span>
            <Title sub={demo ? 'Your sample class record was saved for this visit.' : 'Your class record has been saved successfully.'}>Attendance submitted</Title>
          </div>}
          {classSummary()}
          <section className="grid gap-1.5"><Section aside={`${entries.length} students`}>{view === 'review' ? 'Attendance summary' : 'Class summary'}</Section>{attendanceMetrics()}</section>
          {view === 'review' && <>
            <Card><div className="flex items-center justify-between gap-2"><h2 className="font-semi-school text-[14px] font-semibold">{counts.Absent + counts.Late ? 'Needs a quick check' : 'Everyone is present'}</h2><button className="min-h-11" onClick={() => go('attendance')}><Badge className="bg-school-cream px-8 text-school-amber">Review</Badge></button></div>
              <p className={`mb-1.5 text-[12px] ${muted}`}>{counts.Absent + counts.Late} students are not marked present.</p><div className="grid grid-cols-2 gap-2"><Badge className={tones.Absent}>{counts.Absent} absent</Badge><Badge className={tones.Late}>{counts.Late} late</Badge></div>
            </Card>
            <Card><div aria-hidden className="mx-auto mb-2 grid size-[38px] place-items-center rounded-full bg-school-mint text-xl font-bold text-school-teal">✓</div><h2 className="font-semi-school text-[14px] font-semibold">Totals match your roster</h2><p className={`text-[11px] ${muted}`}>{counts.Present} present + {counts.Absent} absent + {counts.Late} late = {entries.length}</p></Card>
            <Note>Prepared by {person}</Note>
          </>}
          {view === 'submitted' && <><Card className="!bg-school-mint"><div aria-hidden className="mb-2 text-center font-bold text-school-teal">✓</div><h2 className="font-semi-school text-[13px] font-semibold">Recorded attendance</h2><p className={`text-[11px] ${muted}`}>{receipt && `${dateLabel(receipt.date)} · ${timeLabel(receipt.saved)} UTC`}</p></Card><Note>You can review this record any time in class attendance.</Note></>}
        </>}
        {view === 'history' && <>
          <Title sub={demo ? 'Sample session records' : 'Recent records available to this account'}>Attendance history</Title>
          {records.length ? <Card>{records.map(record => {
            const item = classes.find(row => row.id === record.classId)
            return <Row key={`${record.classId}${record.date}`} title={item?.title ?? 'Class record'} detail={dateLabel(record.date)} end={`${record.entries.length} students`} onClick={() => { chooseClass(record.classId); setReceipt(record); go('submitted') }} />
          })}</Card> : panel('No submitted attendance records yet.')}
        </>}
        {view === 'marks' && <>
          <Title sub={`Internal marks · Term 1${demo ? ' · Sample data' : ''}`}>{classroom?.title ?? 'Internal marks'}</Title>
          {classroom ? <>
            <Card><div className="grid grid-cols-2 gap-2"><div><p className="font-bold-school text-[26px] leading-tight font-bold">{pct(mean(classroom.assessments))}</p><p className={`text-[11px] ${muted}`}>Class average</p></div>
              <div className="pt-1"><p className="font-semi-school text-[15px] font-semibold text-school-teal">{classroom.entered} / {classroom.expected}</p><p className={`text-[10px] ${muted}`}>marks entered</p></div>
            </div>{classroom.previous != null && mean(classroom.assessments) != null && <Badge className="mt-1.5 w-full bg-school-mint text-school-teal">{delta(mean(classroom.assessments)! - classroom.previous)} from last term</Badge>}</Card>
            <section className="grid gap-1"><Section aside={`${classroom.assessments.length} assessments`}>Assessment breakdown</Section><Bars values={classroom.assessments} /></section>
            <section className="grid gap-1"><Section aside={demo ? 'Sample data' : 'Term 1'}>Class averages</Section>
              <div className="grid grid-cols-3 gap-2">{classes.slice(0, 3).map((item, i) => <button key={item.id} aria-pressed={classroom.id === item.id} className="min-h-14 rounded-[13px] bg-white px-2 py-1 text-left hover:bg-school-mint" onClick={() => chooseClass(item.id)}><span className="block font-bold-school text-[15px] font-bold text-school-teal">{pct(mean(item.assessments))}</span><span className={`block text-[10px] ${muted}`}>{demo ? ['Gr 8 Sci', 'Gr 9 Math', 'Gr 8 Eng'][i] : item.title}</span></button>)}</div>
              <button className={`${link} justify-self-center`} onClick={() => go('comparison')}>Compare classes →</button></section>
            {demo && <Note>All marks shown are sample data.</Note>}
          </> : panel('No class marks are available yet.')}
        </>}
        {view === 'comparison' && (() => {
          const sorted = [...averageRows].sort((a, b) => b.score - a.score)
          const best = sorted[0]
          const current = classroom && mean(classroom.assessments)
          const previous = classroom?.previous
          return <><Title sub={`Term 1${demo ? '  ·  Sample data' : ''}`}>Class averages by subject</Title>
            {best ? <><Card className="grid grid-cols-2 gap-2"><div><p className={`text-[10px] ${muted}`}>Top class average</p><p className="font-bold-school text-[22px] font-bold text-school-teal">{best.score}%</p><p className="text-[10px]">{best.label}</p></div>
              <div><p className={`text-[10px] ${muted}`}>Spread</p><p className="font-bold-school text-[18px] font-bold">{best.score - sorted[sorted.length - 1].score} pts</p><p className={`text-[10px] ${muted}`}>Across {sorted.length} {demo ? 'samples' : 'classes'}</p></div></Card>
              <section className="grid gap-1"><Section aside={`${averageRows.length} subjects`}>Class averages</Section><Bars values={averageRows} /></section>
              {previous != null && current != null && <section className="grid gap-1"><Section aside={classroom.title}>Term trend</Section><Card><div className="flex items-center justify-between"><h3 className="font-semi-school text-[11px] font-semibold">Class average</h3><Badge>{delta(current - previous)}</Badge></div><Bars values={[points('Previous term', previous), points('Term 1', current)]} /></Card></section>}
              <Card className="!bg-school-mint"><h2 className="font-semi-school text-[13px] font-semibold">Principal takeaway</h2><p className={`text-[11px] ${muted}`}>{best.label} leads at {best.score}%.{previous != null && current != null ? ` ${classroom.title} ${current >= previous ? 'improved' : 'fell'} by ${Math.abs(current - previous)} points.` : ''}</p></Card>
              {demo && <Note>All class averages and trends shown are sample data.</Note>}
            </> : panel('There are no recorded class averages to compare.')}
          </>
        })()}
        {(view === 'parent' || view === 'progress') && <>
          <Title sub={view === 'parent' ? `Parent view${demo ? '  ·  Sample data' : ''}` : `Student progress · ${report?.grade ?? 'Term 1'}${demo ? ' · Sample data' : ''}`}>
            {report ? view === 'parent' ? `${report.name.split(' ')[0]}’s progress` : report.name : 'Student progress'}</Title>
          {reports.length > 1 && !demo && <select className={input} aria-label="Choose a student report" value={report?.id ?? ''} onChange={event => setReportId(event.target.value)}>{reports.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}
          {!report ? panel('No student report has been linked to your account. Contact your school office for access.') : <>
            {view === 'parent' && <Card className="flex items-center justify-between gap-2"><div><h2 className="font-semi-school text-[15px] font-semibold">{report.name}</h2><p className={`text-[11px] ${muted}`}>{report.grade} · {report.classroom}</p><p className={`mt-0.5 text-[10px] ${muted}`}>Updated {dateLabel(report.updated).split(', ')[1]}</p></div><span className="text-[11px] text-school-teal">Term 1</span></Card>}
            <Card><div className="flex items-center justify-between gap-3"><div><p className={`text-[11px] ${muted}`}>Overall average</p><p className="font-bold-school text-[26px] leading-tight font-bold">{pct(overall)}</p></div>{change != null && <Badge className="w-[53%] bg-school-mint text-school-teal">{delta(change)}</Badge>}</div>
              {view === 'parent' ? <p className={`mt-0.5 text-[10px] ${muted}`}>{change == null ? 'Term 1 marks' : 'Compared with last term'}</p> : <div className="mt-2 grid grid-cols-2 gap-2">{[['Last term', report.previous ?? null], ['Term 1', overall]].map(([label, score]) => <div key={label} className={`flex justify-between gap-2 rounded-lg bg-school-soft px-2 py-2 text-[10px] ${muted}`}><span>{label}</span><strong>{pct(score as number | null)}</strong></div>)}</div>}</Card>
            <section className="grid gap-1"><Section aside="Term 1">{view === 'parent' ? 'Internal marks' : 'Subject performance'}</Section>
              {view === 'progress' ? <Bars values={report.marks} showClass /> : report.marks.length ? <Card className="grid gap-3 !px-3 !py-3">{report.marks.map(row => <div key={row.label} className="flex justify-between gap-2 text-[12px]"><span>{row.label}</span><span className="font-semi-school font-semibold text-school-teal">{row.score}%</span></div>)}</Card> : panel('No marks have been recorded yet.')}</section>
            {view === 'parent' ? <>
              <Card><Row title="Attendance" detail={`${report.present} of ${report.total} school days present`} end={<span className="font-bold-school text-[15px] font-bold text-school-teal">{pct(rate(report.present, report.total))}</span>} onClick={() => go('familyAttendance')} /></Card>
              <button className="flex min-h-11 items-center justify-between rounded-xl bg-school-mint px-3 font-semi-school text-[13px] font-semibold text-school-teal hover:bg-school-soft" onClick={() => go('progress')}>View full report <span aria-hidden>→</span></button>
            </> : <><Card className="!bg-school-mint"><h2 className="font-semi-school text-[13px] font-semibold">{change != null && change > 0 ? 'Steady progress' : 'Term summary'}</h2><p className={`text-[11px] ${muted}`}>{change == null ? `${report.marks.length} subject marks recorded.` : `Overall average is ${change < 0 ? 'down' : 'up'} ${Math.abs(change)} points, with ${report.marks.length} subject marks recorded.`}</p></Card>{demo && <Note>Scores and class comparisons are sample data.</Note>}</>}
          </>}
        </>}
        {view === 'familyAttendance' && <><Title sub={demo ? 'Parent view · Sample data' : 'Parent view'}>Attendance</Title>{report ? <Card><Row title={report.name} detail={`${report.present} of ${report.total} school days present`} end={<Badge>{pct(rate(report.present, report.total))}</Badge>} /></Card> : panel('No attendance report has been linked to your account.')}</>}
        {view === 'messages' && <><Title sub={demo ? 'Parent view · Sample data' : 'Parent view'}>Messages</Title>{panel('There are no messages here. For questions about your student, contact the school office.')}</>}
        {view === 'people' && <><Title sub={demo ? 'Staff + principal dashboard · Sample data' : 'School contacts and account access'}>People &amp; access</Title><Card>
          {demo && <><Row title="Ms. Carter" detail="Grade 8 Science" end="Staff" /><Row title="Mr. Reed" detail="Grade 9 Mathematics" end="Staff" /><Row title="Parent portal" end="View sample" onClick={() => go('parent')} /></>}
          {!demo && <><Row title={person} detail={`${role} account`} end={live?.approved ? 'Approved' : 'Pending approval'} /><p className={`mt-2 text-sm ${muted}`}>Your school office manages staff access and links parent accounts to student reports.</p></>}
        </Card></>}
        {view === 'performance' && <><Title sub={demo ? 'Term 1 · Sample data' : 'Term 1'}>Student performance</Title>{demo ? <Card>{reports.map(item => <Row key={item.id} title={item.name} detail={item.grade} end={pct(mean(item.marks))} onClick={() => { setReportId(item.id); go('progress') }} />)}</Card> : <Card>{classes.length ? classes.map(item => <Row key={item.id} title={item.title} detail="Class assessment results" end={pct(mean(item.assessments))} onClick={() => { chooseClass(item.id); go('marks') }} />) : <p className={muted}>No assessment results yet.</p>}</Card>}</>}
      </div>}
      {error && <p role="alert" className="my-3 rounded-xl bg-school-rose px-3 py-2 text-sm text-school-red">{error}</p>}
    </main>
    <footer className="mt-auto border-y border-school-line bg-white">
      {auth ? <div className="mx-auto max-w-[520px] px-5 pt-2 pb-0.5">
        <button type="submit" form="school-login" className={primary} disabled={busy}>{busy ? 'Please wait…' : view === 'signup' ? 'Create account' : 'Sign in'}</button>
        <button className="mx-auto block min-h-11 text-[11px] text-school-muted hover:underline" onClick={() => { setRole(view === 'signup' ? 'Staff' : 'Parent'); go(view === 'signup' ? 'signin' : 'signup') }}>{view === 'signup' ? 'Already have an account? Sign in' : 'New to the portal? Create account'}</button>
      </div> : cta ? <div className="mx-auto grid min-h-[82px] max-w-5xl gap-1 px-5 pt-2 pb-2 sm:px-6">
        <button className={primary} disabled={busy} onClick={cta.action}>{cta.label}</button><Note>{cta.note}</Note>
      </div> : <nav aria-label={family ? 'Family portal' : 'School portal'} className="mx-auto grid min-h-[82px] max-w-5xl grid-cols-4 gap-1 px-3">
        {sectionTabs.map(tab => <button key={tab.target} onClick={() => go(tab.target)} aria-current={tab.active ? 'page' : undefined} className={`min-w-0 rounded-lg px-0.5 text-center text-[10px] hover:bg-school-circle sm:text-sm ${tab.active ? 'font-semi-school font-semibold text-school-teal' : 'font-medium-school font-medium text-school-muted'}`}>{tab.label}</button>)}
      </nav>}
    </footer>
    {dialog && <Modal title={{ menu: 'Portal options', class: 'Change class', filter: 'Filter students', help: 'Forgot password?' }[dialog]} close={() => setDialog(null)}>
      {dialog === 'class' && classes.map(item => <Row key={item.id} title={item.title} detail={`Room ${item.room} · Period ${item.period}`} end={item.id === classroom?.id ? 'Selected' : ''} onClick={() => chooseClass(item.id)} />)}
      {dialog === 'filter' && (['All', ...statuses] as const).map(option => <Row key={option} title={option === 'All' ? 'All students' : option} end={option === filter ? 'Selected' : ''} onClick={() => { setFilter(option); setDialog(null) }} />)}
      {dialog === 'help' && <p className={`pb-2 text-sm ${muted}`}>Self-service password reset is not enabled. Contact your school office for help getting back into your account.</p>}
      {dialog === 'menu' && <>
        {role !== 'Parent' && <Row title="Attendance history" onClick={() => go('history')} />}
        {demo ? <Row title="Return to sign in" onClick={() => { setTrail([]); setDrafts({}); setNewRecords([]); setReceipt(null); setDialog(null); setView('signin') }} />
          : <form action={signOut}><button className={`${link} w-full`}>Sign out</button></form>}
      </>}
    </Modal>}
  </div>
}
