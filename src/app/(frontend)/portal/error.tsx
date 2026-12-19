'use client'

import { signOut } from '../school-actions'

export default function PortalError({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-xl space-y-4 p-6">
    <h1 className="text-2xl font-bold">School portal is unavailable</h1>
    <p>Your records were not changed. Try again or sign out.</p>
    <div className="flex gap-4">
      <button className="min-h-11 rounded-xl bg-[#0a7d6b] px-4 text-white" onClick={reset}>Try again</button>
      <form action={signOut}><button className="min-h-11 rounded-xl border px-4">Sign out</button></form>
    </div>
  </main>
}
