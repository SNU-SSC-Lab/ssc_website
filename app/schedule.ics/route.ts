import scheduleData from "@/data/schedule.json";
import { toIcs, validateSchedule } from "@/lib/schedule.mjs";

// Built once from data/schedule.json; the automation server commits a new file when events change.
export const dynamic = "force-static";

export function GET() {
  return new Response(toIcs(validateSchedule(scheduleData)), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="snu-semicon.ics"',
    },
  });
}
