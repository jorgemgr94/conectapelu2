import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { getSafeRedirectPath } from '@/lib/auth-redirect';
import { createClient } from '@/lib/supabase/server';
import { completeSignUp } from '@/server/sign-up';

const linkTypes: EmailOtpType[] = ['recovery', 'signup', 'email'];

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const next = getSafeRedirectPath(requestUrl.searchParams.get('next'), '/reset-password');
  const code = requestUrl.searchParams.get('code');
  const tokenHash = requestUrl.searchParams.get('token_hash');
  const type = linkTypes.find((value) => value === requestUrl.searchParams.get('type'));
  const supabase = await createClient();

  let error: Error | null = null;

  if (code) {
    const result = await supabase.auth.exchangeCodeForSession(code);
    error = result.error;
  } else if (tokenHash && type) {
    const result = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    error = result.error;
  } else {
    error = new Error('Missing link credentials');
  }

  if (!error) {
    // Only a new account lacks a profile here. For anyone else this changes nothing.
    await completeSignUp();
    return NextResponse.redirect(new URL(next, requestUrl.origin));
  }

  const isPasswordLink = next === '/reset-password';
  return NextResponse.redirect(
    new URL(
      isPasswordLink ? '/forgot-password?error=invalid_link' : '/login?error=invalid_link',
      requestUrl.origin,
    ),
  );
}
