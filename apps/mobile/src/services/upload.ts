import type { UploadImageResponse } from '@snapprint/shared';
import { API_URL } from '../config/env';
import { ApiError, messageFromBody, refreshAccessToken } from './api';
import { getAccessToken } from './tokens';
import { demoAdapter, demoUpload } from 'snapprint-demo';

export interface LocalImage {
  uri: string;
  mimeType?: string;
  fileName?: string;
}

function extensionFor(mimeType: string): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  if (mimeType === 'image/heic' || mimeType === 'image/heif') return 'heic';
  return 'jpg';
}

function send(image: LocalImage, token: string | null): Promise<Response> {
  const type = image.mimeType ?? 'image/jpeg';
  const name = image.fileName ?? `photo.${extensionFor(type)}`;
  const form = new FormData();
  // React Native's FormData accepts a { uri, name, type } file descriptor.
  form.append('file', { uri: image.uri, name, type } as unknown as Blob);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetch(`${API_URL}/images/upload`, { method: 'POST', headers, body: form });
}

/** Uploads a local photo (multipart field `file`); refreshes the session once on 401. */
export async function uploadImage(image: LocalImage): Promise<UploadImageResponse> {
  if (demoAdapter) return (await demoUpload(image.uri)) as UploadImageResponse;
  let response = await send(image, await getAccessToken());
  if (response.status === 401) {
    response = await send(image, await refreshAccessToken());
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, messageFromBody(body) ?? '');
  }
  return body as UploadImageResponse;
}
