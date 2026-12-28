using Parity.Capture.Interop;

namespace Parity.Capture.Ui;

/// <summary>A menu strip through the MSAA menu items of its window.</summary>
internal sealed class UiaMenuStrip(IntPtr window, KeyboardInput keyboard, Func<AccessibleMenuItem, PathItem> onPath) : IMenuStrip
{
    public IReadOnlyList<PathItem> Items => AccessibleMenuItem.In(window).Select(onPath).ToList();

    /// <summary>Asked while closing too, so a window that is gone by then has no item rather than hiding the first failure.</summary>
    public bool HasFocusedItem => AccessibleMenuItem.Of(window)?.Any(item => item.Focused) == true;

    public void Escape() => keyboard.Press(NativeMethods.VkEscape);
}
