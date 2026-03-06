import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ImageRecord } from '$lib/types';

vi.mock('$lib/auth', () => ({ validateToken: vi.fn() }));
vi.mock('$lib/r2', () => ({
	r2: { send: vi.fn() },
	BUCKET: 'test-bucket',
	PUBLIC_BASE_URL: 'https://test.r2.dev'
}));
vi.mock('$lib/registry', () => ({
	readRegistry: vi.fn(),
	removeImage: vi.fn()
}));

const { validateToken } = await import('$lib/auth');
const { r2 } = await import('$lib/r2');
const { readRegistry, removeImage } = await import('$lib/registry');
const { DELETE } = await import('./+server');

const mockValidateToken = vi.mocked(validateToken);
const mockSend = vi.mocked(r2.send);
const mockReadRegistry = vi.mocked(readRegistry);
const mockRemoveImage = vi.mocked(removeImage);

const makeRecord = (id: string): ImageRecord => ({
	id,
	filename: `${id}.jpg`,
	originalName: 'photo.jpg',
	uploadedBy: 'alice',
	uploadedAt: '2024-01-01T00:00:00Z',
	size: 1024,
	mimeType: 'image/jpeg',
	url: `https://test.r2.dev/images/${id}.jpg`
});

const makeEvent = (id: string) => ({
	request: new Request(`http://localhost/api/images/${id}`, { method: 'DELETE' }),
	params: { id }
});

beforeEach(() => {
	vi.clearAllMocks();
	mockValidateToken.mockReturnValue(true);
	mockSend.mockResolvedValue({} as never);
	mockRemoveImage.mockResolvedValue(true);
});

describe('DELETE /api/images/[id]', () => {
	it('returns 401 when token is invalid', async () => {
		mockValidateToken.mockReturnValue(false);
		await expect(DELETE(makeEvent('01ABC') as never)).rejects.toMatchObject({ status: 401 });
	});

	it('returns 404 when the image is not in the registry', async () => {
		mockReadRegistry.mockResolvedValue({ images: [] });
		await expect(DELETE(makeEvent('01MISSING') as never)).rejects.toMatchObject({ status: 404 });
		expect(mockSend).not.toHaveBeenCalled();
	});

	it('deletes from R2 and registry, returns 204', async () => {
		const record = makeRecord('01ABC');
		mockReadRegistry.mockResolvedValue({ images: [record] });

		const response = await DELETE(makeEvent('01ABC') as never);

		expect(response.status).toBe(204);
		expect(mockSend).toHaveBeenCalledOnce();
		const deleteCall = mockSend.mock.calls[0][0];
		expect(deleteCall.input).toMatchObject({ Bucket: 'test-bucket', Key: 'images/01ABC.jpg' });
		expect(mockRemoveImage).toHaveBeenCalledWith('01ABC');
	});
});
