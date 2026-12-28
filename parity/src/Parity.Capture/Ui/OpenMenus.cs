namespace Parity.Capture.Ui;

/// <summary>
/// The menus one action opened, outermost first. They are closed with Escape, pressed once for each that is still on
/// screen, innermost first, and once more while an item of the strip they hang from still has the keyboard focus. No
/// Escape is pressed once another window is active than the one they were opened in, as it would reach that window.
/// </summary>
internal sealed class OpenMenus(ActionContext context, IMenuStrip? strip)
{
    private readonly IntPtr _window = context.ActiveWindow();
    private readonly List<IContextMenu> _menus = [];

    public IReadOnlyList<IContextMenu> Menus => _menus;

    public bool WindowStillActive => context.CurrentWindow() == _window;

    public IContextMenu Add(IContextMenu menu)
    {
        _menus.Add(menu);
        return menu;
    }

    /// <summary>Closes the menus; returns whether none is left on screen and no item of the strip keeps the focus.</summary>
    public bool Close()
    {
        bool closed = true;
        for (int index = _menus.Count - 1; index >= 0; index--)
        {
            IContextMenu menu = _menus[index];
            if (!menu.IsOpen)
            {
                continue;
            }

            if (!WindowStillActive)
            {
                return false;
            }

            menu.Close();
            closed &= menu.WaitUntilClosed();
        }

        context.Settle();
        if (strip is not null && strip.HasFocusedItem && WindowStillActive)
        {
            strip.Escape();
            context.Settle();
        }

        return closed && strip?.HasFocusedItem != true;
    }
}
