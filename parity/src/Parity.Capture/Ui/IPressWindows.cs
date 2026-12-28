namespace Parity.Capture.Ui;

/// <summary>What a press of a mouse button reads of the app's windows. Rectangles and points are on the screen.</summary>
internal interface IPressWindows
{
    /// <summary>Brings a window to the foreground; throws <see cref="WindowActivationException"/>.</summary>
    void Activate(IntPtr window);

    /// <summary>Throws <see cref="WindowActivationException"/> when the window is not the foreground window.</summary>
    void EnsureForeground(IntPtr window);

    /// <summary>
    /// The first row of the control with exactly this text, brought into view: a tree view's node, or with
    /// <paramref name="treeOnly"/> false also a list box's or list view's row. A missing control fails with
    /// <see cref="ActionFailureKind.NotFound"/>, one of another kind with <see cref="ActionFailureKind.WrongType"/> and a
    /// missing row with <see cref="ActionFailureKind.NoItem"/>.
    /// </summary>
    PressTarget FindRow(Func<IntPtr> window, string control, string item, bool treeOnly);

    /// <summary>
    /// One picture for each control of the name, found as a click finds them and in that order. A control of the name that
    /// is no picture fails with <see cref="ActionFailureKind.WrongType"/>: a press on it could do what no case may.
    /// </summary>
    IReadOnlyList<PressTarget> FindPictures(Func<IntPtr> window, string control);

    /// <summary>The visible bounds of a window.</summary>
    Rectangle VisibleBounds(IntPtr window);

    /// <summary>Whether the mouse at the point reaches the control: the window there is the control's own or one inside it.</summary>
    bool Reaches(IntPtr control, Point point);

    /// <summary>Whether the control itself finds the target's row at the point; a picture has none, so any point of it is one.</summary>
    bool Hits(PressTarget target, Point point);

    /// <summary>Whether a tree view's node is the selected one.</summary>
    bool IsSelected(PressTarget node);

    /// <summary>The process's visible top-level tooltip windows.</summary>
    IReadOnlyList<TooltipWindow> Tooltips(int processId);
}

internal enum PressKind
{
    Picture,
    Node,
    ListRow,
    ViewRow,
}

/// <summary>
/// What a press is aimed at: the control's window, the part of the row's label that is in view (for a picture the whole
/// control), and the row as the control names it: a tree view's node handle, a list's index.
/// </summary>
internal sealed record PressTarget(IntPtr Control, Rectangle Area, PressKind Kind, IntPtr Row = default);
