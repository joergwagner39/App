import { NextResponse } from 'next/server'

export async function GET() {
  const clientId = process.env.WHOOP_CLIENT_ID
  if (!clientId) return NextResponse.json({ error: 'WHOOP_CLIENT_ID not set' }, { status: 500 })

  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/whoop/callback`
  const scopes = [
    'read:recovery',
    'read:cycles',
    'read:workout',
    'read:sleep',
    'read:profile',
    'read:body_measurement',
    'offline',
  ].join(' ')

  const state = Math.random().toString(36).slice(2, 10) // 8 chars as required

  const url = new URL('https://api.prod.whoop.com/oauth/oauth2/auth')
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('scope', scopes)
  url.searchParams.set('state', state)

  return NextResponse.redirect(url.toString())
}
