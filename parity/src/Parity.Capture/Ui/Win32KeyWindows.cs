using System.Runtime.InteropServices;
using System.Text;
using Parity.Capture.Interop;

namespace Parity.Capture.Ui;

/// <summary>
/// The control through UI Automation, and what it shows as the native control itself tells it, by messages that need no
/// memory of the app and go through no rows.
/// </summary>
internal sealed class Win32KeyWindows(ControlFinder finder, WindowActivator activator, WindowCapturer capturer) : IKeyWindows
{
    public void Activate(IntPtr window) => activator.Activate(window);

    public void EnsureForeground(IntPtr window)
    {
        if (NativeMethods.GetForegroundWindow() != window)
        {
            throw WindowActivator.Lost(window, "another window took the foreground before the key was pressed");
        }
    }

    public KeyTarget Find(Func<IntPtr> window, string control)
    {
        IntPtr handle = Win32HoverWindows.KeepingPixels(() => new IntPtr(finder.Find(window, control).Current.NativeWindowHandle));
        string className = ClassName(handle);
        KeyTargetKind kind = IsTree(className) ? KeyTargetKind.Tree
            : className.Contains(".EDIT.", StringComparison.OrdinalIgnoreCase) || className == "Edit" ? KeyTargetKind.EditBox
            : KeyTargetKind.Other;
        return new KeyTarget(handle, kind);
    }

    public void Focus(IntPtr control) => capturer.Focus(control);

    public bool HasFocus(IntPtr control)
    {
        NativeMethods.GuiThreadInfo info = new() { Size = Marshal.SizeOf<NativeMethods.GuiThreadInfo>() };
        return NativeMethods.GetGUIThreadInfo(NativeMethods.GetWindowThreadProcessId(control, out _), ref info) && info.Focus == control;
    }

    public TreeReading ReadTree(IntPtr tree) =>
        new((int)Send(tree, NativeMethods.TvmGetCount, IntPtr.Zero, IntPtr.Zero), SelectedNode(tree));

    public int StateImage(IntPtr tree, IntPtr node) =>
        (int)((Send(tree, NativeMethods.TvmGetItemState, node, new IntPtr(NativeMethods.TvisStateImageMask)).ToInt64() >> 12) & 0xF);

    public IReadOnlyDictionary<IntPtr, long> Selections(IntPtr window)
    {
        Dictionary<IntPtr, long> selections = [];
        NativeMethods.EnumChildWindows(window, (child, _) =>
        {
            if (NativeMethods.IsWindowVisible(child) && SelectionOf(child) is { } selected)
            {
                selections[child] = selected;
            }

            return true;
        }, IntPtr.Zero);
        return selections;
    }

    private static long? SelectionOf(IntPtr window)
    {
        string className = ClassName(window);
        if (IsTree(className))
        {
            return SelectedNode(window).ToInt64();
        }

        if (className.Contains("SysListView32", StringComparison.OrdinalIgnoreCase))
        {
            return Send(window, NativeMethods.LvmGetNextItem, new IntPtr(-1), new IntPtr(NativeMethods.LvniSelected)).ToInt64();
        }

        return className.Contains("LISTBOX", StringComparison.OrdinalIgnoreCase)
            ? Send(window, NativeMethods.LbGetCurSel, IntPtr.Zero, IntPtr.Zero).ToInt64()
            : null;
    }

    private static bool IsTree(string className) => className.Contains("SysTreeView32", StringComparison.OrdinalIgnoreCase);

    private static IntPtr SelectedNode(IntPtr tree) =>
        Send(tree, NativeMethods.TvmGetNextItem, new IntPtr(NativeMethods.TvgnCaret), IntPtr.Zero);

    private static string ClassName(IntPtr window)
    {
        StringBuilder name = new(256);
        NativeMethods.GetClassName(window, name, name.Capacity);
        return name.ToString();
    }

    private static IntPtr Send(IntPtr window, int message, IntPtr wParam, IntPtr lParam) =>
        NativeMethods.SendMessage(window, message, wParam, lParam);
}
