using System.Text;
using Parity.Capture.Interop;

namespace Parity.Capture.Ui;

/// <summary><see cref="IDialogWindows"/> over window messages, which need neither the pointer nor the keyboard.</summary>
internal sealed class Win32DialogWindows : IDialogWindows
{
    /// <summary>The window class of a message box.</summary>
    private const string DialogBoxClass = "#32770";

    public bool IsPromptBox(IntPtr window)
    {
        StringBuilder name = new(64);
        return NativeMethods.GetClassName(window, name, name.Capacity) > 0 && name.ToString() == DialogBoxClass;
    }

    /// <summary>
    /// A title bar's button is not needed: a dialog without a control box takes the message too. A modal WinForms dialog
    /// looks whether it is to end only after a message from its queue, so an empty one follows.
    /// </summary>
    public void Close(IntPtr window)
    {
        NativeMethods.SendMessage(window, NativeMethods.WmClose, IntPtr.Zero, IntPtr.Zero);
        NativeMethods.PostMessage(window, NativeMethods.WmNull, IntPtr.Zero, IntPtr.Zero);
    }

    public bool IsOpen(IntPtr window) => NativeMethods.IsWindow(window) && NativeMethods.IsWindowVisible(window);
}
