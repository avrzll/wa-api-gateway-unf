import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat.js";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import "dayjs/locale/id.js";

dayjs.extend(customParseFormat);
dayjs.extend(utc);
dayjs.extend(timezone);

dayjs.locale("id");

export const dateTime = () => {
  const now = dayjs().tz("Asia/Jakarta");

  const date = now.format("dddd, DD MMMM YYYY");
  const time = now.format("HH.mm.ss");

  return { date, time };
};