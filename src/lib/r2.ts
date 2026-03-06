import { S3Client } from '@aws-sdk/client-s3';
import { env } from '$env/dynamic/private';

function requireEnv(key: string): string {
	const value = env[key];
	if (!value) throw new Error(`Missing required environment variable: ${key}`);
	return value;
}

export const r2 = new S3Client({
	region: 'auto',
	endpoint: `https://${requireEnv('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
	credentials: {
		accessKeyId: requireEnv('R2_ACCESS_KEY_ID'),
		secretAccessKey: requireEnv('R2_SECRET_ACCESS_KEY')
	}
});

export const BUCKET = requireEnv('R2_BUCKET_NAME');
export const PUBLIC_BASE_URL = requireEnv('R2_PUBLIC_BASE_URL');
