import { bookSeatArgs } from "@/lib/tools/book-seat";

describe("bookSeatArgs", () => {
  it("accepts a real seat id", () => {
    expect(bookSeatArgs.safeParse({ seatId: "seat_123" }).success).toBe(true);
  });

  it.each([
    ["empty id", { seatId: "" }],
    ["missing id", {}],
    ["wrong type", { seatId: 123 }],
  ])("rejects %s", (_description, input) => {
    expect(bookSeatArgs.safeParse(input).success).toBe(false);
  });
});
