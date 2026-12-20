// Test unitaire : bascule automatique du prochain événement.
import { register } from "node:module";
import { pathToFileURL } from "node:url";
const mod = await import(pathToFileURL(process.cwd() + "/src/lib/upcoming-event.ts").href);
const { getNextUpcomingEvent, getUpcomingEvents, getEventEndTimestamp, getEventStartTimestamp, formatRelativeCountdownBadge } = mod;

let failures = 0;
function check(name, cond, detail = "") {
  console.log((cond ? "PASS" : "FAIL") + " · " + name + (detail ? " · " + detail : ""));
  if (!cond) failures++;
}

const A = { id: "A", title: "Événement A", date: "2027-01-23", startTime: "09:00", endTime: "15:00", status: "upcoming" };
const B = { id: "B", title: "Événement B", date: "2027-02-13", startTime: "14:30", endTime: "18:00", status: "upcoming" };
const C = { id: "C", title: "Événement C annulé", date: "2027-01-30", startTime: "10:00", endTime: "12:00", status: "cancelled" };
const D = { id: "D", title: "Événement D brouillon", date: "2027-01-25", status: "draft" };
const events = [B, C, A, D];

const endA = getEventEndTimestamp(A);
check("fin A = 2027-01-23T15:00:00Z", new Date(endA).toISOString() === "2027-01-23T15:00:00.000Z", new Date(endA).toISOString());
check("début A = 2027-01-23T09:00:00Z", new Date(getEventStartTimestamp(A)).toISOString() === "2027-01-23T09:00:00.000Z");

const before = new Date(endA - 1000);
const atEnd = new Date(endA);
const after = new Date(endA + 1000);
check("1 s avant la fin de A → A", getNextUpcomingEvent(events, before)?.id === "A", getNextUpcomingEvent(events, before)?.id);
check("exactement à la fin de A → A encore actif", getNextUpcomingEvent(events, atEnd)?.id === "A");
check("1 s après la fin de A → bascule vers B", getNextUpcomingEvent(events, after)?.id === "B", getNextUpcomingEvent(events, after)?.id);
check("annulés/brouillons exclus", getUpcomingEvents(events, before).map((e) => e.id).join(",") === "A,B");

// Événement sans heure de fin : actif jusqu'à 23:59:59 heure de Lomé
const E = { id: "E", title: "Sans heure de fin", date: "2026-12-20", status: "upcoming" };
const F = { id: "F", title: "Suivant", date: "2026-12-24", startTime: "09:00", endTime: "12:00", status: "upcoming" };
check("sans heure de fin → 23:59:59.999", new Date(getEventEndTimestamp(E)).toISOString() === "2026-12-20T23:59:59.999Z", new Date(getEventEndTimestamp(E)).toISOString());
check("20 déc 22:00 → E encore prochain", getNextUpcomingEvent([F, E], new Date("2026-12-20T22:00:00Z"))?.id === "E");
check("21 déc 00:00:01 → bascule vers F", getNextUpcomingEvent([F, E], new Date("2026-12-21T00:00:01Z"))?.id === "F");

// Multi-jours
const H = { id: "H", title: "Hackathon", date: "2027-05-15", endDate: "2027-05-16", startTime: "09:00", endTime: "16:00", status: "upcoming" };
check("multi-jours : fin le 16/05 à 16:00", new Date(getEventEndTimestamp(H)).toISOString() === "2027-05-16T16:00:00.000Z");

// Formats alternatifs
check("date française", new Date(getEventStartTimestamp({ date: "samedi 23 janvier 2027", startTime: "09:00" })).toISOString() === "2027-01-23T09:00:00.000Z");
check("date JJ/MM/AAAA", new Date(getEventStartTimestamp({ date: "23/01/2027", start_time: "9h30" })).toISOString() === "2027-01-23T09:30:00.000Z");
check("datetime ISO avec +01:00", new Date(getEventStartTimestamp({ date: "2027-01-23T10:00:00+01:00" })).toISOString() === "2027-01-23T09:00:00.000Z");

// Badges
check("badge En cours", formatRelativeCountdownBadge(A, new Date("2027-01-23T10:00:00Z")) === "En cours");
check("badge Aujourd'hui", formatRelativeCountdownBadge(A, new Date("2027-01-23T06:00:00Z")) === "Aujourd'hui");
check("badge Demain", formatRelativeCountdownBadge(A, new Date("2027-01-22T20:00:00Z")) === "Demain");
check("badge Dans 4 jours", formatRelativeCountdownBadge(A, new Date("2027-01-19T20:00:00Z")) === "Dans 4 jours", formatRelativeCountdownBadge(A, new Date("2027-01-19T20:00:00Z")));

check("aucun événement à venir → null", getNextUpcomingEvent(events, new Date("2028-01-01T00:00:00Z")) === null);

console.log(failures ? `\n${failures} échec(s)` : "\nTous les tests passent");
process.exit(failures ? 1 : 0);
