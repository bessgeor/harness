using System.Runtime.InteropServices;
using Parity.Capture.Interop;

namespace Parity.Capture.Ui;

/// <summary>The primary button through the system's input, which is the right one when the user has swapped the buttons.</summary>
internal sealed class PrimaryButton : IPrimaryButton
{
    /// <summary>The virtual keys of the five mouse buttons.</summary>
    private static readonly int[] Buttons = [0x01, 0x02, 0x04, 0x05, 0x06];

    public TimeSpan DoubleClickTime => TimeSpan.FromMilliseconds(NativeMethods.GetDoubleClickTime());

    public bool AnyHeld() => Buttons.Any(button => NativeMethods.GetAsyncKeyState(button) < 0);

    public void Press(int times)
    {
        bool swapped = NativeMethods.GetSystemMetrics(NativeMethods.SmSwapButton) != 0;
        uint down = swapped ? NativeMethods.MouseEventRightDown : NativeMethods.MouseEventLeftDown;
        uint up = swapped ? NativeMethods.MouseEventRightUp : NativeMethods.MouseEventLeftUp;
        NativeMethods.PointerInput[] inputs = [.. Enumerable.Range(0, times * 2).Select(index => Event(index % 2 == 0 ? down : up))];
        uint sent = NativeMethods.SendPointerInput((uint)inputs.Length, inputs, Marshal.SizeOf<NativeMethods.PointerInput>());
        if (sent == inputs.Length)
        {
            return;
        }

        int error = Marshal.GetLastWin32Error();
        // A button left down would drag whatever the pointer moves over next.
        if (sent % 2 == 1)
        {
            NativeMethods.SendPointerInput(1, [Event(up)], Marshal.SizeOf<NativeMethods.PointerInput>());
        }

        throw new PointerException($"the system took {sent} of {inputs.Length} mouse button events (error {error}).");
    }

    private static NativeMethods.PointerInput Event(uint flags) =>
        new() { Type = NativeMethods.InputMouse, Mouse = new NativeMethods.MouseInput { Flags = flags } };
}
