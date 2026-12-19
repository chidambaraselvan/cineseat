import { isSeatStatus, SEAT_STATUSES, toSeatStatus } from "@/lib/seat-status";

describe("seat status helpers", () => {
  it.each(SEAT_STATUSES)("accepts valid status %s", (status) => {
    expect(isSeatStatus(status)).toBe(true);
    expect(toSeatStatus(status)).toBe(status);
  });

  it.each([undefined, null, 0, {}, "reserved", "AVAILABLE"]) (
    "rejects and safely defaults invalid status %j",
    (value) => {
      expect(isSeatStatus(value)).toBe(false);
      expect(toSeatStatus(value)).toBe("available");
    },
  );
});
