using Parity.Capture.Ui;

namespace Parity.Tests.Fakes;

/// <summary>A main window and a dialog over it, as plain objects. It records the windows asked to close.</summary>
internal sealed class FakeDialogDesktop : IDialogWindows
{
    public static readonly IntPtr Main = 1;
    public static readonly IntPtr Dialog = 2;
    public static readonly IntPtr Question = 3;

    public IntPtr Active { get; set; } = Dialog;

    public bool DialogOpen { get; set; } = true;

    /// <summary>What closing the dialog does to the app.</summary>
    public Action? Effect { get; set; }

    public List<IntPtr> Asked { get; } = [];

    public int Settled { get; private set; }

    public ActionContext Context => new(() => Active, () => Active, new DialogSafeCaller(), () => Settled++, ProcessId: 0);

    public DialogCloser Closer => new(this, new SteppingTimeProvider()) { Sleep = _ => { } };

    public bool IsPromptBox(IntPtr window) => window == Question;

    public void Close(IntPtr window)
    {
        Asked.Add(window);
        Effect?.Invoke();
    }

    public bool IsOpen(IntPtr window) => window != Dialog || DialogOpen;
}
