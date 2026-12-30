namespace Parity.Cases;

/// <summary>
/// Closes the active dialog without pressing a button, as Alt+F4 does, so that a modal dialog gives Cancel. It fails when
/// the active window is the main window or a message box, or when the dialog stays active.
/// </summary>
public sealed record CloseDialogAction : ParityAction
{
    public override string Describe() => "closeDialog";
}
