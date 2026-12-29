let currentUserId: string | null = null;

/** The only place where tests decide who is signed in. */
export function signInAs(user: { id: string }) {
  currentUserId = user.id;
}

export function signOut() {
  currentUserId = null;
}

export function getTestSession() {
  return { data: { user: currentUserId ? { id: currentUserId } : null }, error: null };
}
