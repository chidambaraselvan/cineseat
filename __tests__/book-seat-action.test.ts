/** @jest-environment node */

import { auth } from "@/auth";
import { bookSeat } from "@/app/actions/book-seat";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

jest.mock("@/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    seat: { findUnique: jest.fn(), update: jest.fn() },
    booking: { create: jest.fn() },
    $transaction: jest.fn(),
  },
}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

const authMock = auth as jest.Mock;
const prismaMock = prisma as jest.Mocked<typeof prisma>;
const revalidateMock = revalidatePath as jest.Mock;

describe("bookSeat action", () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("rejects unauthenticated users before querying a seat", async () => {
    authMock.mockResolvedValue(null);

    await expect(bookSeat("seat-1")).resolves.toEqual({
      ok: false,
      message: "Sign in before booking a seat.",
    });
    expect(prismaMock.seat.findUnique).not.toHaveBeenCalled();
  });

  it.each(["", " "]) ("rejects invalid seat id %j", async (seatId) => {
    authMock.mockResolvedValue({ user: { email: "guest@example.com" } });

    await expect(bookSeat(seatId)).resolves.toEqual({
      ok: false,
      message: "A valid seat id is required.",
    });
    expect(prismaMock.seat.findUnique).not.toHaveBeenCalled();
  });

  it("returns a negative result when the seat does not exist", async () => {
    authMock.mockResolvedValue({ user: { email: "guest@example.com" } });
    jest.mocked(prismaMock.seat.findUnique).mockResolvedValue(null);

    await expect(bookSeat("missing")).resolves.toEqual({
      ok: false,
      message: "That seat no longer exists.",
    });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("does not book a seat that is no longer available", async () => {
    authMock.mockResolvedValue({ user: { email: "guest@example.com" } });
    jest.mocked(prismaMock.seat.findUnique).mockResolvedValue({
      id: "seat-1", row: "B", number: 2, status: "booked", showtimeId: "show-1",
    } as never);

    await expect(bookSeat("seat-1")).resolves.toEqual({
      ok: false,
      message: "Row B, seat 2 was taken a moment ago. Pick another one.",
    });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("creates the booking transactionally and invalidates the showtime page", async () => {
    authMock.mockResolvedValue({ user: { email: "guest@example.com" } });
    jest.mocked(prismaMock.seat.findUnique).mockResolvedValue({
      id: "seat-1", row: "B", number: 2, status: "available", showtimeId: "show-1",
    } as never);
    jest.mocked(prismaMock.seat.update).mockResolvedValue({} as never);
    jest.mocked(prismaMock.booking.create).mockResolvedValue({} as never);
    jest.mocked(prismaMock.$transaction).mockResolvedValue([] as never);

    await expect(bookSeat("seat-1")).resolves.toEqual({
      ok: true,
      message: "Booked row B, seat 2. Enjoy the film.",
    });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.seat.update).toHaveBeenCalledWith({
      where: { id: "seat-1" }, data: { status: "booked" },
    });
    expect(prismaMock.booking.create).toHaveBeenCalledWith({
      data: { seatId: "seat-1", showtimeId: "show-1", userEmail: "guest@example.com" },
    });
    expect(revalidateMock).toHaveBeenCalledWith("/showtimes/show-1");
  });
});
