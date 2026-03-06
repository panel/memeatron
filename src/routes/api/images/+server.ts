import { json, error } from '@sveltejs/kit';
import { validateToken } from '$lib/auth';
import { readRegistry } from '$lib/registry';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ request }) => {
	if (!validateToken(request)) {
		error(401, 'Unauthorized');
	}

	const registry = await readRegistry();
	return json(registry);
};
