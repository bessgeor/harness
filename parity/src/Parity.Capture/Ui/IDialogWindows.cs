namespace Parity.Capture.Ui;

/// <summary>What <see cref="DialogCloser"/> reads of a window and sends to it.</summary>
internal interface IDialogWindows
{
    /// <summary>Whether the window is a message box.</summary>
    bool IsPromptBox(IntPtr window);

    /// <summary>
    /// Asks the window to close, as Alt+F4 does. It returns once the window has handled that, so not while the window shows
    /// something over itself.
    /// </summary>
    void Close(IntPtr window);

    /// <summary>Whether the window exists and is shown.</summary>
    bool IsOpen(IntPtr window);
}
