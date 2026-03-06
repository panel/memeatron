export interface ImageRecord {
	id: string;
	filename: string;
	originalName: string;
	uploadedBy: string;
	uploadedAt: string;
	size: number;
	mimeType: string;
	url: string;
}

export interface ImageRegistry {
	images: ImageRecord[];
}
