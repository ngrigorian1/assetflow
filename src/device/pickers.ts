// The phone's own camera, photo library and file picker.
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import type { Context } from '@/logic/capture';

export const PICKER_ERRORS = {
  cameraBlocked: 'AssetFlow cannot use the camera. Allow it in Settings, or choose a photo.',
  noCamera: "The camera isn't available. Choose from your photos or files instead.",
  failed: "That didn't work. Try again or pick something else.",
};

export class CameraError extends Error {}

const fromImage = (asset: ImagePicker.ImagePickerAsset): Context => ({
  uri: asset.uri,
  kind: 'photo',
  name: asset.fileName ?? 'photo.jpg',
  mimeType: asset.mimeType ?? 'image/jpeg',
});

export async function takePhoto(): Promise<Context[]> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) throw new CameraError(PICKER_ERRORS.cameraBlocked);
  try {
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 });
    return result.canceled ? [] : result.assets.map(fromImage);
  } catch {
    // The iOS simulator has no camera.
    throw new CameraError(PICKER_ERRORS.noCamera);
  }
}

export async function choosePhotos(limit: number): Promise<Context[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.6,
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
  });
  return result.canceled ? [] : result.assets.map(fromImage);
}

export async function chooseFile(): Promise<Context[]> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/pdf',
      'image/*',
      'text/plain',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return [];
  return result.assets.map((asset) => ({
    uri: asset.uri,
    kind: 'file',
    name: asset.name,
    mimeType: asset.mimeType ?? 'application/pdf',
  }));
}
