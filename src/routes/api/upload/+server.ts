import { json, error } from '@sveltejs/kit';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { ulid } from 'ulid';
import { validateToken } from '$lib/auth';
import { r2, BUCKET, PUBLIC_BASE_URL } from '$lib/r2';
import { appendImage } from '$lib/registry';
import type { ImageRecord } from '$lib/types';
import type { RequestHandler } from './$types';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
const MAX_SIZE = 10 * 1024 * 1024;

export const POST: RequestHandler = async ({ request }) => {
	if (!validateToken(request)) {
		error(401, 'Unauthorized');
	}

	const form = await request.formData();
	const file = form.get('file');
	const uploadedBy = form.get('uploadedBy');

	if (!(file instanceof File)) {
		error(400, 'Missing file field');
	}

	if (!ALLOWED_TYPES.has(file.type)) {
		error(400, `Unsupported file type: ${file.type}`);
	}

	if (file.size > MAX_SIZE) {
		error(400, 'File exceeds 10 MB limit');
	}

	const id = ulid();
	const ext = file.name.split('.').pop() ?? 'bin';
	const filename = `${id}.${ext}`;
	const key = `images/${filename}`;

	await r2.send(
		new PutObjectCommand({
			Bucket: BUCKET,
			Key: key,
			Body: new Uint8Array(await file.arrayBuffer()),
			ContentType: file.type,
			ContentLength: file.size
		})
	);

	const record: ImageRecord = {
		id,
		filename,
		originalName: file.name,
		uploadedBy: typeof uploadedBy === 'string' && uploadedBy.trim() ? uploadedBy.trim() : 'anonymous',
		uploadedAt: new Date().toISOString(),
		size: file.size,
		mimeType: file.type,
		url: `${PUBLIC_BASE_URL}/${key}`
	};

	await appendImage(record);

	return json(record, { status: 201 });
};
