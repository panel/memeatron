import { error } from '@sveltejs/kit';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { validateToken } from '$lib/auth';
import { r2, BUCKET } from '$lib/r2';
import { readRegistry, removeImage } from '$lib/registry';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = async ({ request, params }) => {
	if (!validateToken(request)) {
		error(401, 'Unauthorized');
	}

	const registry = await readRegistry();
	const record = registry.images.find((img) => img.id === params.id);

	if (!record) {
		error(404, 'Image not found');
	}

	await r2.send(
		new DeleteObjectCommand({
			Bucket: BUCKET,
			Key: `images/${record.filename}`
		})
	);

	await removeImage(params.id);

	return new Response(null, { status: 204 });
};
