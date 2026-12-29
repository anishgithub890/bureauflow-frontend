const TIMEOUT_MS = 10 * 60_000; // the address expires after ten minutes

/**
 * Sends a file straight to the storage. `fetch` cannot report progress, so this uses XMLHttpRequest.
 * Whoever has the address can use it, so it never appears in an error.
 */
export function putFile(url: string, file: File, onProgress: (share: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const fail = () => reject(new Error("The file could not be sent"));
    request.upload.addEventListener("progress", ({ loaded, total }) => onProgress(total > 0 ? loaded / total : 0));
    request.addEventListener("load", () => (request.status >= 200 && request.status < 300 ? resolve() : fail()));
    for (const event of ["error", "timeout", "abort"] as const) request.addEventListener(event, fail);
    request.open("PUT", url);
    request.timeout = TIMEOUT_MS;
    request.send(file);
  });
}
