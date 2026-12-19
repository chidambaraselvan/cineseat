import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SeatMap } from "@/components/seat-map";
import type { SeatData } from "@/components/seat-map";

const seats: SeatData[] = [
  { id: "b-2", row: "B", number: 2, status: "available" },
  { id: "a-2", row: "A", number: 2, status: "available" },
  { id: "a-1", row: "A", number: 1, status: "available" },
  { id: "a-3", row: "A", number: 3, status: "booked" },
];

describe("SeatMap", () => {
  it("sorts rows and seats and does not allow booking before selection", () => {
    render(<SeatMap seats={seats} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons.slice(0, 4).map((button) => button.getAttribute("aria-label"))).toEqual([
      "Row A, Seat 1, available",
      "Row A, Seat 2, available",
      "Row A, Seat 3, booked",
      "Row B, Seat 2, available",
    ]);
    expect(screen.getByRole("button", { name: "Book selected seat" })).toBeDisabled();
  });

  it("announces the selection and retains it when booking fails", async () => {
    const onBook = jest.fn().mockResolvedValue({ ok: false, message: "Seat just taken." });
    render(<SeatMap seats={seats} onBook={onBook} />);

    fireEvent.click(screen.getByRole("button", { name: "Row A, Seat 1, available" }));
    expect(screen.getByRole("status")).toHaveTextContent("Selected row A, seat 1.");
    const bookButton = screen.getByRole("button", { name: "Book row A, seat 1" });
    fireEvent.click(bookButton);

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Seat just taken."));
    expect(onBook).toHaveBeenCalledWith("a-1");
    expect(screen.getByRole("button", { name: "Book row A, seat 1" })).toBeInTheDocument();
  });

  it("clears the selection after a successful booking", async () => {
    const onBook = jest.fn().mockResolvedValue({ ok: true, message: "Booking confirmed." });
    render(<SeatMap seats={seats} onBook={onBook} />);

    fireEvent.click(screen.getByRole("button", { name: "Row B, Seat 2, available" }));
    fireEvent.click(screen.getByRole("button", { name: "Book row B, seat 2" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Booking confirmed."));
    expect(screen.getByRole("button", { name: "Book selected seat" })).toBeDisabled();
  });
});
