import type { APIRoute } from 'astro';
import { getNavGroups } from '../../lib/nav';

export const GET: APIRoute = () => {
  return new Response(JSON.stringify(getNavGroups()), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};
