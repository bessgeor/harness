using Parity.Capture.Interop;
using Parity.Cases;

namespace Parity.Capture.Ui;

/// <summary>The keys through the system's input, which goes to the control that has the keyboard focus.</summary>
internal sealed class Win32Keyboard(KeyboardInput input) : IKeyboard
{
    /// <summary>The keys that would turn a press into a chord, and those a person could be pressing themselves.</summary>
    private static readonly int[] Watched =
    [
        NativeMethods.VkShift, NativeMethods.VkControl, NativeMethods.VkMenu, NativeMethods.VkLeftWindows, NativeMethods.VkRightWindows,
        NativeMethods.VkDelete, NativeMethods.VkUp, NativeMethods.VkDown, NativeMethods.VkEscape, NativeMethods.VkSpace,
    ];

    public bool AnyHeld() => Watched.Any(key => NativeMethods.GetAsyncKeyState(key) < 0);

    public void Press(string key)
    {
        (ushort code, bool extended) = key switch
        {
            PressKeyAction.Delete => (NativeMethods.VkDelete, true),
            PressKeyAction.Up => (NativeMethods.VkUp, true),
            PressKeyAction.Down => (NativeMethods.VkDown, true),
            PressKeyAction.Escape => (NativeMethods.VkEscape, false),
            PressKeyAction.Space => (NativeMethods.VkSpace, false),
            _ => throw new ArgumentOutOfRangeException(nameof(key), key, "Not a key that is pressed."),
        };
        input.Tap(code, extended);
    }
}
