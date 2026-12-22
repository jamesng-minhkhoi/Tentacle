import { expect, test } from "bun:test";
import { channelSlots, freeSlots } from "../src/lib/slots";

const channel = { timezone: "Europe/London", schedule: [{ day: "sat" as const, times: ["09:00"], paused: false }, { day: "sun" as const, times: ["18:00", "09:00"], paused: false }, { day: "mon" as const, times: ["09:00"], paused: true }] };
const iso = (list: number[]) => list.map((t) => new Date(t).toISOString());

test("slots follow the channel's clock when summer time starts", () => {
  expect(iso(channelSlots(channel, Date.UTC(2026, 2, 28), Date.UTC(2026, 2, 30, 23)))).toEqual(["2026-03-28T09:00:00.000Z", "2026-03-29T08:00:00.000Z", "2026-03-29T17:00:00.000Z"]);
});

test("a taken slot is not free, even seconds apart", () => {
  const slots = channelSlots(channel, Date.UTC(2026, 2, 28), Date.UTC(2026, 2, 28, 23));
  expect(freeSlots(slots, [slots[0] + 5000, null])).toEqual([]);
});
