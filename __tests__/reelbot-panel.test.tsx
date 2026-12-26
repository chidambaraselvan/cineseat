import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useChat } from "ai/react";
import { ReelBotPanel } from "@/components/reelbot-panel";
import { bookSeat } from "@/app/actions/book-seat";

// Mock the SDK hook so this test never touches the network - and therefore
// never spends a Groq token. Same shape as Session 6's jest.mock("ai").
jest.mock("ai/react", () => ({ useChat: jest.fn() }));
jest.mock("@/app/actions/book-seat", () => ({ bookSeat: jest.fn() }));

const useChatMock = useChat as jest.Mock;
const bookSeatMock = bookSeat as jest.Mock;
const mockRouterRefresh = jest.fn();
const mockFetch = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRouterRefresh }),
}));

function setChat(messages: unknown[], addToolResult = jest.fn()) {
  useChatMock.mockReturnValue({
    messages,
    input: "",
    handleInputChange: jest.fn(),
    handleSubmit: jest.fn(),
    status: "ready",
    error: undefined,
    reload: jest.fn(),
    addToolResult,
  });
  return addToolResult;
}

beforeEach(() => {
  useChatMock.mockReset();
  bookSeatMock.mockReset();
  mockRouterRefresh.mockReset();
  mockFetch.mockReset();
  global.fetch = mockFetch as jest.MockedFunction<typeof fetch>;
});

