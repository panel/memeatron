import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('$lib/auth', () => ({ validateToken: vi.fn() }));
vi.mock('$lib/registry', () => ({ readRegistry: vi.fn() }));

const { validateToken } = await import('$lib/auth');
const { readRegistry } = await import('$lib/registry');
const { GET } = await import('./+server');

const mockValidateToken = vi.mocked(validateToken);
const mockReadRegistry = vi.mocked(readRegistry);

const makeEvent = (token?: string) => ({
	request: new Request('http://localhost/api/images', {
		headers: token ? { Authorization: `Bearer ${token}` } : {}
	}),
	params: {}
});

beforeEach(() => {
	vi.clearAllMocks();
});

describe('GET /api/images', () => {
	it('returns 401 when token is invalid', async () => {
		mockValidateToken.mockReturnValue(false);

		await expect(GET(makeEvent() as never)).rejects.toMatchObject({ status: 401 });
		expect(mockReadRegistry).not.toHaveBeenCalled();
	});

	it('returns the registry as JSON', async () => {
		mockValidateToken.mockReturnValue(true);
		mockReadRegistry.mockResolvedValue({ images: [] });

		const response = await GET(makeEvent('secret') as never);
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ images: [] });
	});
});
