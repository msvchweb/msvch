import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ChatPanel } from "./ChatPanel";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it("clears only the acknowledged draft and allows retry with the same ID after a timeout", () => {
  vi.useFakeTimers();
  const send = vi.fn<(id: string, body: string) => boolean>(() => true);
  const { rerender } = render(
    <ChatPanel messages={[]} connected onSend={send} delivery={{}} />,
  );
  const input = screen.getByLabelText("전체 채팅 메시지");
  fireEvent.change(input, { target: { value: "반가워요" } });
  fireEvent.click(screen.getByRole("button", { name: "보내기" }));
  const id = send.mock.calls[0][0];
  act(() => vi.advanceTimersByTime(10000));
  fireEvent.click(screen.getByRole("button", { name: "보내기" }));
  expect(send).toHaveBeenLastCalledWith(id, "반가워요");
  expect(send).toHaveBeenCalledTimes(2);
  rerender(
    <ChatPanel
      messages={[]}
      connected
      onSend={send}
      delivery={{ [id]: "sent" }}
    />,
  );
  expect(input).toHaveValue("");
  expect(screen.getByRole("button", { name: "보내기" })).toBeDisabled();
});
it("keeps Korean composition Enter from sending, and retains an unsent draft offline", () => {
  const send = vi.fn(() => true);
  const { rerender } = render(
    <ChatPanel messages={[]} connected onSend={send} delivery={{}} />,
  );
  const input = screen.getByLabelText("전체 채팅 메시지");
  fireEvent.change(input, { target: { value: "안녕하세요" } });
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  expect(send).not.toHaveBeenCalled();
  rerender(
    <ChatPanel messages={[]} connected={false} onSend={send} delivery={{}} />,
  );
  expect(input).toHaveValue("안녕하세요");
  expect(screen.getByRole("button", { name: "보내기" })).toBeDisabled();
});
