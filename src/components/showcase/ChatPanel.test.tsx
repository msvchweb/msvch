import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createRef } from "react";
import { SHOWCASE_GUIDE, SHOWCASE_PASTOR } from "../../../shared/showcase/guide";
import { ChatPanel, type ChatPanelHandle } from "./ChatPanel";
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
  const onSendAccepted = vi.fn();
  const { rerender } = render(
    <ChatPanel
      messages={[]}
      connected
      onSend={send}
      onSendAccepted={onSendAccepted}
      delivery={{}}
    />,
  );
  const input = screen.getByLabelText("전체 채팅 메시지");
  fireEvent.change(input, { target: { value: "안녕하세요" } });
  fireEvent.compositionStart(input);
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  expect(send).not.toHaveBeenCalled();
  expect(onSendAccepted).not.toHaveBeenCalled();
  fireEvent.compositionEnd(input);
  rerender(
    <ChatPanel messages={[]} connected={false} onSend={send} delivery={{}} />,
  );
  expect(input).toHaveValue("안녕하세요");
  expect(screen.getByRole("button", { name: "보내기" })).toBeDisabled();
});

it("returns control as soon as a message is accepted for sending", () => {
  const release = vi.fn();
  render(
    <ChatPanel
      messages={[]}
      connected
      onSend={() => true}
      onSendAccepted={release}
      delivery={{}}
    />,
  );
  const input = screen.getByLabelText("전체 채팅 메시지");
  fireEvent.change(input, { target: { value: "이제 이동할게요" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(release).toHaveBeenCalledTimes(1);
  expect(input).toHaveValue("이제 이동할게요");
});

it("keeps the input focused when the connection refuses a send", () => {
  const release = vi.fn();
  render(
    <ChatPanel
      messages={[]}
      connected
      onSend={() => false}
      onSendAccepted={release}
      delivery={{}}
    />,
  );
  const input = screen.getByLabelText("전체 채팅 메시지");
  input.focus();
  fireEvent.change(input, { target: { value: "다시 보낼 메시지" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(release).not.toHaveBeenCalled();
  expect(input).toHaveFocus();
  expect(input).toHaveValue("다시 보낼 메시지");
});

it("switches AI recipients without losing the draft or sending an empty mention", () => {
  const ref = createRef<ChatPanelHandle>();
  const send = vi.fn(() => true);
  render(<ChatPanel ref={ref} messages={[]} connected onSend={send} delivery={{}} />);
  const input = screen.getByLabelText("전체 채팅 메시지");
  act(() => ref.current?.askGuide(SHOWCASE_PASTOR));
  expect(input).toHaveValue("@목사님 ");
  expect(input).toHaveFocus();
  expect(screen.getByText(/전체 공개됩니다/)).toBeVisible();
  fireEvent.keyDown(input, { key: "Enter" });
  expect(send).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: "@목사님 안녕하세요" } });
  act(() => ref.current?.askGuide(SHOWCASE_GUIDE));
  expect(input).toHaveValue("@명비AI 안녕하세요");
  act(() => ref.current?.askGuide(SHOWCASE_PASTOR));
  fireEvent.keyDown(input, { key: "Enter" });
  expect(send).toHaveBeenCalledWith(expect.any(String), "@목사님 안녕하세요");
});
