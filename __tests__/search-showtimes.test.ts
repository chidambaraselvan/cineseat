/** @jest-environment node */

import { prisma } from "@/lib/prisma";
import { searchShowtimes } from "@/lib/tools/search-showtimes";

jest.mock("@/lib/prisma", () => ({
  prisma: { showtime: { findMany: jest.fn() } },
}));

const findManyMock = prisma.showtime.findMany as jest.Mock;
const execute = searchShowtimes.execute as NonNullable<typeof searchShowtimes.execute>;

const showtimeRows = [{
  film: "Dune: Part Two",
  screen: 2,
  time: new Date("2026-12-19T21:15:00.000Z"),
  seats: [
    { id: "seat-a", row: "A", number: 1 },
    { id: "seat-b", row: "A", number: 2 },
  ],
}];

describe("searchShowtimes tool", () => {
  beforeEach(() => findManyMock.mockReset());

  it("maps matching showtimes into serializable available-seat results", async () => {
    findManyMock.mockResolvedValue(showtimeRows);

    const result = await execute({ film: "Dune" }, {} as never);

    expect(findManyMock).toHaveBeenCalledWith({
      where: { film: { contains: "Dune" } },
      include: {
        seats: {
          where: { status: "available" },
          select: { id: true, row: true, number: true },
        },
      },
      orderBy: { time: "asc" },
      take: 10,
    });
    expect(result).toEqual([{
      film: "Dune: Part Two",
      screen: 2,
      time: "2026-12-19T21:15:00.000Z",
      seatsAvailable: 2,
      availableSeats: [
        { seatId: "seat-a", row: "A", number: 1 },
        { seatId: "seat-b", row: "A", number: 2 },
      ],
    }]);
  });

  it("lists all films when no film filter is provided", async () => {
    findManyMock.mockResolvedValue([]);
    await expect(execute({}, {} as never)).resolves.toEqual([]);
    expect(findManyMock).toHaveBeenCalledWith(expect.objectContaining({ where: {} }));
  });

  it("returns an empty result when no showtime matches", async () => {
    findManyMock.mockResolvedValue([]);
    await expect(execute({ film: "Unknown title" }, {} as never)).resolves.toEqual([]);
  });

  it("propagates database failures for the API stream to report", async () => {
    findManyMock.mockRejectedValue(new Error("database unavailable"));
    await expect(execute({ film: "Dune" }, {} as never)).rejects.toThrow("database unavailable");
  });
});
