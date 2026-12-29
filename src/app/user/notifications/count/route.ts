import { getSession } from '@/server/access';
import { countUnreadNotifications } from '@/server/queries/notifications';

/** The unread count of whoever is signed in. The bell asks for it without reloading the page. */
export async function GET() {
  const session = await getSession();
  if (session.state !== 'active') return new Response(null, { status: 401 });
  return Response.json(
    { unread: await countUnreadNotifications() },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
