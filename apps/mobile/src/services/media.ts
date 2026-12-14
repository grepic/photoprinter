import * as ImagePicker from 'expo-image-picker';
import type { LocalImage } from './upload';

function toLocalImage(asset: ImagePicker.ImagePickerAsset): LocalImage {
  return {
    uri: asset.uri,
    mimeType: asset.mimeType ?? undefined,
    fileName: asset.fileName ?? undefined,
  };
}

/** Opens the camera. Returns null when the user cancels. */
export async function takePhoto(): Promise<LocalImage | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Camera access is needed to take a photo. You can allow it in Settings.');
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.9,
  });
  if (result.canceled || result.assets.length === 0) {
    return null;
  }
  return toLocalImage(result.assets[0]);
}

/** Opens the photo library. Returns an empty array when the user cancels. */
export async function pickFromLibrary(options: { limit: number }): Promise<LocalImage[]> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Photo library access is needed to choose a photo. You can allow it in Settings.');
  }
  const multiple = options.limit > 1;
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    allowsMultipleSelection: multiple,
    selectionLimit: multiple ? options.limit : 1,
    // iOS: hand over JPEG instead of HEIC, which the server cannot read.
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  if (result.canceled) {
    return [];
  }
  return result.assets.slice(0, options.limit).map(toLocalImage);
}
