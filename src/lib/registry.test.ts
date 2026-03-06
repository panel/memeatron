import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ImageRecord } from './types';

const mockSend = vi.fn();

vi.mock('./r2', () => ({
	r2: { send: mockSend },
	BUCKET: 'test-bucket',
	PUBLIC_BASE_URL: 'https://test.r2.dev'
}));

const { readRegistry, appendImage, removeImage } = await import('./registry');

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

const mockBody = (data: unknown) => ({
	Body: { transformToString: () => JSON.stringify(data) }
});

beforeEach(() => {
	mockSend.mockReset();
});

describe('readRegistry', () => {
	it('returns the parsed registry from R2', async () => {
		const record = makeRecord('01ABC');
		mockSend.mockResolvedValue(mockBody({ images: [record] }));

		const result = await readRegistry();
		expect(result.images).toHaveLength(1);
		expect(result.images[0].id).toBe('01ABC');
	});

	it('returns an empty registry when the file does not exist (NoSuchKey)', async () => {
		mockSend.mockRejectedValue({ Code: 'NoSuchKey' });

		const result = await readRegistry();
		expect(result).toEqual({ images: [] });
	});

	it('returns an empty registry when the file does not exist (NotFound)', async () => {
		mockSend.mockRejectedValue({ name: 'NotFound' });

		const result = await readRegistry();
		expect(result).toEqual({ images: [] });
	});

	it('rethrows unexpected errors', async () => {
		mockSend.mockRejectedValue(new Error('network failure'));

		await expect(readRegistry()).rejects.toThrow('network failure');
	});
});

describe('appendImage', () => {
	it('adds the record to the registry and writes it back', async () => {
		mockSend
			.mockResolvedValueOnce(mockBody({ images: [] })) // read
			.mockResolvedValueOnce({}); // write

		await appendImage(makeRecord('01NEW'));

		expect(mockSend).toHaveBeenCalledTimes(2);
		const writeCall = mockSend.mock.calls[1][0];
		const written = JSON.parse(writeCall.input.Body);
		expect(written.images).toHaveLength(1);
		expect(written.images[0].id).toBe('01NEW');
	});

	it('appends to existing images', async () => {
		mockSend
			.mockResolvedValueOnce(mockBody({ images: [makeRecord('01OLD')] }))
			.mockResolvedValueOnce({});

		await appendImage(makeRecord('02NEW'));

		const writeCall = mockSend.mock.calls[1][0];
		const written = JSON.parse(writeCall.input.Body);
		expect(written.images).toHaveLength(2);
		expect(written.images.map((i: ImageRecord) => i.id)).toEqual(['01OLD', '02NEW']);
	});
});

describe('removeImage', () => {
	it('removes the matching record and returns true', async () => {
		mockSend
			.mockResolvedValueOnce(mockBody({ images: [makeRecord('01ABC'), makeRecord('02DEF')] }))
			.mockResolvedValueOnce({});

		const result = await removeImage('01ABC');

		expect(result).toBe(true);
		const writeCall = mockSend.mock.calls[1][0];
		const written = JSON.parse(writeCall.input.Body);
		expect(written.images).toHaveLength(1);
		expect(written.images[0].id).toBe('02DEF');
	});

	it('returns false and does not write if id is not found', async () => {
		mockSend.mockResolvedValueOnce(mockBody({ images: [makeRecord('01ABC')] }));

		const result = await removeImage('99ZZZ');

		expect(result).toBe(false);
		expect(mockSend).toHaveBeenCalledTimes(1);
	});
});
