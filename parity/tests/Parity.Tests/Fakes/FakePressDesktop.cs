using Parity.Capture.Ui;

namespace Parity.Tests.Fakes;

/// <summary>
/// The pointer, the mouse button and the windows a press reads, as plain objects. It records what was done in order; a
/// press does <see cref="Effect"/>.
/// </summary>
internal sealed class FakePressDesktop : IPressWindows, IHoverPointer, IPrimaryButton
{
    public const int AppProcess = 7;
    public static readonly IntPtr Window = 1;
    public static readonly IntPtr Dialog = 2;
    public static readonly IntPtr Control = 3;

    public List<string> Calls { get; } = [];

    public IntPtr Active { get; set; } = Window;

    public PressTarget Row { get; set; } = new(Control, new Rectangle(20, 30, 40, 10), PressKind.Node, 9);

    public List<PressTarget> Pictures { get; } = [new(Control, new Rectangle(60, 30, 20, 20), PressKind.Picture)];

    public Rectangle Bounds { get; set; } = new(0, 0, 200, 100);

    /// <summary>The window the mouse finds at any point.</summary>
    public IntPtr WindowUnderPointer { get; set; } = Control;

    public bool RowUnderPointer { get; set; } = true;

    public bool InForeground { get; set; } = true;

    public bool Held { get; set; }

    public bool Selected { get; set; }

    public bool TooltipStays { get; set; }

    public Point Position { get; set; }

    /// <summary>What happens after each move, such as somebody moving the mouse.</summary>
    public Action<Point>? Moved { get; set; }

    /// <summary>What happens during each hit test, which waits for the app.</summary>
    public Action? Tested { get; set; }

    /// <summary>What the press does to the app.</summary>
    public Action? Effect { get; set; }

    public TimeSpan DoubleClickTime { get; set; } = TimeSpan.FromMilliseconds(500);

    public void Activate(IntPtr window) => Calls.Add("activate");

    public void EnsureForeground(IntPtr window)
    {
        Calls.Add("foreground");
        if (!InForeground)
        {
            throw new WindowActivationException("another window took the foreground", causedByApp: false);
        }
    }

    public PressTarget FindRow(Func<IntPtr> window, string control, string item, bool treeOnly)
    {
        Calls.Add($"row {control}={item}{(treeOnly ? " of a tree" : string.Empty)}");
        return Row;
    }

    public IReadOnlyList<PressTarget> FindPictures(Func<IntPtr> window, string control)
    {
        Calls.Add($"pictures {control}");
        return Pictures;
    }

    public Rectangle VisibleBounds(IntPtr window) => Bounds;

    public bool Reaches(IntPtr control, Point point) => control == WindowUnderPointer;

    public bool Hits(PressTarget target, Point point)
    {
        Calls.Add("hit test");
        Tested?.Invoke();
        return RowUnderPointer;
    }

    public bool IsSelected(PressTarget node) => Selected;

    public IReadOnlyList<TooltipWindow> Tooltips(int processId) =>
        TooltipStays ? [new TooltipWindow(4, new Rectangle(0, 0, 10, 10), "A note.", "tooltips_class32")] : [];

    public void MoveTo(Point point)
    {
        Calls.Add($"move {point.X},{point.Y}");
        Position = point;
        Moved?.Invoke(point);
    }

    public void EnsureAt(Point spot)
    {
        if (Position != spot)
        {
            throw new PointerException("scripted pointer move");
        }
    }

    public bool AnyHeld() => Held;

    public void Press(int times)
    {
        Calls.Add($"press {times}");
        Effect?.Invoke();
    }
}
