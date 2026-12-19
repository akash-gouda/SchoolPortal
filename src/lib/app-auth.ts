import { cookies } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'

export const schoolPayload = () => getPayload({ config })

export function createAppAuth(collection: 'users') {
  const cookieName = 'app-session'
  return {
    async currentUser() {
      const token = (await cookies()).get(cookieName)?.value
      if (!token) return null
      const result = await (await schoolPayload()).auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })
      return result.user?.collection === collection ? result.user : null
    },
    async login(email: string, password: string, role: string) {
      const result = await (await schoolPayload()).login({ collection, data: { email, password }, overrideAccess: false })
      if (!result.token || !result.exp || result.user?.role !== role) return false
      const secure = process.env.NODE_ENV === 'production' || process.env.FIGMA_PUBLIC_URL?.startsWith('https://') === true
      ;(await cookies()).set(cookieName, result.token, {
        httpOnly: true, secure, sameSite: secure ? 'none' : 'lax',
        partitioned: secure, path: '/', expires: new Date(result.exp * 1000),
      })
      return true
    },
    async logout() {
      const secure = process.env.NODE_ENV === 'production' || process.env.FIGMA_PUBLIC_URL?.startsWith('https://') === true
      ;(await cookies()).set(cookieName, '', {
        httpOnly: true, secure, sameSite: secure ? 'none' : 'lax',
        partitioned: secure, path: '/', maxAge: 0,
      })
    },
  }
}

export const appAuth = createAppAuth('users')
