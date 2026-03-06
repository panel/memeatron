import { describe, it, expect, vi } from 'vitest';

vi.mock('$env/dynamic/private', () => ({
	env: { UPLOAD_TOKEN: 'test-secret' }
}));

const { validateToken } = await import('./auth');

describe('validateToken', () => {
	it('accepts a valid Bearer token', () => {
		const req = new Request('http://localhost', {
			headers: { Authorization: 'Bearer test-secret' }
		});
		expect(validateToken(req)).toBe(true);
	});

	it('rejects a wrong token', () => {
		const req = new Request('http://localhost', {
			headers: { Authorization: 'Bearer wrong' }
		});
		expect(validateToken(req)).toBe(false);
	});

	it('rejects a missing Authorization header', () => {
		const req = new Request('http://localhost');
		expect(validateToken(req)).toBe(false);
	});

	it('rejects a header without Bearer prefix', () => {
		const req = new Request('http://localhost', {
			headers: { Authorization: 'test-secret' }
		});
		expect(validateToken(req)).toBe(false);
	});

	it('rejects an empty token after Bearer prefix', () => {
		const req = new Request('http://localhost', {
			headers: { Authorization: 'Bearer ' }
		});
		expect(validateToken(req)).toBe(false);
	});
});
