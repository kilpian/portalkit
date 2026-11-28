interface PlanUser {
  plan?: string
  trial_ends_at?: string
  stripe_subscription_id?: string | null
}

// Trial with no card on file (legacy Stripe trials have a subscription id).
export function isCardlessTrial(user: PlanUser | null): boolean {
  return user?.plan === 'trial' && !user.stripe_subscription_id
}

// Trial ended: real data stays viewable, but nothing can be created or changed.
export function isTrialReadOnly(user: PlanUser | null): boolean {
  return user?.plan === 'trial' && !!user.trial_ends_at && new Date(user.trial_ends_at) <= new Date()
}

export function isTrialActive(user: PlanUser | null): boolean {
  if (!user) return false
  // Mirrors the server allow list: a trial needs an end date in the future.
  if (user.plan !== 'trial' || !user.trial_ends_at) return false
  return new Date(user.trial_ends_at) > new Date()
}

export function isSubscribed(user: PlanUser | null): boolean {
  if (!user) return false
  return user.plan === 'active'
}

export function hasAccess(user: PlanUser | null): boolean {
  return isTrialActive(user) || isSubscribed(user)
}

export function trialDaysLeft(user: PlanUser | null): number {
  if (!user?.trial_ends_at) return 14
  const diff = new Date(user.trial_ends_at).getTime() - Date.now()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}
