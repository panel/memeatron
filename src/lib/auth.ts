import { env } from '$env/dynamic/private';

export function validateToken(request: Request): boolean {
	const header = request.headers.get('Authorization') ?? '';
	const token = header.startsWith('Bearer ') ? header.slice(7) : '';
	return token.length > 0 && token === env.UPLOAD_TOKEN;
}
