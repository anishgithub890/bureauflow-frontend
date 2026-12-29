const ENDINGS = [".pdf", ".jpg", ".jpeg", ".png"];
const LONGEST_NAME = 200;
export const MOST_BYTES = 10 * 1024 * 1024;

/** For the file dialog of the browser */
export const ACCEPTED = ENDINGS.join(",");

/** Says why a file cannot be added, or undefined if it can. The API checks the content again. */
export function checkFile({ name, size }: Readonly<{ name: string; size: number }>): string | undefined {
  if (!ENDINGS.some((ending) => name.toLowerCase().endsWith(ending)))
    return "Only PDF, JPEG and PNG files can be added.";
  if (size === 0) return "The file is empty.";
  if (size > MOST_BYTES) return "The file is larger than 10 MB.";
  if (name.length > LONGEST_NAME) return "The name is too long. Use at most 200 characters.";
  return undefined;
}
