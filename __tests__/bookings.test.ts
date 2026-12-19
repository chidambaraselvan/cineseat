/** @jest-environment node */

import { prisma } from "@/lib/prisma";
import { cancelBookingForUser, listBookingsForUser } from "@/lib/bookings";

jest.mock("@/lib/prisma", () => ({
  prisma: {
    booking: { findUnique: jest.fn(), update: jest.fn(), findMany: jest.fn() },
    seat: { update: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const prismaMock = prisma as jest.Mocked<typeof prisma>;
const booking = {
  id: "booking-1",
  seatId: "seat-1",
  showtimeId: "show-1",
  userEmail: "guest@example.com",
  status: "confirmed",
  seat: { row: "C", number: 7 },
};

describe("booking data operations", () => {
  beforeEach(() => jest.resetAllMocks());

  it("returns not found for a missing booking", async () => {
    jest.mocked(prismaMock.booking.findUnique).mockResolvedValue(null);
    await expect(cancelBookingForUser("missing", "guest@example.com")).resolves.toEqual({
      ok: false,
      message: "No booking found with id missing.",
    });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("does not reveal a booking owned by someone else", async () => {
    jest.mocked(prismaMock.booking.findUnique).mockResolvedValue(booking as never);
    await expect(cancelBookingForUser("booking-1", "other@example.com")).resolves.toEqual({
      ok: false,
      message: "No booking found with id booking-1.",
    });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("treats an already-cancelled booking as successful without another mutation", async () => {
    jest.mocked(prismaMock.booking.findUnique).mockResolvedValue({
      ...booking,
      status: "cancelled",
    } as never);
    await expect(cancelBookingForUser("booking-1", "guest@example.com")).resolves.toEqual({
      ok: true,
      message: "That booking was already cancelled.",
      showtimeId: "show-1",
    });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("cancels the booking and releases its seat in one transaction", async () => {
    jest.mocked(prismaMock.booking.findUnique).mockResolvedValue(booking as never);
    jest.mocked(prismaMock.booking.update).mockResolvedValue({} as never);
    jest.mocked(prismaMock.seat.update).mockResolvedValue({} as never);
    jest.mocked(prismaMock.$transaction).mockResolvedValue([] as never);

    await expect(cancelBookingForUser("booking-1", "guest@example.com")).resolves.toEqual({
      ok: true,
      message: "Cancelled row C, seat 7. The seat is free again.",
      showtimeId: "show-1",
    });
    expect(prismaMock.booking.update).toHaveBeenCalledWith({
      where: { id: "booking-1" }, data: { status: "cancelled" },
    });
    expect(prismaMock.seat.update).toHaveBeenCalledWith({
      where: { id: "seat-1" }, data: { status: "available" },
    });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
  });

  it("lists only confirmed bookings for the requested user in reverse creation order", async () => {
    jest.mocked(prismaMock.booking.findMany).mockResolvedValue([] as never);
    await expect(listBookingsForUser("guest@example.com")).resolves.toEqual([]);
    expect(prismaMock.booking.findMany).toHaveBeenCalledWith({
      where: { userEmail: "guest@example.com", status: "confirmed" },
      include: { seat: true, showtime: true },
      orderBy: { createdAt: "desc" },
    });
  });
});
