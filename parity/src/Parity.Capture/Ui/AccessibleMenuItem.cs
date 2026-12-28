using System.Windows.Automation;
using Parity.Capture.Interop;

namespace Parity.Capture.Ui;

/// <summary>
/// A menu item through MSAA. WinForms answers it with every item a menu or strip shows, by index, where a UI Automation
/// walk from one item to the next can end at a hidden item and leave out the ones after it.
/// </summary>
internal sealed class AccessibleMenuItem(IntPtr handle, IAccessible menu, IAccessible item)
{
    private const int Self = 0;
    private const int MenuItemRole = 12;
    private const int UnavailableState = 0x1;
    private const int FocusedState = 0x4;
    private const int InvisibleOrOffscreenState = 0x8000 | 0x10000;
    private const int FocusableState = 0x100000;

    public string Name => ControlFinder.WithoutAccelerators(item.GetAccName(Self) ?? string.Empty);

    /// <summary>An older WinForms reports a disabled item only as one that cannot take the focus.</summary>
    public bool Enabled => (State & (UnavailableState | FocusableState)) == FocusableState;

    public bool OnScreen => (State & InvisibleOrOffscreenState) == 0 && !Location(item).IsEmpty;

    public bool Focused => (State & FocusedState) != 0;

    /// <summary>
    /// An older WinForms, as under the app, reports a closed drop-down's items through MSAA. A current one reports none
    /// until it is open, but its UI Automation element of the item offers the expand pattern. Neither presses the item.
    /// </summary>
    public bool HasDropDown => item.AccChildCount > 0
        || UiaContextMenu.TopItems(AutomationElement.FromHandle(handle)).Any(element =>
            ControlFinder.WithoutAccelerators(element.Current.Name) == Name
            && element.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out _));

    /// <summary>
    /// The item's rectangle on the screen, measured against <paramref name="window"/>, the rectangle of its menu's window,
    /// since MSAA may answer in the app's own pixels.
    /// </summary>
    public Rectangle BoundsIn(Rectangle window)
    {
        Rectangle own = Location(menu);
        Rectangle inner = Location(item);
        if (own.IsEmpty)
        {
            return inner;
        }

        double across = (double)window.Width / own.Width;
        double down = (double)window.Height / own.Height;
        return new Rectangle(
            window.X + (int)Math.Round((inner.X - own.X) * across),
            window.Y + (int)Math.Round((inner.Y - own.Y) * down),
            (int)Math.Round(inner.Width * across),
            (int)Math.Round(inner.Height * down));
    }

    private static Rectangle Location(IAccessible accessible)
    {
        accessible.AccLocation(out int left, out int top, out int width, out int height, Self);
        return new Rectangle(left, top, width, height);
    }

    private int State => Convert.ToInt32(item.GetAccState(Self), System.Globalization.CultureInfo.InvariantCulture);

    /// <summary>Shows the drop-down of an item that has one and clicks any other.</summary>
    public void Press() => item.AccDoDefaultAction(Self);

    /// <summary>As <see cref="Of"/>, but a window without an MSAA object fails the action rather than showing no items.</summary>
    public static IReadOnlyList<AccessibleMenuItem> In(IntPtr window) => Of(window)
        ?? throw new ActionFailedException(ActionFailureKind.Other, $"The menu window {window} gave no MSAA object, so its items cannot be read.");

    /// <summary>The menu items of the menu or strip window, in order; null when the window gives no MSAA object.</summary>
    public static IReadOnlyList<AccessibleMenuItem>? Of(IntPtr window)
    {
        Guid iid = NativeMethods.IAccessibleGuid;
        if (NativeMethods.AccessibleObjectFromWindow(window, NativeMethods.ObjidClient, ref iid, out object found) != 0
            || found is not IAccessible menu)
        {
            return null;
        }

        return Enumerable.Range(1, Math.Max(0, menu.AccChildCount))
            .Select(childId => menu.GetAccChild(childId))
            .OfType<IAccessible>()
            .Where(child => Convert.ToInt32(child.GetAccRole(Self), System.Globalization.CultureInfo.InvariantCulture) == MenuItemRole)
            .Select(child => new AccessibleMenuItem(window, menu, child))
            .ToList();
    }
}
