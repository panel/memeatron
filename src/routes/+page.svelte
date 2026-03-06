<script lang="ts">
	import { onMount } from 'svelte';
	import type { ImageRecord } from '$lib/types';

	let token = $state('');
	let tokenInput = $state('');
	let authError = $state('');
	let authenticated = $state(false);

	let images = $state<ImageRecord[]>([]);
	let loading = $state(false);

	let uploading = $state(false);
	let uploadError = $state('');
	let dragging = $state(false);
	let nickname = $state('');

	let pendingDelete = $state<string | null>(null);
	let copiedId = $state<string | null>(null);

	onMount(() => {
		const saved = sessionStorage.getItem('upload_token');
		nickname = localStorage.getItem('nickname') ?? '';
		if (saved) {
			token = saved;
			fetchImages();
		}
	});

	async function fetchImages() {
		loading = true;
		try {
			const res = await fetch('/api/images', {
				headers: { Authorization: `Bearer ${token}` }
			});
			if (!res.ok) throw new Error();
			const data = await res.json();
			images = [...data.images].reverse();
			authenticated = true;
		} catch {
			authenticated = false;
		} finally {
			loading = false;
		}
	}

	async function submitToken(e: Event) {
		e.preventDefault();
		authError = '';
		const t = tokenInput.trim();
		const res = await fetch('/api/images', {
			headers: { Authorization: `Bearer ${t}` }
		});
		if (res.status === 401) {
			authError = 'Invalid token. Try again.';
			return;
		}
		token = t;
		sessionStorage.setItem('upload_token', token);
		const data = await res.json();
		images = [...data.images].reverse();
		authenticated = true;
	}

	async function uploadFiles(files: FileList | File[]) {
		uploadError = '';
		uploading = true;
		try {
			for (const file of Array.from(files)) {
				const form = new FormData();
				form.append('file', file);
				form.append('uploadedBy', nickname.trim() || 'anonymous');
				const res = await fetch('/api/upload', {
					method: 'POST',
					headers: { Authorization: `Bearer ${token}` },
					body: form
				});
				if (!res.ok) {
					const err = await res.json().catch(() => ({}));
					uploadError = err.message ?? 'Upload failed';
					continue;
				}
				const record: ImageRecord = await res.json();
				images = [record, ...images];
			}
		} finally {
			uploading = false;
		}
	}

	async function deleteImage(id: string) {
		const res = await fetch(`/api/images/${id}`, {
			method: 'DELETE',
			headers: { Authorization: `Bearer ${token}` }
		});
		if (res.ok) images = images.filter((img) => img.id !== id);
		pendingDelete = null;
	}

	async function copyUrl(url: string, id: string) {
		await navigator.clipboard.writeText(url);
		copiedId = id;
		setTimeout(() => {
			copiedId = null;
		}, 2000);
	}

	function saveNickname() {
		localStorage.setItem('nickname', nickname);
	}

	function handleDrop(e: DragEvent) {
		dragging = false;
		const files = e.dataTransfer?.files;
		if (files?.length) uploadFiles(files);
	}

	function handleFileInput(e: Event) {
		const input = e.target as HTMLInputElement;
		if (input.files?.length) uploadFiles(input.files);
		input.value = '';
	}

	function relativeDate(iso: string): string {
		const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
		if (s < 60) return 'just now';
		const m = Math.floor(s / 60);
		if (m < 60) return `${m}m ago`;
		const h = Math.floor(m / 60);
		if (h < 24) return `${h}h ago`;
		return `${Math.floor(h / 24)}d ago`;
	}
</script>

