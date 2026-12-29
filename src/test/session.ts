/** The part of a Supabase Auth account that the application reads. */
interface TestAccount {
  id: string;
  email?: string;
  email_confirmed_at?: string;
  user_metadata?: Record<string, unknown>;
}

let currentUser: TestAccount | null = null;

/** The only place where tests decide who is signed in. */
export function signInAs(account: TestAccount) {
  currentUser = account;
}

export function signOut() {
  currentUser = null;
}

export function getTestSession() {
  return { data: { user: currentUser }, error: null };
}
