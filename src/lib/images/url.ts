export function isGoogleFormsImageUrl(src: string): boolean {
  try {
    const url = new URL(src);
    return (
      url.protocol === "https:" &&
      (url.hostname === "docs.google.com" ||
        url.hostname.endsWith(".googleusercontent.com")) &&
      /\/(?:rd-)?forms-images-rt\//.test(url.pathname)
    );
  } catch {
    return false;
  }
}

export function getImageSrc(src: string): string {
  return isGoogleFormsImageUrl(src)
    ? `/api/images/google-form?url=${encodeURIComponent(src)}`
    : src;
}
