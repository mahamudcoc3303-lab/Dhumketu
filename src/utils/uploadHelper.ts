export function stripDataUrlPrefix(dataUrl: string): string {
  const raw = String(dataUrl || '');
  const idx = raw.indexOf(',');
  return idx >= 0 ? raw.slice(idx + 1) : raw;
}

export interface UploadPayloadInput {
  folderId?: string;
  title: string;
  mime?: string;
  data: string;
  logo?: string;
}

export function buildUploadPayload(
  token: string,
  input: UploadPayloadInput,
  includeLogo = true
): Record<string, string> {
  const payload: Record<string, string> = {
    action: 'uploadFile',
    token: token || '',
    folderId: input.folderId || '',
    title: input.title,
    mime: input.mime || 'application/octet-stream',
    data: input.data
  };
  if (includeLogo && input.logo) {
    payload.logo = input.logo;
  }
  return payload;
}

export async function executeUploadWithFallback<T>(
  payload: UploadPayloadInput,
  token: string,
  sendXhr: (bodyStr: string) => Promise<T>,
  sendFetch: (bodyStr: string) => Promise<T>
): Promise<T> {
  const primaryBody = JSON.stringify(buildUploadPayload(token, payload, true));
  try {
    return await sendXhr(primaryBody);
  } catch (xhrErr: any) {
    if (xhrErr && xhrErr.isServerBusinessError) {
      throw xhrErr;
    }
    try {
      return await sendFetch(primaryBody);
    } catch (fetchErr: any) {
      if (fetchErr && fetchErr.isServerBusinessError) {
        throw fetchErr;
      }
      if (payload.logo) {
        const bodyWithoutLogo = JSON.stringify(buildUploadPayload(token, payload, false));
        return await sendFetch(bodyWithoutLogo);
      }
      throw fetchErr;
    }
  }
}
