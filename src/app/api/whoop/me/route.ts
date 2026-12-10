import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const token = request.cookies.get('whoop_token')?.value
  if (!token) return NextResponse.json({ connected: false })

  try {
    const res = await fetch('https://api.prod.whoop.com/developer/v1/user/profile/basic', {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) return NextResponse.json({ connected: false })
    const data = await res.json()
    return NextResponse.json({ connected: true, email: data.email, firstName: data.first_name })
  } catch {
    return NextResponse.json({ connected: false })
  }
}

export async function DELETE() {
  const response = NextResponse.json({ disconnected: true })
  response.cookies.delete('whoop_token')
  response.cookies.delete('whoop_refresh')
  return response
}
