using Parity.Contracts.UiTree;

namespace Parity.Capture.Ui;

/// <summary>
/// The shown menus of one session: a context menu, or the menus open along a path, outermost first. They are closed once
/// they are pictured; their pictures are pending until the next capture, which shows each where its menu stood; that
/// capture's tree describes them; then they are gone.
/// </summary>
internal sealed class SessionMenu
{
    private Held? _pending;
    private IReadOnlyList<ShownMenu> _captured = [];

    /// <summary>Whether a menu waits for the capture that shows it.</summary>
    public bool Pending => _pending is not null;

    /// <summary>Keeps a menu of <paramref name="control"/>, which was opened while <paramref name="window"/> was active.</summary>
    public void Hold(string control, ShownMenu menu, IntPtr window) => Hold(control, [menu], window);

    public void Hold(string control, IReadOnlyList<ShownMenu> menus, IntPtr window)
    {
        Drop();
        _pending = new Held(control, menus, window);
    }

    /// <summary>
    /// The picture <paramref name="take"/> gives of the active window, with the pending menus drawn over it. Another window
    /// that became active since they opened fails the capture.
    /// </summary>
    public Bitmap Capture(Func<WindowPicture> take)
    {
        LeaveCaptured();
        if (_pending is not { } held)
        {
            return take().Picture;
        }

        WindowPicture taken = take();
        using (taken.Picture)
        {
            if (taken.Window != held.Window)
            {
                Drop();
                throw new ActionFailedException(
                    ActionFailureKind.NoChange, $"Another window became active after a menu of '{held.Control}' opened.");
            }

            Bitmap composed = TooltipPicture.Compose(
                taken.Picture, taken.Bounds, held.Menus.Select(menu => (menu.Picture, menu.Bounds.Location)).ToList());
            Drop();
            _captured = held.Menus;
            return composed;
        }
    }

    /// <summary>The tree of the captured window, with each menu its picture shows as a node under the root and its items under it.</summary>
    public IReadOnlyList<UiNode> Describe(IReadOnlyList<UiNode> tree)
    {
        if (_captured.Count == 0)
        {
            return tree;
        }

        List<UiNode> described = [.. tree];
        foreach (ShownMenu menu in _captured)
        {
            int parent = described.Count;
            described.Add(Node(0, menu.AutomationId, string.Empty, "ControlType.Menu", menu.ClassName, true, menu.Bounds));
            described.AddRange(menu.Items.Select(item => Node(parent, string.Empty, item.Name, "ControlType.MenuItem", string.Empty, item.Enabled, item.Bounds)));
        }

        return described;
    }

    /// <summary>Forgets menus whose capture is taken; pending ones stay.</summary>
    public void LeaveCaptured() => _captured = [];

    /// <summary>Forgets the menus, pictured or pending.</summary>
    public void Drop()
    {
        foreach (ShownMenu menu in _pending?.Menus ?? [])
        {
            menu.Picture.Dispose();
        }

        _pending = null;
        _captured = [];
    }

    private static UiNode Node(int parent, string automationId, string name, string controlType, string className, bool enabled, Rectangle bounds) => new()
    {
        Parent = parent,
        AutomationId = automationId,
        Name = name,
        ControlType = controlType,
        ClassName = className,
        Enabled = enabled,
        Bounds = new UiBounds { X = bounds.X, Y = bounds.Y, Width = bounds.Width, Height = bounds.Height },
    };

    private sealed record Held(string Control, IReadOnlyList<ShownMenu> Menus, IntPtr Window);
}
