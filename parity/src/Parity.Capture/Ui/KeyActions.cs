using Parity.Cases;

namespace Parity.Capture.Ui;

/// <summary>
/// Presses one key on a control of the active window, which no other action does. Nothing is pressed unless that window is
/// still active and in the foreground, the control has the keyboard focus and no key is held down. The press is sent once,
/// and each check that it had its effect is part of it: what the key does to the control, its list or its window.
/// </summary>
internal sealed class KeyActions(IKeyWindows windows, IKeyboard keyboard, IControlAccess access, TimeProvider time)
{
    public static readonly TimeSpan EffectTimeout = TimeSpan.FromSeconds(5);
    public static readonly TimeSpan Poll = TimeSpan.FromMilliseconds(50);

    public Action<TimeSpan> Sleep { get; init; } = Thread.Sleep;

    /// <summary>
    /// Presses <paramref name="key"/>, named as <see cref="PressKeyAction.Names"/> names it: <c>Delete</c> and <c>Space</c>
    /// on a tree view with a selected node, <c>Up</c>, <c>Down</c> and <c>Escape</c> on an edit box.
    /// </summary>
    public void PressKey(ActionContext context, string control, string key)
    {
        IntPtr window = context.ActiveWindow();
        windows.Activate(window);
        KeyTarget target = windows.Find(context.ActiveWindow, control);
        bool onTree = key is PressKeyAction.Delete or PressKeyAction.Space;
        if (target.Kind != (onTree ? KeyTargetKind.Tree : KeyTargetKind.EditBox))
        {
            throw new ActionFailedException(
                ActionFailureKind.WrongType, $"'{control}' is not {(onTree ? "a tree view" : "an edit box")}, on which alone {key} is pressed.");
        }

        // A tree selects its first node when it gets the focus, so this comes before that.
        if (onTree && windows.ReadTree(target.Control).Selected == IntPtr.Zero)
        {
            throw new ActionFailedException(ActionFailureKind.NoItem, $"'{control}' has no selected node, so {key} would act on nothing.");
        }

        // The control that loses the focus can have the app ask something, and the call then returns only after the answer.
        context.Caller.Run(
            $"focus for pressKey:{control}={key}", () => windows.Focus(target.Control), context.CurrentWindow, DialogSafeCaller.Timeout);
        context.Settle();

        Func<bool> done = Effect(context, window, target, control, key);
        Func<OpenedSince> watch = access.WatchWindows(context);
        EnsureReady(context, window, target, control);
        keyboard.Press(key);
        // The input is only queued when the call returns, so no thread here waits in a dialog that the app's handler opens.
        if (!Await(done))
        {
            CloseMenu(watch);
            throw new ActionFailedException(
                ActionFailureKind.NoChange, $"{key} on '{control}' had no effect within {EffectTimeout.TotalSeconds:0} s: {Missing(key)}.");
        }

        context.Settle();
        if (key is PressKeyAction.Up or PressKeyAction.Down && context.CurrentWindow() != window)
        {
            throw Left(control, key);
        }
    }

    /// <summary>Reads the state before the press; the call it returns tells whether the key has had its effect since.</summary>
    private Func<bool> Effect(ActionContext context, IntPtr window, KeyTarget target, string control, string key)
    {
        switch (key)
        {
            case PressKeyAction.Delete:
                TreeReading before = windows.ReadTree(target.Control);
                return () => AnotherWindow(context, window) || windows.ReadTree(target.Control) != before;
            case PressKeyAction.Space:
                IntPtr node = windows.ReadTree(target.Control).Selected;
                int image = windows.StateImage(target.Control, node);
                return () => AnotherWindow(context, window) || windows.StateImage(target.Control, node) != image;
            case PressKeyAction.Up or PressKeyAction.Down:
                IReadOnlyDictionary<IntPtr, long> selected = windows.Selections(window);
                return () => AnotherWindow(context, window) ? throw Left(control, key) : Moved(selected, windows.Selections(window));
            case PressKeyAction.Escape:
                return () => AnotherWindow(context, window);
            default:
                throw new ArgumentOutOfRangeException(nameof(key), key, "Not a key that is pressed.");
        }
    }

    private static string Missing(string key) => key switch
    {
        PressKeyAction.Delete => "no window became active and the tree kept its nodes and its selection",
        PressKeyAction.Space => "no window became active and the node's check box did not change",
        PressKeyAction.Up or PressKeyAction.Down => "the selection of no list or tree of the window changed",
        _ => "the same window stays active",
    };

    private static ActionFailedException Left(string control, string key) => new(
        ActionFailureKind.Other, $"{key} on '{control}' made another window active, though it only moves in a list.");

    /// <summary>Whether a list or tree that was there before has another selection now.</summary>
    private static bool Moved(IReadOnlyDictionary<IntPtr, long> before, IReadOnlyDictionary<IntPtr, long> now) =>
        before.Any(list => now.TryGetValue(list.Key, out long selected) && selected != list.Value);

    /// <summary>Whether a dialog opened, closed or was replaced; none is active while one is on its way.</summary>
    private static bool AnotherWindow(ActionContext context, IntPtr window)
    {
        IntPtr now = context.CurrentWindow();
        return now != IntPtr.Zero && now != window;
    }

    /// <summary>Nothing is pressed where the key could reach another window or control than the one meant, or be part of a chord.</summary>
    private void EnsureReady(ActionContext context, IntPtr window, KeyTarget target, string control)
    {
        if (context.CurrentWindow() != window)
        {
            throw Unready($"another window became active while '{control}' got the keyboard focus");
        }

        windows.EnsureForeground(window);
        if (!windows.HasFocus(target.Control))
        {
            throw Unready($"'{control}' does not have the keyboard focus");
        }

        // Someone else holds it, not the app, so the side runs again as it does for a held mouse button.
        if (keyboard.AnyHeld())
        {
            throw new KeyboardException(
                "nothing is pressed: a Shift, Ctrl, Alt or Windows key, or a key that is pressed here, is held down; leave the keyboard alone during a run.");
        }
    }

    private static ActionFailedException Unready(string why) => new(ActionFailureKind.Other, $"Nothing is pressed: {why}.");

    private static void CloseMenu(Func<OpenedSince> watch)
    {
        // UI Automation reads the new window, and a later measure has to be in the thread's pixels still.
        if (Win32HoverWindows.KeepingPixels(watch).Menu is { } menu)
        {
            menu.Close();
            menu.WaitUntilClosed();
        }
    }

    private bool Await(Func<bool> done)
    {
        long start = time.GetTimestamp();
        while (!done())
        {
            if (time.GetElapsedTime(start) >= EffectTimeout)
            {
                return false;
            }

            Sleep(Poll);
        }

        return true;
    }
}
