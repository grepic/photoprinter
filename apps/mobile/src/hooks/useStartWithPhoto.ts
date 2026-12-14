import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { errorMessage } from '../services/api';
import { LocalImage, uploadImage } from '../services/upload';
import { useEditorStore } from '../store/editor';

/** Uploads a photo and opens the editor with it. Works for guests too. */
export function useStartWithPhoto() {
  const router = useRouter();
  const startNew = useEditorStore((state) => state.startNew);
  const [uploading, setUploading] = useState(false);

  const startWith = async (getImage: () => Promise<LocalImage | null>) => {
    try {
      const image = await getImage();
      if (!image) return;
      setUploading(true);
      const uploaded = await uploadImage(image);
      startNew(uploaded.originalKey, image.uri);
      router.push('/editor');
    } catch (error) {
      Alert.alert('Could not use this photo', errorMessage(error));
    } finally {
      setUploading(false);
    }
  };

  return { startWith, uploading };
}
