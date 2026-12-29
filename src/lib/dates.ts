// One fixed time zone, so that the server and every browser show the same day.
const TIME_ZONE = "Asia/Dubai";
const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: TIME_ZONE });
const moment = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: TIME_ZONE });
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });

export const formatDate = (isoTime: string): string => day.format(new Date(isoTime));

export const formatTime = (isoTime: string): string => moment.format(new Date(isoTime));

/** Today as "2027-01-31", for date fields. */
export const today = (now = new Date()): string => isoDay.format(now);
