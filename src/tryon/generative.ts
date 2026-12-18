// Adapter for a future photorealistic (diffusion-based) try-on provider.
// DISABLED: no free, keyless, reliable runtime exists for this prototype, and
// MIRRA never sends photos to third-party endpoints. Nothing in the UI calls
// this unless a provider is registered AND enabled by a developer.

export interface GenerativeTryOnRequest {
  person: Blob;
  garment: Blob;
  category: 'upper' | 'lower' | 'dress';
}

export interface GenerativeTryOnProvider {
  id: string;
  label: string;
  /** Must be true only for providers that run locally or that users explicitly opt in to. */
  enabled: boolean;
  /** Plain-language statement of where images go. Shown to users before any request. */
  dataHandling: string;
  generate(req: GenerativeTryOnRequest, signal?: AbortSignal): Promise<Blob>;
}

const providers: GenerativeTryOnProvider[] = [];

export function registerGenerativeProvider(p: GenerativeTryOnProvider) { providers.push(p); }
export function activeGenerativeProvider(): GenerativeTryOnProvider | null {
  return providers.find((p) => p.enabled) ?? null;
}