{#if !authenticated}
	<!-- Token prompt -->
	<div class="flex min-h-screen items-center justify-center bg-gray-50">
		<div class="w-full max-w-sm rounded-2xl bg-white p-8 shadow-lg">
			<h1 class="mb-1 text-2xl font-bold text-gray-900">MemeHost</h1>
			<p class="mb-6 text-sm text-gray-500">Enter your access token to continue.</p>
			<form onsubmit={submitToken} class="space-y-4">
				<input
					type="password"
					bind:value={tokenInput}
					placeholder="Access token"
					class="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
					autocomplete="current-password"
					required
				/>
				{#if authError}
					<p class="text-sm text-red-600">{authError}</p>
				{/if}
				<button
					type="submit"
					class="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
				>
					Continue
				</button>
			</form>
		</div>
	</div>
{:else}
	<!-- Main app -->
	<div class="min-h-screen bg-gray-50">
		<!-- Header -->
		<header class="border-b border-gray-200 bg-white">
			<div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
				<h1 class="text-xl font-bold text-gray-900">MemeHost</h1>
				<span class="text-sm text-gray-400">{images.length} image{images.length !== 1 ? 's' : ''}</span>
			</div>
		</header>

		<main class="mx-auto max-w-6xl px-4 py-6 space-y-6">
			<!-- Upload zone -->
			<div class="rounded-xl border-2 border-dashed bg-white transition-colors
				{dragging ? 'border-indigo-400 bg-indigo-50' : 'border-gray-300'}"
				ondragover={(e) => { e.preventDefault(); dragging = true; }}
				ondragleave={() => { dragging = false; }}
				ondrop={(e) => { e.preventDefault(); handleDrop(e); }}
				role="region"
				aria-label="Upload zone"
			>
				<div class="flex flex-col items-center gap-3 px-6 py-8">
					{#if uploading}
						<div class="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600"></div>
						<p class="text-sm text-gray-500">Uploading…</p>
					{:else}
						<svg class="h-10 w-10 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
							<path stroke-linecap="round" stroke-linejoin="round" d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.338-2.32 5.25 5.25 0 0 1 1.524 10.14" />
						</svg>
						<div class="text-center">
							<label class="cursor-pointer text-sm font-medium text-indigo-600 hover:text-indigo-700">
								Browse files
								<input type="file" accept="image/*" multiple class="sr-only" onchange={handleFileInput} />
							</label>
							<span class="text-sm text-gray-500"> or drag and drop</span>
						</div>
						<p class="text-xs text-gray-400">JPEG, PNG, GIF, WebP · max 10 MB each</p>
					{/if}

					{#if uploadError}
						<p class="rounded-md bg-red-50 px-3 py-1.5 text-sm text-red-600">{uploadError}</p>
					{/if}

					<!-- Nickname -->
					<div class="flex items-center gap-2 pt-1">
						<label for="nickname" class="text-xs text-gray-500">Your name:</label>
						<input
							id="nickname"
							type="text"
							bind:value={nickname}
							onblur={saveNickname}
							placeholder="anonymous"
							maxlength="32"
							class="w-36 rounded border border-gray-200 px-2 py-1 text-xs focus:border-indigo-400 focus:outline-none"
						/>
					</div>
				</div>
			</div>

			<!-- Gallery -->
			{#if loading}
				<div class="flex justify-center py-16">
					<div class="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600"></div>
				</div>
			{:else if images.length === 0}
				<div class="py-16 text-center">
					<p class="text-gray-400">No images yet. Upload something!</p>
				</div>
			{:else}
				<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
					{#each images as img (img.id)}
						<div class="group relative overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-200 transition hover:shadow-md">
							<!-- Thumbnail -->
							<div class="aspect-square overflow-hidden bg-gray-100">
								<img
									src={img.url}
									alt={img.originalName}
									loading="lazy"
									class="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
								/>
							</div>

							<!-- Info -->
							<div class="px-3 py-2">
								<p class="truncate text-xs font-medium text-gray-800" title={img.originalName}>
									{img.originalName}
								</p>
								<p class="text-xs text-gray-400">
									{img.uploadedBy} · {relativeDate(img.uploadedAt)}
								</p>
							</div>

							<!-- Actions -->
							<div class="flex gap-1 px-3 pb-3">
								<button
									onclick={() => copyUrl(img.url, img.id)}
									class="flex-1 rounded-md px-2 py-1 text-xs font-medium transition
										{copiedId === img.id
											? 'bg-green-100 text-green-700'
											: 'bg-gray-100 text-gray-600 hover:bg-gray-200'}"
								>
									{copiedId === img.id ? 'Copied!' : 'Copy URL'}
								</button>

								{#if pendingDelete === img.id}
									<button
										onclick={() => deleteImage(img.id)}
										class="rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-700"
									>
										Delete
									</button>
									<button
										onclick={() => { pendingDelete = null; }}
										class="rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-600 hover:bg-gray-200"
									>
										Cancel
									</button>
								{:else}
									<button
										onclick={() => { pendingDelete = img.id; }}
										class="rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-400 hover:bg-red-50 hover:text-red-500"
									>
										Delete
									</button>
								{/if}
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</main>
	</div>
{/if}
