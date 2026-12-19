"use client";

import { useChat } from "ai/react";
import { useRouter } from "next/navigation";
import { MessageBubble } from "@/components/message-bubble";
import { bookSeat } from "@/app/actions/book-seat";

export function ReelBotPanel() {
  const router = useRouter();
  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    status,
    error,
    reload,
    addToolResult,
  } = useChat({
    api: "/api/reelbot",
    // Lets the conversation continue automatically after the browser sends a
    // tool result back. Without this, ReelBot goes silent after a cancel.
    maxSteps: 3,
  });

  async function approveCancel(toolCallId: string, bookingId: string) {
    try {
      const response = await fetch("/api/bookings/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      const result = (await response.json()) as { ok: boolean; message: string };
      addToolResult({ toolCallId, result });
      if (response.ok && result.ok) {
        // MyBookings and the seat map are server-rendered from Prisma data.
        // Refresh the current route after a successful cancellation so both
        // reflect the committed DB state without requiring a manual reload.
        router.refresh();
      }
    } catch {
      addToolResult({
        toolCallId,
        result: { ok: false, message: "The cancellation request did not go through." },
      });
    }
  }

  async function approveBook(toolCallId: string, seatId: string) {
    try {
      const result = await bookSeat(seatId);
      addToolResult({ toolCallId, result });
    } catch {
      addToolResult({
        toolCallId,
        result: { ok: false, message: "The booking request did not go through." },
      });
    }
  }

  function rejectCancel(toolCallId: string) {
    // The safe default. Nothing is cancelled, and the model is told why.
    addToolResult({
      toolCallId,
      result: { ok: false, message: "The customer declined. The booking is unchanged." },
    });
  }

  function rejectBook(toolCallId: string) {
    addToolResult({
      toolCallId,
      result: { ok: false, message: "The customer declined. No seat was booked." },
    });
  }

  return (
    <section aria-labelledby="reelbot-heading" className="reelbot">
      <h2 id="reelbot-heading">ReelBot</h2>
      <p className="muted">
        Ask what is playing, or ask to cancel a booking by its id.
      </p>

      <div className="reelbot__log" role="log" aria-live="polite" aria-atomic="false">
        {messages.length === 0 && (
          <p className="muted">Try: &ldquo;What is playing tonight?&rdquo;</p>
        )}
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            onApproveCancel={approveCancel}
            onRejectCancel={rejectCancel}
            onApproveBook={approveBook}
            onRejectBook={rejectBook}
          />
        ))}
        {status === "streaming" && (
          <p className="muted typing">ReelBot is typing...</p>
        )}
      </div>

      {/* Fallback behaviour, visible: partial content stays on screen and a
          Retry button appears. Slide 18, first row. */}
      {error && (
        <div className="reelbot__error" role="alert">
          <p>ReelBot stopped mid-answer. Nothing was changed.</p>
          <button type="button" className="button button--quiet" onClick={() => reload()}>
            Retry
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="reelbot__form">
        {/* AUDIT NOTE (Section G): this input has no associated label.
            Deliberate - axe-core is meant to find it. Do not fix it early.
            (No placeholder either: axe accepts a placeholder as an accessible name.) */}
        <input
          className="reelbot__input"
          value={input}
          onChange={handleInputChange}
          autoComplete="off"
        />
        <button type="submit" className="button" disabled={status !== "ready"}>
          Send
        </button>
      </form>
    </section>
  );
}
