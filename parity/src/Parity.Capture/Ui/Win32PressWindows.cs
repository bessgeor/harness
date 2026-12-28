using System.Text;
using System.Windows.Automation;
using Parity.Capture.Interop;

namespace Parity.Capture.Ui;

/// <summary>
/// The pressed control through UI Automation, and its rows as the native control itself has them: UI Automation can give a
/// row's place in either pixels of a window Windows scales. A tree view and a list view take and answer their messages in
/// the app's memory; those of a list box Windows carries between the processes itself.
/// </summary>
internal sealed class Win32PressWindows(ControlFinder finder, WindowGeometry geometry, WindowActivator activator, IHoverWindows windows)
    : IPressWindows
{
    /// <summary>The longest text of a tree's node that is read, its end included.</summary>
    private const int TextLength = 1024;

    /// <summary>Where the text stands after a <c>TVITEM</c>, whose larger form, of a 64-bit process, has 56 bytes.</summary>
    private const int NodeText = 64;

    /// <summary>At least the size of a <c>TVHITTESTINFO</c> and of an <c>LVHITTESTINFO</c>, of which the point alone is filled in.</summary>
    private const int HitTestSize = 32;

    public void Activate(IntPtr window) => activator.Activate(window);

    public void EnsureForeground(IntPtr window)
    {
        if (NativeMethods.GetForegroundWindow() != window)
        {
            throw WindowActivator.Lost(window, "another window took the foreground before the mouse button was pressed");
        }
    }

    public PressTarget FindRow(Func<IntPtr> window, string control, string item, bool treeOnly)
    {
        IntPtr handle = Win32HoverWindows.KeepingPixels(() => new IntPtr(finder.Find(window, control).Current.NativeWindowHandle));
        if (KindOf(handle) is not { } kind || (treeOnly && kind != PressKind.Node))
        {
            throw new ActionFailedException(
                ActionFailureKind.WrongType,
                treeOnly ? $"'{control}' is not a tree view." : $"'{control}' is not a tree view, list box or list view.");
        }

        IntPtr row = (kind switch
        {
            PressKind.Node => FindNode(handle, item),
            PressKind.ListRow => FindListRow(handle, item),
            _ => FindViewRow(handle, item),
        }) ?? throw new ActionFailedException(ActionFailureKind.NoItem, $"'{control}' has no row '{item}'.");

        BringIntoView(handle, kind, row);
        // Asked once the row is in view, which moves it.
        (Rectangle own, Rectangle label) = geometry.InPixelsOf(handle, () => (geometry.GetWindowRectangle(handle), InView(handle, kind, row)));
        if (label.Width <= 0 || label.Height <= 0)
        {
            throw new ActionFailedException(ActionFailureKind.Other, $"The row '{item}' of '{control}' is not in view after it was scrolled to.");
        }

        Rectangle area = TreeNodeArea.OnScreen(
            label, Corner(handle), geometry.GetWindowRectangle(handle).Size, own.Size, $"The row '{item}' of '{control}'");
        return new PressTarget(handle, area, kind, row);
    }

    public IReadOnlyList<PressTarget> FindPictures(Func<IntPtr> window, string control)
    {
        List<(IntPtr Handle, ControlType Type)> found = Win32HoverWindows.KeepingPixels(() => finder.FindEach(window, control)
            .Select(element => (new IntPtr(element.Current.NativeWindowHandle), element.Current.ControlType))
            .ToList());
        if (!found.All(each => IsPicture(each.Handle, each.Type)))
        {
            throw new ActionFailedException(
                ActionFailureKind.WrongType,
                $"'{control}' is not a picture, which alone is pressed without item; a tree view, list box or list view takes the text of a row.");
        }

        return [.. found.Select(each => new PressTarget(each.Handle, geometry.GetWindowRectangle(each.Handle), PressKind.Picture))];
    }

    public Rectangle VisibleBounds(IntPtr window) => windows.VisibleBounds(window);

    public bool Reaches(IntPtr control, Point point) => windows.Reaches(control, point);

    public IReadOnlyList<TooltipWindow> Tooltips(int processId) => windows.Tooltips(processId);

    public bool Hits(PressTarget target, Point point)
    {
        if (target.Kind == PressKind.Picture)
        {
            return true;
        }

        // By Windows' own conversion, not by the scale the row was placed with, which would cancel a wrong one out.
        NativeMethods.PointStruct logical = new() { X = point.X, Y = point.Y };
        if (!NativeMethods.PhysicalToLogicalPointForPerMonitorDPI(target.Control, ref logical))
        {
            throw new ActionFailedException(
                ActionFailureKind.Other, $"PhysicalToLogicalPointForPerMonitorDPI refused {point}, so which row is there is unknown.");
        }

        return geometry.InPixelsOf(target.Control, () =>
        {
            Point corner = Corner(target.Control);
            NativeMethods.PointStruct client = new() { X = logical.X - corner.X, Y = logical.Y - corner.Y };
            if (target.Kind == PressKind.ListRow)
            {
                // The low word is the nearest row, the high word says that the point is outside the list.
                long found = Send(target.Control, NativeMethods.LbItemFromPoint, IntPtr.Zero, new IntPtr((client.Y << 16) | (client.X & 0xFFFF))).ToInt64();
                return ((found >> 16) & 0xFFFF) == 0 && (found & 0xFFFF) == target.Row.ToInt64();
            }

            using AppMemory memory = new(target.Control, HitTestSize);
            int message = target.Kind == PressKind.Node ? NativeMethods.TvmHitTest : NativeMethods.LvmHitTest;
            return memory.TryWrite(0, new byte[HitTestSize])
                && memory.TryWrite(client)
                && Send(target.Control, message, IntPtr.Zero, memory.Address).ToInt64() == target.Row.ToInt64();
        });
    }

    public bool IsSelected(PressTarget node) => Next(node.Control, NativeMethods.TvgnCaret, IntPtr.Zero) == node.Row;

    /// <summary>
    /// A picture box has no mark of its own outside the app. It is a window of no native class, unlike a label, button or
    /// text box, which UI Automation calls a pane or an image, with no window inside it. An empty panel or a control that
    /// draws itself looks the same.
    /// </summary>
    private static bool IsPicture(IntPtr window, ControlType type) =>
        window != IntPtr.Zero
        && (type == ControlType.Pane || type == ControlType.Image)
        && ClassName(window).StartsWith("WindowsForms10.Window.", StringComparison.OrdinalIgnoreCase)
        && NativeMethods.GetWindow(window, NativeMethods.GwChild) == IntPtr.Zero;

    private static string ClassName(IntPtr window)
    {
        StringBuilder name = new(256);
        NativeMethods.GetClassName(window, name, name.Capacity);
        return name.ToString();
    }

    /// <summary>The kind of the rows of a window, by its class, which keeps the native class's name in it; null for one without.</summary>
    private static PressKind? KindOf(IntPtr window)
    {
        string className = ClassName(window);
        return className.Contains("SysTreeView32", StringComparison.OrdinalIgnoreCase) ? PressKind.Node
            : className.Contains("SysListView32", StringComparison.OrdinalIgnoreCase) ? PressKind.ViewRow
            : className.Contains("LISTBOX", StringComparison.OrdinalIgnoreCase) ? PressKind.ListRow
            : null;
    }

    /// <summary>The first node with the text, a node before its children and those before its next sibling, as UI Automation orders them.</summary>
    private static IntPtr? FindNode(IntPtr tree, string item)
    {
        using AppMemory memory = new(tree, NodeText + (TextLength * sizeof(char)));
        Stack<IntPtr> later = new();
        IntPtr node = Next(tree, NativeMethods.TvgnRoot, IntPtr.Zero);
        while (node != IntPtr.Zero)
        {
            if (string.Equals(TextOf(memory, tree, node), item, StringComparison.Ordinal))
            {
                return node;
            }

            IntPtr child = Next(tree, NativeMethods.TvgnChild, node);
            IntPtr sibling = Next(tree, NativeMethods.TvgnNext, node);
            if (child != IntPtr.Zero)
            {
                if (sibling != IntPtr.Zero)
                {
                    later.Push(sibling);
                }

                node = child;
            }
            else
            {
                node = sibling != IntPtr.Zero ? sibling : later.TryPop(out IntPtr next) ? next : IntPtr.Zero;
            }
        }

        return null;
    }

    private static IntPtr Next(IntPtr tree, int relation, IntPtr node) =>
        Send(tree, NativeMethods.TvmGetNextItem, new IntPtr(relation), node);

    /// <summary>A node's text through a <c>TVITEM</c> laid out as the app's process has it; null when the tree does not tell it.</summary>
    private static string? TextOf(AppMemory memory, IntPtr tree, IntPtr node)
    {
        byte[] item = new byte[NodeText + (TextLength * sizeof(char))];
        BitConverter.TryWriteBytes(item.AsSpan(0), NativeMethods.TvifText | NativeMethods.TvifHandle);
        long text = memory.Address.ToInt64() + NodeText;
        if (memory.Is32Bit)
        {
            BitConverter.TryWriteBytes(item.AsSpan(4), (int)node.ToInt64());
            BitConverter.TryWriteBytes(item.AsSpan(16), (int)text);
            BitConverter.TryWriteBytes(item.AsSpan(20), TextLength);
        }
        else
        {
            BitConverter.TryWriteBytes(item.AsSpan(8), node.ToInt64());
            BitConverter.TryWriteBytes(item.AsSpan(24), text);
            BitConverter.TryWriteBytes(item.AsSpan(32), TextLength);
        }

        if (!memory.TryWrite(0, item) || Send(tree, NativeMethods.TvmGetItem, IntPtr.Zero, memory.Address) == IntPtr.Zero)
        {
            return null;
        }

        string read = Encoding.Unicode.GetString(memory.Read(NodeText, TextLength * sizeof(char)));
        int end = read.IndexOf('\0', StringComparison.Ordinal);
        return end < 0 ? read : read[..end];
    }

    private static IntPtr? FindListRow(IntPtr list, string item)
    {
        int count = (int)Send(list, NativeMethods.LbGetCount, IntPtr.Zero, IntPtr.Zero);
        for (int row = 0; row < count; row++)
        {
            int length = (int)Send(list, NativeMethods.LbGetTextLength, new IntPtr(row), IntPtr.Zero);
            // Room to spare: the message takes no size, and the length can be that of another encoding.
            StringBuilder text = new((Math.Max(length, 0) * 2) + TextLength);
            NativeMethods.SendMessage(list, NativeMethods.LbGetText, new IntPtr(row), text);
            if (string.Equals(text.ToString(), item, StringComparison.Ordinal))
            {
                return new IntPtr(row);
            }
        }

        return null;
    }

    private static IntPtr? FindViewRow(IntPtr list, string item)
    {
        int count = (int)Send(list, NativeMethods.LvmGetItemCount, IntPtr.Zero, IntPtr.Zero);
        using AppMemory memory = new(list, CurrentTimeLists.MemorySize);
        for (int row = 0; row < count; row++)
        {
            if (string.Equals(CurrentTimeLists.Read(memory, list, row, 0), item, StringComparison.Ordinal))
            {
                return new IntPtr(row);
            }
        }

        return null;
    }

    /// <summary>Scrolls to the row, and a tree opens the nodes it lies under.</summary>
    private static void BringIntoView(IntPtr control, PressKind kind, IntPtr row)
    {
        _ = kind switch
        {
            PressKind.Node => Send(control, NativeMethods.TvmEnsureVisible, IntPtr.Zero, row),
            PressKind.ListRow => Send(control, NativeMethods.LbSetTopIndex, row, IntPtr.Zero),
            _ => Send(control, NativeMethods.LvmEnsureVisible, row, IntPtr.Zero),
        };
    }

    /// <summary>
    /// The part of the row's label inside the client area, from that area's corner and in the control's own pixels; runs in
    /// those.
    /// </summary>
    private static Rectangle InView(IntPtr control, PressKind kind, IntPtr row)
    {
        Rectangle label = kind switch
        {
            PressKind.Node => NodeLabel(control, row),
            PressKind.ListRow => ListLabel(control, row),
            _ => ViewLabel(control, row),
        };
        return NativeMethods.GetClientRect(control, out NativeMethods.Rect client)
            ? Rectangle.Intersect(label, Rectangle.FromLTRB(client.Left, client.Top, client.Right, client.Bottom))
            : throw new InvalidOperationException($"GetClientRect failed for the window {control}.");
    }

    private static Rectangle NodeLabel(IntPtr tree, IntPtr node)
    {
        using AppMemory memory = new(tree, HitTestSize);
        // TVM_GETITEMRECT takes the node's handle in the first bytes of the rectangle it fills.
        if (!(memory.Is32Bit ? memory.TryWrite((int)node.ToInt64()) : memory.TryWrite(node.ToInt64()))
            || Send(tree, NativeMethods.TvmGetItemRect, new IntPtr(1), memory.Address) == IntPtr.Zero)
        {
            throw Unplaced(tree);
        }

        return ToRectangle(memory.Read<NativeMethods.Rect>());
    }

    private static Rectangle ListLabel(IntPtr list, IntPtr row)
    {
        NativeMethods.Rect rect = default;
        return NativeMethods.SendMessageRect(list, NativeMethods.LbGetItemRect, row, ref rect).ToInt64() >= 0
            ? ToRectangle(rect)
            : throw Unplaced(list);
    }

    /// <summary>
    /// The label of the first column, no wider than its text: the label of a report's row is as wide as the column, where the
    /// mouse right of the text finds no row.
    /// </summary>
    private static Rectangle ViewLabel(IntPtr list, IntPtr row)
    {
        using AppMemory memory = new(list, CurrentTimeLists.MemorySize);
        if (!memory.TryWrite(new NativeMethods.Rect { Left = NativeMethods.LvirLabel })
            || Send(list, NativeMethods.LvmGetItemRect, row, memory.Address) == IntPtr.Zero)
        {
            throw Unplaced(list);
        }

        Rectangle label = ToRectangle(memory.Read<NativeMethods.Rect>());
        string text = CurrentTimeLists.Read(memory, list, (int)row, 0);
        int width = memory.TryWrite(0, Encoding.Unicode.GetBytes(text + '\0'))
            ? (int)Send(list, NativeMethods.LvmGetStringWidth, IntPtr.Zero, memory.Address)
            : 0;
        return width > 0 && width < label.Width ? label with { Width = width } : label;
    }

    private static ActionFailedException Unplaced(IntPtr control) =>
        new(ActionFailureKind.Other, $"The window {control} does not tell where its row is.");

    private static Rectangle ToRectangle(NativeMethods.Rect rect) => Rectangle.FromLTRB(rect.Left, rect.Top, rect.Right, rect.Bottom);

    private static Point Corner(IntPtr window)
    {
        NativeMethods.PointStruct corner = default;
        return NativeMethods.ClientToScreen(window, ref corner)
            ? new Point(corner.X, corner.Y)
            : throw new InvalidOperationException($"ClientToScreen failed for the window {window}.");
    }

    private static IntPtr Send(IntPtr window, int message, IntPtr wParam, IntPtr lParam) =>
        NativeMethods.SendMessage(window, message, wParam, lParam);
}
