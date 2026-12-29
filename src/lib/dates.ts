// One fixed time zone, so that the server and every browser show the same day.
const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Dubai" });

export const formatDate = (isoTime: string): string => day.format(new Date(isoTime));
