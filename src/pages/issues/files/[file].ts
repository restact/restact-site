import type { APIRoute } from 'astro';
import { issues, original, proposals } from '../../../lib/issues';

export function getStaticPaths() {
  const files = {
    'issues.json': JSON.stringify({ items: issues }, null, 2),
    'priority.js': original,
    'balanced.js': proposals[0].source,
    'first.js': proposals[1].source,
  };
  return Object.entries(files).map(([file, content]) => ({ params: { file }, props: { content } }));
}

export const GET: APIRoute = ({ props }) => new Response(props.content);
