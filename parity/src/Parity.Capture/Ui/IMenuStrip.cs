namespace Parity.Capture.Ui;

/// <summary>A menu strip of a window.</summary>
internal interface IMenuStrip
{
    /// <summary>The items on the strip itself, as they are now, not those of their drop-downs.</summary>
    IReadOnlyList<PathItem> Items { get; }

    /// <summary>Whether an item of the strip has the keyboard focus, as one has after Escape closed its drop-down.</summary>
    bool HasFocusedItem { get; }

    /// <summary>Presses Escape.</summary>
    void Escape();
}

/// <summary>
/// An item a path through menus can go through: its name without accelerators, whether it is enabled and on screen, what
/// opens its drop-down and waits for it, none when it has none, and what invokes it, none when it cannot be invoked.
/// </summary>
internal sealed record PathItem(string Name, bool Enabled, bool OnScreen, Func<IContextMenu>? Open, Action? Invoke);
