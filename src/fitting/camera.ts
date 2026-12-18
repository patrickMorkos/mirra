// Camera helpers. Video only (never audio), only after a user gesture, and
// every track is stopped when the caller is done.

export type Facing = 'user' | 'environment';

export function cameraSupport(): string | null {
  if (!window.isSecureContext) return 'The camera only works on a secure (https) page. Open MIRRA from its https address.';
  if (!navigator.mediaDevices?.getUserMedia) return 'This browser doesn’t support camera access. Use photo upload instead.';
  return null;
}

export async function openCamera(facing: Facing, ideal = { width: 1280, height: 960 }): Promise<MediaStream> {
  const err = cameraSupport();
  if (err) throw new Error(err);
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: ideal.width }, height: { ideal: ideal.height } } });
  } catch (e) {
    throw new Error(cameraErrorMessage(e));
  }
}

export function cameraErrorMessage(e: unknown): string {
  const name = (e as DOMException)?.name;
  switch (name) {
    case 'NotAllowedError': case 'SecurityError':
      return 'Camera permission was denied. Allow camera access for this site in your browser settings, or upload a photo instead.';
    case 'NotFoundError': case 'OverconstrainedError':
      return 'No suitable camera was found on this device. You can upload a photo instead.';
    case 'NotReadableError': case 'AbortError':
      return 'The camera is in use by another app or couldn’t be started. Close other apps using it and try again.';
    default:
      return (e as Error)?.message || 'The camera couldn’t be started.';
  }
}

export function stopStream(s: MediaStream | null | undefined) {
  s?.getTracks().forEach((t) => t.stop());
}

export async function hasMultipleCameras() {
  try {
    const d = await navigator.mediaDevices.enumerateDevices();
    return d.filter((x) => x.kind === 'videoinput').length > 1;
  } catch { return false; }
}

export function attach(video: HTMLVideoElement, stream: MediaStream) {
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.srcObject = stream;
  return video.play();
}
