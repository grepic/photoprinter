// Phones never use the offline demo preview (see compose.web.ts).
import type { EditorState } from '@snapprint/shared';
export async function composePreview(
  _state: EditorState,
  sourceUri: string,
  _assetUri?: (templateId: string) => string | undefined,
  _sourceOf?: (imageKey: string) => string | undefined,
): Promise<{ image: string; width: number; height: number }> {
  return { image: sourceUri, width: 0, height: 0 };
}
