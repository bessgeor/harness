namespace Parity.Capture.Ui;

/// <summary>
/// Presses the primary mouse button on a node, a row or a picture of the active window, which no other action does, and
/// takes the pointer back. Nothing is pressed unless the mouse reaches that place in the app's window, which is in the
/// foreground. Each check that the press had its effect is part of it: a node is selected, or another window is active.
/// </summary>
internal sealed class PointerActions(
    IPressWindows windows, IHoverPointer pointer, IPrimaryButton button, IControlAccess access, TimeProvider time)
{
    public static readonly TimeSpan EffectTimeout = TimeSpan.FromSeconds(5);
    public static readonly TimeSpan TooltipTimeout = TimeSpan.FromSeconds(5);
    public static readonly TimeSpan Poll = TimeSpan.FromMilliseconds(50);

    /// <summary>Added to the double-click time, which the system measures by a coarser clock.</summary>
    public static readonly TimeSpan DoubleClickMargin = TimeSpan.FromMilliseconds(100);

    private long? _pressed;

    public Action<TimeSpan> Sleep { get; init; } = Thread.Sleep;

    /// <summary>
    /// Presses the button once on the tree's node with the text <paramref name="item"/>, which must not be selected before
    /// and must be after; without an item on the middle of the first picture of the name that the mouse reaches, after which
    /// another window must be active. <paramref name="spot"/> is where the pointer goes back to.
    /// </summary>
    public void PointerClick(ActionContext context, string control, string? item, Point spot)
    {
        IntPtr window = context.ActiveWindow();
        windows.Activate(window);
        if (item is null)
        {
            (PressTarget picture, Point middle) = Picture(context, window, control);
            Press(context, new Aim(control, window, picture, middle, spot), 1, () => AnotherWindow(context, window),
                $"The active window did not change after a press on '{control}'.");
            return;
        }

        PressTarget node = windows.FindRow(context.ActiveWindow, control, item, treeOnly: true);
        if (windows.IsSelected(node))
        {
            throw new ActionFailedException(
                ActionFailureKind.NoChange, $"'{item}' is already selected in '{control}', so pressing it would not select it.");
        }

        Press(context, new Aim(control, window, node, Middle(node.Area), spot), 1, () => windows.IsSelected(node),
            $"'{item}' is not selected in '{control}' after it was pressed.");
    }

    /// <summary>Double-clicks the node or row with the text <paramref name="item"/>, after which another window must be active.</summary>
    public void DoubleClick(ActionContext context, string control, string item, Point spot)
    {
        IntPtr window = context.ActiveWindow();
        windows.Activate(window);
        PressTarget row = windows.FindRow(context.ActiveWindow, control, item, treeOnly: false);
        Press(context, new Aim(control, window, row, Middle(row.Area), spot), 2, () => AnotherWindow(context, window),
            $"The active window did not change after a double click on '{item}' in '{control}'.");
    }

    private static Point Middle(Rectangle area) => new(area.Left + area.Width / 2, area.Top + area.Height / 2);

    /// <summary>Whether a dialog opened, closed or was replaced; none is active while one is on its way.</summary>
    private static bool AnotherWindow(ActionContext context, IntPtr window)
    {
        IntPtr now = context.CurrentWindow();
        return now != IntPtr.Zero && now != window;
    }

    private (PressTarget Picture, Point Middle) Picture(ActionContext context, IntPtr window, string control)
    {
        IReadOnlyList<PressTarget> pictures = windows.FindPictures(context.ActiveWindow, control);
        Rectangle visible = windows.VisibleBounds(window);
        foreach (PressTarget picture in pictures)
        {
            Point middle = Middle(picture.Area);
            if (visible.Contains(middle) && windows.Reaches(picture.Control, middle))
            {
                return (picture, middle);
            }
        }

        throw new ActionFailedException(
            ActionFailureKind.Other,
            $"The mouse does not reach the middle of '{control}' on the app's active window: it is outside it, scrolled out of its "
            + "panel or covered. Nothing is pressed.");
    }

    private void Press(ActionContext context, Aim aim, int times, Func<bool> done, string failure)
    {
        EnsureReached(aim);
        AwaitDoubleClickTime();
        Func<OpenedSince> watch = access.WatchWindows(context);
        bool cleared = false;
        try
        {
            pointer.MoveTo(aim.Point);
            windows.EnsureForeground(aim.Window);
            EnsureReached(aim);
            if (button.AnyHeld())
            {
                throw new PointerException("a mouse button is held down; leave the mouse alone during a run.");
            }

            // The button is pressed where the pointer is, so this comes last: the hit test above waits for the app.
            pointer.EnsureAt(aim.Point);
            button.Press(times);
            _pressed = time.GetTimestamp();
            // A pointer that moved as the input went out took the press elsewhere, whatever the app then does.
            pointer.EnsureAt(aim.Point);
            // The input is only queued when the call returns, so the effect is waited for.
            if (!Await(done, EffectTimeout))
            {
                pointer.EnsureAt(aim.Point);
                CloseMenu(watch);
                throw new ActionFailedException(ActionFailureKind.NoChange, failure);
            }

            context.Settle();
        }
        finally
        {
            pointer.MoveTo(aim.Spot);
            cleared = Await(() => windows.Tooltips(context.ProcessId).All(tooltip => tooltip.Text.Length == 0), TooltipTimeout);
        }

        if (!cleared)
        {
            throw new ActionFailedException(ActionFailureKind.Other, $"A tooltip stays up with the pointer away from '{aim.Control}'.");
        }
    }

    /// <summary>Nothing is pressed where the press could reach another window or another row than the one meant.</summary>
    private void EnsureReached(Aim aim)
    {
        if (!windows.VisibleBounds(aim.Window).Contains(aim.Point) || !windows.Reaches(aim.Target.Control, aim.Point))
        {
            throw new ActionFailedException(
                ActionFailureKind.Other,
                $"The mouse does not reach '{aim.Control}' at {aim.Point}: it is outside the app's active window, scrolled out of "
                + "its panel or covered. Nothing is pressed.");
        }

        if (!windows.Hits(aim.Target, aim.Point))
        {
            throw new ActionFailedException(
                ActionFailureKind.Other, $"'{aim.Control}' does not find the wanted row at {aim.Point}. Nothing is pressed.");
        }
    }

    /// <summary>So that two actions never merge into one double click.</summary>
    private void AwaitDoubleClickTime()
    {
        if (_pressed is { } last && button.DoubleClickTime + DoubleClickMargin - time.GetElapsedTime(last) is var left && left > TimeSpan.Zero)
        {
            Sleep(left);
        }
    }

    private static void CloseMenu(Func<OpenedSince> watch)
    {
        // UI Automation reads the new window, and the pointer still has to be moved in the thread's pixels.
        if (Win32HoverWindows.KeepingPixels(watch).Menu is { } menu)
        {
            menu.Close();
            menu.WaitUntilClosed();
        }
    }

    private bool Await(Func<bool> done, TimeSpan timeout)
    {
        long start = time.GetTimestamp();
        while (!done())
        {
            if (time.GetElapsedTime(start) >= timeout)
            {
                return false;
            }

            Sleep(Poll);
        }

        return true;
    }

    /// <summary>Where one press goes: the control's name, the active window, the target, the point and the pointer's own spot.</summary>
    private sealed record Aim(string Control, IntPtr Window, PressTarget Target, Point Point, Point Spot);
}
