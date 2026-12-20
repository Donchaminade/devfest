import { SEED_EVENTS } from "@/lib/seed-data";

function formatIcsDate(date: string, time: string): string {
  const cleanDate = date.replace(/-/g, "");
  const cleanTime = time.replace(/:/g, "") + "00";
  return `${cleanDate}T${cleanTime}Z`;
}

export async function GET() {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GDG Lome//DevFest & Agenda//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:GDG Lomé · Agenda Officiel",
    "X-WR-TIMEZONE:Africa/Lome",
  ];

  for (const evt of SEED_EVENTS) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${evt.id}@gdglome.org`,
      `DTSTART:${formatIcsDate(evt.date, evt.startTime)}`,
      `DTEND:${formatIcsDate(evt.endDate || evt.date, evt.endTime)}`,
      `SUMMARY:${evt.title.replace(/,/g, "\\,")}`,
      `DESCRIPTION:${evt.description.replace(/\n/g, " ").replace(/,/g, "\\,")}`,
      `LOCATION:${evt.venue.replace(/,/g, "\\,")}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");

  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="gdg-lome-agenda.ics"',
    },
  });
}