describe("ReelBotPanel", () => {
  it("renders the assistant reply", () => {
    setChat([{ id: "1", role: "assistant", content: "3 showtimes found." }]);
    render(<ReelBotPanel />);
    expect(screen.getByText("3 showtimes found.")).toBeInTheDocument();
  });

  it("puts the transcript in a live region", () => {
    setChat([]);
    render(<ReelBotPanel />);
    expect(screen.getByRole("log")).toHaveAttribute("aria-live", "polite");
  });

  it("gives the chat input an accessible name", () => {
    setChat([]);
    render(<ReelBotPanel />);
    expect(screen.getByRole("textbox", { name: "Ask ReelBot a question" })).toBeInTheDocument();
  });

  it("books the confirmed seat and sends the successful result back to Reelbot", async () => {
    const result = { ok: true, message: "Booked row E, seat 5. Enjoy the film." };
    const addToolResult = setChat([{
      id: "assistant-1",
      role: "assistant",
      content: "Please confirm.",
      toolInvocations: [{
        state: "call",
        toolCallId: "tool-call-1",
        toolName: "bookSeat",
        args: { seatId: "seat_123" },
      }],
    }]);
    bookSeatMock.mockResolvedValue(result);

    render(<ReelBotPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    await waitFor(() => expect(bookSeatMock).toHaveBeenCalledWith("seat_123"));
    expect(addToolResult).toHaveBeenCalledWith({ toolCallId: "tool-call-1", result });
  });

  it("returns a failed booking result to Reelbot when the seat is no longer available", async () => {
    const result = { ok: false, message: "That seat was taken." };
    const addToolResult = setChat([{
      id: "assistant-2",
      role: "assistant",
      content: "Please confirm.",
      toolInvocations: [{
        state: "call",
        toolCallId: "tool-call-2",
        toolName: "bookSeat",
        args: { seatId: "seat_taken" },
      }],
    }]);
    bookSeatMock.mockResolvedValue(result);

    render(<ReelBotPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    await waitFor(() => expect(addToolResult).toHaveBeenCalledWith({
      toolCallId: "tool-call-2",
      result,
    }));
  });

  it("returns a safe failure to Reelbot if the booking action throws", async () => {
    const addToolResult = setChat([{
      id: "assistant-book-error",
      role: "assistant",
      content: "Please confirm.",
      toolInvocations: [{
        state: "call",
        toolCallId: "tool-call-book-error",
        toolName: "bookSeat",
        args: { seatId: "seat_123" },
      }],
    }]);
    bookSeatMock.mockRejectedValue(new Error("internal failure"));

    render(<ReelBotPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    await waitFor(() => expect(addToolResult).toHaveBeenCalledWith({
      toolCallId: "tool-call-book-error",
      result: { ok: false, message: "The booking request did not go through." },
    }));
  });

  it("refreshes the server-rendered bookings after a successful Reelbot cancellation", async () => {
    const result = { ok: true, message: "Cancelled row E, seat 5." };
    const addToolResult = setChat([{
      id: "assistant-3",
      role: "assistant",
      content: "Confirm cancellation?",
      toolInvocations: [{
        state: "call",
        toolCallId: "tool-call-3",
        toolName: "cancelBooking",
        args: { bookingId: "booking_123" },
      }],
    }]);
    mockFetch.mockResolvedValue({ ok: true, json: async () => result });

    render(<ReelBotPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(mockRouterRefresh).toHaveBeenCalledTimes(1));
    expect(mockFetch).toHaveBeenCalledWith("/api/bookings/cancel", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ bookingId: "booking_123" }),
    }));
    expect(addToolResult).toHaveBeenCalledWith({ toolCallId: "tool-call-3", result });
  });

  it("does not refresh the bookings UI when cancellation fails", async () => {
    const result = { ok: false, message: "No booking found." };
    setChat([{
      id: "assistant-4",
      role: "assistant",
      content: "Confirm cancellation?",
      toolInvocations: [{
        state: "call",
        toolCallId: "tool-call-4",
        toolName: "cancelBooking",
        args: { bookingId: "missing" },
      }],
    }]);
    mockFetch.mockResolvedValue({ ok: true, json: async () => result });

    render(<ReelBotPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(mockFetch).toHaveBeenCalled());
    expect(mockRouterRefresh).not.toHaveBeenCalled();
  });

  it("returns a safe failure when the cancellation request throws", async () => {
    const addToolResult = setChat([{
      id: "assistant-cancel-error",
      role: "assistant",
      content: "Confirm cancellation?",
      toolInvocations: [{
        state: "call",
        toolCallId: "tool-call-cancel-error",
        toolName: "cancelBooking",
        args: { bookingId: "booking_123" },
      }],
    }]);
    mockFetch.mockRejectedValue(new Error("network failure"));

    render(<ReelBotPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(addToolResult).toHaveBeenCalledWith({
      toolCallId: "tool-call-cancel-error",
      result: { ok: false, message: "The cancellation request did not go through." },
    }));
    expect(mockRouterRefresh).not.toHaveBeenCalled();
  });

  it("returns a decline result without sending a cancellation request", () => {
    const addToolResult = setChat([{
      id: "assistant-cancel-decline",
      role: "assistant",
      content: "Confirm cancellation?",
      toolInvocations: [{
        state: "call",
        toolCallId: "tool-call-cancel-decline",
        toolName: "cancelBooking",
        args: { bookingId: "booking_123" },
      }],
    }]);

    render(<ReelBotPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Keep booking" }));

    expect(mockFetch).not.toHaveBeenCalled();
    expect(addToolResult).toHaveBeenCalledWith({
      toolCallId: "tool-call-cancel-decline",
      result: { ok: false, message: "The customer declined. The booking is unchanged." },
    });
  });

  it("returns a decline result without invoking the booking action", () => {
    const addToolResult = setChat([{
      id: "assistant-book-decline",
      role: "assistant",
      content: "Confirm booking?",
      toolInvocations: [{
        state: "call",
        toolCallId: "tool-call-book-decline",
        toolName: "bookSeat",
        args: { seatId: "seat_123" },
      }],
    }]);

    render(<ReelBotPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Don’t book" }));

    expect(bookSeatMock).not.toHaveBeenCalled();
    expect(addToolResult).toHaveBeenCalledWith({
      toolCallId: "tool-call-book-decline",
      result: { ok: false, message: "The customer declined. No seat was booked." },
    });
  });

  it("shows an error and retry control when the chat request fails", () => {
    const reload = jest.fn();
    useChatMock.mockReturnValue({
      messages: [], input: "", handleInputChange: jest.fn(), handleSubmit: jest.fn(),
      status: "error", error: new Error("stream failed"), reload, addToolResult: jest.fn(),
    });

    render(<ReelBotPanel />);
    expect(screen.getByRole("alert")).toHaveTextContent("ReelBot stopped mid-answer");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("shows typing status and disables sending while a response is streaming", () => {
    useChatMock.mockReturnValue({
      messages: [], input: "hello", handleInputChange: jest.fn(), handleSubmit: jest.fn(),
      status: "streaming", error: undefined, reload: jest.fn(), addToolResult: jest.fn(),
    });

    render(<ReelBotPanel />);
    expect(screen.getByText("ReelBot is typing...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });
});
