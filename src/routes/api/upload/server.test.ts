import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('$lib/auth', () => ({ validateToken: vi.fn() }));
vi.mock('$lib/r2', () => ({
	r2: { send: vi.fn() },
	BUCKET: 'test-bucket',
	PUBLIC_BASE_URL: 'https://test.r2.dev'
}));
vi.mock('$lib/registry', () => ({ appendImage: vi.fn() }));
vi.mock('ulid', () => ({ ulid: () => '01TESTULID0000000000000000' }));

const { validateToken } = await import('$lib/auth');
const { r2 } = await import('$lib/r2');
const { appendImage } = await import('$lib/registry');
const { POST } = await import('./+server');

const mockValidateToken = vi.mocked(validateToken);
const mockSend = vi.mocked(r2.send);
const mockAppendImage = vi.mocked(appendImage);

const makeFile = (name = 'photo.jpg', type = 'image/jpeg', size = 1024) => {
	const content = new Uint8Array(size);
	return new File([content], name, { type });
};

const makeEvent = (file?: File, uploadedBy?: string, authed = true) => {
	const form = new FormData();
	if (file) form.append('file', file);
	if (uploadedBy) form.append('uploadedBy', uploadedBy);

	return {
		request: new Request('http://localhost/api/upload', {
			method: 'POST',
			body: form
		}),
		params: {}
	};
};

beforeEach(() => {
	vi.clearAllMocks();
	mockValidateToken.mockReturnValue(true);
	mockSend.mockResolvedValue({} as never);
	mockAppendImage.mockResolvedValue(undefined);
});

describe('POST /api/upload', () => {
	it('returns 401 when token is invalid', async () => {
		mockValidateToken.mockReturnValue(false);
		await expect(POST(makeEvent(makeFile()) as never)).rejects.toMatchObject({ status: 401 });
	});

	it('returns 400 when no file is provided', async () => {
		await expect(POST(makeEvent() as never)).rejects.toMatchObject({ status: 400 });
	});

	it('returns 400 for an unsupported MIME type', async () => {
		const file = makeFile('doc.pdf', 'application/pdf');
		await expect(POST(makeEvent(file) as never)).rejects.toMatchObject({ status: 400 });
	});

	it('returns 400 when file exceeds 10 MB', async () => {
		const file = makeFile('big.jpg', 'image/jpeg', 11 * 1024 * 1024);
		await expect(POST(makeEvent(file) as never)).rejects.toMatchObject({ status: 400 });
	});

	it('returns 201 with an ImageRecord on success', async () => {
		const file = makeFile('funny.jpg', 'image/jpeg', 2048);
		const response = await POST(makeEvent(file, 'alice') as never);

		expect(response.status).toBe(201);
		const record = await response.json();
		expect(record).toMatchObject({
			id: '01TESTULID0000000000000000',
			filename: '01TESTULID0000000000000000.jpg',
			originalName: 'funny.jpg',
			uploadedBy: 'alice',
			mimeType: 'image/jpeg',
			size: 2048,
			url: 'https://test.r2.dev/images/01TESTULID0000000000000000.jpg'
		});
		expect(mockSend).toHaveBeenCalledOnce();
		expect(mockAppendImage).toHaveBeenCalledWith(record);
	});

	it('defaults uploadedBy to "anonymous" when not provided', async () => {
		const file = makeFile();
		const response = await POST(makeEvent(file) as never);
		const record = await response.json();
		expect(record.uploadedBy).toBe('anonymous');
	});

	it('accepts png, gif, and webp', async () => {
		for (const [name, type] of [
			['img.png', 'image/png'],
			['img.gif', 'image/gif'],
			['img.webp', 'image/webp']
		]) {
			const response = await POST(makeEvent(makeFile(name, type)) as never);
			expect(response.status).toBe(201);
		}
	});
});
