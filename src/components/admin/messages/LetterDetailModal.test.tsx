import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { LetterDetailModal } from "./LetterDetailModal";

afterEach(cleanup);

function setup() {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(
        <LetterDetailModal
            isOpen
            message={{
                id: "message-42",
                subject: "Test message",
                message: "Test body",
                email: "test@example.com",
                name: "Test sender",
                status: "read",
                notes: null,
                createdAt: "2026-01-01T00:00:00Z",
                updatedAt: "2026-01-01T00:00:00Z",
            }}
            onDelete={onDelete}
            onClose={onClose}
            onStatusChange={vi.fn()}
            onSaveNotes={vi.fn()}
            onSendReply={vi.fn()}
        />
    );
    const trigger = screen.getByRole("button", { name: "Delete message permanently" });
    return { user, trigger, onClose, onDelete };
}

it("allows a pointer click on the confirmation above the message", async () => {
    const { user, trigger, onDelete, onClose } = setup();
    await user.click(trigger);
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Delete Message" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith("message-42");
    expect(onClose).toHaveBeenCalledTimes(1);
});

it("keeps the message and draft notes when cancelling or pressing Escape", async () => {
    const { user, trigger, onDelete, onClose } = setup();
    const notes = screen.getByRole("textbox");
    await user.type(notes, "Draft");
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("textbox")).toHaveProperty("value", "Draft");
    expect(onDelete).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
});

it("blocks duplicate confirmation and dismissal while deletion is pending", async () => {
    const { user, trigger, onDelete, onClose } = setup();
    let finish!: () => void;
    onDelete.mockReturnValueOnce(new Promise<void>((resolve) => {
        finish = resolve;
    }));
    await user.click(trigger);
    const confirm = screen.getByRole("button", { name: "Delete Message" });
    await user.click(confirm);
    expect(confirm).toHaveProperty("disabled", true);
    await user.click(confirm);
    await user.keyboard("{Escape}");
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    finish();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
});
