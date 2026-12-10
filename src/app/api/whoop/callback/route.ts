import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  if (!code) {
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/?whoop_error=no_code`)
  }

  const clientId = process.env.WHOOP_CLIENT_ID!
  const clientSecret = process.env.WHOOP_CLIENT_SECRET!
  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/whoop/callback`

  try {
    const res = await fetch('https://api.prod.whoop.com/oauth/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
      }),
    })

    if (!res.ok) {
      const err = await res.text()
      console.error('Whoop token exchange failed:', res.status, err)
      return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/?whoop_error=token_failed`)
    }

    const data = await res.json()
    const accessToken: string = data.access_token
    const refreshToken: string = data.refresh_token ?? ''

    const response = NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/?whoop_connected=1`)
    response.cookies.set('whoop_token', accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
    })
    if (refreshToken) {
      response.cookies.set('whoop_refresh', refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 90,
        path: '/',
      })
    }
    return response
  } catch (e) {
    console.error('Whoop OAuth callback error:', e)
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/?whoop_error=exception`)
  }
}
