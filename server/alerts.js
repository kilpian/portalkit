// Small building blocks for security alerts (pure, so tests/alerts.test.js covers them).

// Counts events per key inside a sliding window; returns the count including this one.
export function slidingCounter(windowMs) {
  const seen = new Map()
  let calls = 0
  return function count(key, now = Date.now()) {
    const recent = (seen.get(key) || []).filter(t => now - t < windowMs)
    recent.push(now)
    seen.set(key, recent)
    // Occasionally drop keys whose events have all aged out, so memory stays bounded.
    if (++calls % 1000 === 0) for (const [k, ts] of seen) if (!ts.some(t => now - t < windowMs)) seen.delete(k)
    return recent.length
  }
}

// At most one send per type per interval. Alerts held back in between are counted
// and reported in the next email for that type, so nothing is silently lost.
export function createThrottle(intervalMs, send) {
  const lastSent = new Map()
  const held = new Map()
  return async function alert(type, subject, rows, note, now = Date.now()) {
    if (now - (lastSent.get(type) ?? -Infinity) < intervalMs) {
      held.set(type, (held.get(type) || 0) + 1)
      return false
    }
    const skipped = held.get(type) || 0
    held.set(type, 0)
    lastSent.set(type, now)
    await send(subject, skipped ? { ...rows, 'Also since the last alert': `${skipped} more (throttled)` } : rows, note)
    return true
  }
}
