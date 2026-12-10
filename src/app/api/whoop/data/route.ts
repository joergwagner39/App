import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const token = request.cookies.get('whoop_token')?.value
  if (!token) return NextResponse.json({ error: 'not connected' }, { status: 401 })

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }

  try {
    const [recoveryRes, sleepRes, cyclesRes, workoutsRes] = await Promise.all([
      fetch('https://api.prod.whoop.com/developer/v1/recovery?limit=30', { headers, signal: AbortSignal.timeout(8000) }),
      fetch('https://api.prod.whoop.com/developer/v1/activity/sleep?limit=30', { headers, signal: AbortSignal.timeout(8000) }),
      fetch('https://api.prod.whoop.com/developer/v1/cycle?limit=30', { headers, signal: AbortSignal.timeout(8000) }),
      fetch('https://api.prod.whoop.com/developer/v1/activity/workout?limit=20', { headers, signal: AbortSignal.timeout(8000) }),
    ])

    const [recoveryJson, sleepJson, cyclesJson, workoutsJson] = await Promise.all([
      recoveryRes.ok ? recoveryRes.json() : { records: [] },
      sleepRes.ok ? sleepRes.json() : { records: [] },
      cyclesRes.ok ? cyclesRes.json() : { records: [] },
      workoutsRes.ok ? workoutsRes.json() : { records: [] },
    ])

    return NextResponse.json({
      recovery: recoveryJson.records ?? [],
      sleep: sleepJson.records ?? [],
      cycles: cyclesJson.records ?? [],
      workouts: workoutsJson.records ?? [],
    })
  } catch (e) {
    console.error('Whoop data fetch error:', e)
    return NextResponse.json({ error: 'fetch failed' }, { status: 500 })
  }
}
