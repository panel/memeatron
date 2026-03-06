import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { r2, BUCKET } from './r2';
import type { ImageRecord, ImageRegistry } from './types';

const REGISTRY_KEY = '_meta/index.json';

export async function readRegistry(): Promise<ImageRegistry> {
	try {
		const response = await r2.send(
			new GetObjectCommand({ Bucket: BUCKET, Key: REGISTRY_KEY })
		);
		const text = await response.Body!.transformToString();
		return JSON.parse(text) as ImageRegistry;
	} catch (err: unknown) {
		const code = (err as { Code?: string; name?: string }).Code ?? (err as { name?: string }).name;
		if (code === 'NoSuchKey' || code === 'NotFound') {
			return { images: [] };
		}
		throw err;
	}
}

async function writeRegistry(registry: ImageRegistry): Promise<void> {
	await r2.send(
		new PutObjectCommand({
			Bucket: BUCKET,
			Key: REGISTRY_KEY,
			Body: JSON.stringify(registry, null, 2),
			ContentType: 'application/json'
		})
	);
}

export async function appendImage(record: ImageRecord): Promise<void> {
	const registry = await readRegistry();
	registry.images.push(record);
	await writeRegistry(registry);
}

export async function removeImage(id: string): Promise<boolean> {
	const registry = await readRegistry();
	const before = registry.images.length;
	registry.images = registry.images.filter((img) => img.id !== id);
	if (registry.images.length === before) return false;
	await writeRegistry(registry);
	return true;
}
