using Parity.Capture.Ui;

namespace Parity.Tests.Fakes;

/// <summary>
/// The keyboard and the windows a key press reads, as plain objects. It records what was done in order; a press does
/// <see cref="Effect"/>.
/// </summary>
internal sealed class FakeKeyDesktop : IKeyWindows, IKeyboard
{
    public static readonly IntPtr Window = 1;
    public static readonly IntPtr Dialog = 2;
    public static readonly IntPtr Control = 3;
    public static readonly IntPtr ListControl = 4;

    public List<string> Calls { get; } = [];

    public IntPtr Active { get; set; } = Window;

    public KeyTargetKind Kind { get; set; } = KeyTargetKind.Tree;

    public TreeReading Tree { get; set; } = new(3, 9);

    /// <summary>The state image of the selected node.</summary>
    public int Image { get; set; } = 1;

    public long Row { get; set; }

    public bool InForeground { get; set; } = true;

    public bool Focused { get; set; } = true;

    public bool Held { get; set; }

    /// <summary>What happens while the focus is given, such as the app asking something.</summary>
    public Action? Focusing { get; set; }

    /// <summary>What the press does to the app.</summary>
    public Action? Effect { get; set; }

    public void Activate(IntPtr window) => Calls.Add("activate");

    public void EnsureForeground(IntPtr window)
    {
        Calls.Add("foreground");
        if (!InForeground)
        {
            throw new WindowActivationException("another window took the foreground", causedByApp: false);
        }
    }

    public KeyTarget Find(Func<IntPtr> window, string control)
    {
        Calls.Add($"find {control}");
        return new KeyTarget(Control, Kind);
    }

    public void Focus(IntPtr control)
    {
        Calls.Add("focus");
        Focusing?.Invoke();
    }

    public bool HasFocus(IntPtr control) => Focused;

    public TreeReading ReadTree(IntPtr tree) => Tree;

    public int StateImage(IntPtr tree, IntPtr node) => Image;

    public IReadOnlyDictionary<IntPtr, long> Selections(IntPtr window) => new Dictionary<IntPtr, long> { [ListControl] = Row };

    public bool AnyHeld() => Held;

    public void Press(string key)
    {
        Calls.Add($"press {key}");
        Effect?.Invoke();
    }
}
