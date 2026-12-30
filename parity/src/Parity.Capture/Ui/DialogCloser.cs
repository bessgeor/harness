namespace Parity.Capture.Ui;

/// <summary>
/// Closes the active dialog without pressing a button, as Alt+F4 does, which a modal dialog answers with Cancel. Nothing is
/// sent to the main window, whose closing ends the app, or to a message box, which <c>answerMessageBox</c> answers.
/// </summary>
internal sealed class DialogCloser(IDialogWindows windows, TimeProvider time)
{
    public static readonly TimeSpan CloseTimeout = TimeSpan.FromSeconds(5);
    public static readonly TimeSpan Poll = TimeSpan.FromMilliseconds(50);

    public Action<TimeSpan> Sleep { get; init; } = Thread.Sleep;

    /// <summary>
    /// Fails when the active window is <paramref name="mainWindow"/> or a message box, and when the dialog is still the
    /// active window after <see cref="CloseTimeout"/>. Another window over it, as a question it asks while closing, is an
    /// effect too.
    /// </summary>
    public void Close(ActionContext context, IntPtr mainWindow)
    {
        IntPtr dialog = context.ActiveWindow();
        if (dialog == mainWindow)
        {
            throw new ActionFailedException(
                ActionFailureKind.WrongType, "No dialog is open: the active window is the main window, which closeDialog does not close.");
        }

        if (windows.IsPromptBox(dialog))
        {
            throw new ActionFailedException(
                ActionFailureKind.WrongType, "The active window is a message box, which answerMessageBox answers and closeDialog does not close.");
        }

        // A dialog that asks something while it closes keeps the call until the answer.
        context.Caller.Run("closeDialog", () => windows.Close(dialog), context.CurrentWindow, DialogSafeCaller.Timeout);
        long started = time.GetTimestamp();
        while (windows.IsOpen(dialog))
        {
            IntPtr active = context.CurrentWindow();
            if (active != IntPtr.Zero && active != dialog)
            {
                break;
            }

            if (time.GetElapsedTime(started) >= CloseTimeout)
            {
                throw new ActionFailedException(
                    ActionFailureKind.NoChange, $"The dialog stayed active for {CloseTimeout.TotalSeconds:0} s after it was asked to close.");
            }

            Sleep(Poll);
        }

        // Only now, so that the call that opened the dialog is waited for once the dialog is gone.
        context.Settle();
    }
}
