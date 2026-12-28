using Parity.Cases;

namespace Parity.Capture.Ui;

/// <summary>
/// Edits values, presses buttons, selects items, opens menus and invokes their items and answers message boxes of the
/// active window, never with the pointer. Each check that the action changed something is part of it, and each failure it
/// detects names its <see cref="ActionFailureKind"/>.
/// </summary>
internal sealed class ControlActions(IControlAccess access)
{
    /// <summary>
    /// Sets the text of a text box, or of the edit box of a numeric up-down or combo box, and leaves the control with
    /// Tab, so a control that takes its value when it loses focus takes it. Fails when nothing changes or the control
    /// does not hold exactly the value afterwards.
    /// </summary>
    public void SetValue(ActionContext context, string control, string value)
    {
        IValueBox box = access.FindValueBox(context.ActiveWindow, control);
        string before = box.Value;
        if (string.Equals(before, value, StringComparison.Ordinal))
        {
            throw new ActionFailedException(
                ActionFailureKind.NoChange, $"'{control}' already holds '{value}', so setting it would change nothing.");
        }

        box.Focus();
        if (context.Caller.Run($"setValue:{control}", () => box.Set(value), context.CurrentWindow, DialogSafeCaller.Timeout))
        {
            box.LeaveWithTab();
        }

        context.Settle();
        string after = box.Value;
        if (!string.Equals(after, value, StringComparison.Ordinal))
        {
            throw new ActionFailedException(
                string.Equals(after, before, StringComparison.Ordinal) ? ActionFailureKind.NoChange : ActionFailureKind.Other,
                $"'{control}' holds '{after}' after it was set to '{value}'.");
        }
    }

    /// <summary>
    /// Invokes a button, toggles a check box or selects a radio button. A radio button must not be selected before and,
    /// when the call returned, must be selected afterwards.
    /// </summary>
    public void Click(ActionContext context, string control)
    {
        ControlPress press = access.FindPress(context.ActiveWindow, control)
            ?? throw new ActionFailedException(ActionFailureKind.WrongType, $"'{control}' can be neither invoked, toggled nor selected.");
        if (press.Selected?.Invoke() == true)
        {
            throw new ActionFailedException(
                ActionFailureKind.NoChange, $"The radio button '{control}' is already selected, so selecting it would change nothing.");
        }

        bool returned = context.Caller.Run($"click:{control}", press.Press, context.CurrentWindow, DialogSafeCaller.Timeout);
        context.Settle();
        if (returned && press.Selected is { } selected && !selected())
        {
            throw new ActionFailedException(ActionFailureKind.NoChange, $"The radio button '{control}' is not selected after selecting it.");
        }
    }

    /// <summary>Selects the item named <paramref name="item"/> among the control's descendants; it must not be selected before and must be after.</summary>
    public void SelectItem(ActionContext context, string control, string item)
    {
        using ISelectableItem target = access.FindItem(context.ActiveWindow, control, item);
        if (target.IsSelected)
        {
            throw new ActionFailedException(
                ActionFailureKind.NoChange, $"'{item}' is already selected in '{control}', so selecting it would change nothing.");
        }

        context.Caller.Run($"selectItem:{control}={item}", target.Select, context.CurrentWindow, DialogSafeCaller.Timeout);
        context.Settle();
        if (!target.IsSelected)
        {
            throw new ActionFailedException(ActionFailureKind.NoChange, $"'{item}' is not selected in '{control}' after selecting it.");
        }
    }

    /// <summary>
    /// Opens the control's context menu and invokes the menu item named <paramref name="item"/>. A menu without that
    /// item is closed before the action fails.
    /// </summary>
    public void ContextMenu(ActionContext context, string control, string item)
    {
        IContextMenu menu = access.OpenContextMenu(context, control);
        Action? invoke = menu.Entries.FirstOrDefault(entry => string.Equals(entry.Name, item, StringComparison.Ordinal))?.Invoke;
        if (invoke is null)
        {
            string names = string.Join(", ", menu.Entries.Select(entry => $"'{entry.Name}'"));
            menu.Close();
            throw new ActionFailedException(
                ActionFailureKind.NoItem,
                $"The context menu of '{control}' has no item '{item}' that can be invoked; it has {(names.Length == 0 ? "no items" : names)}.");
        }

        context.Caller.Run($"contextMenu:{control}={item}", invoke, context.CurrentWindow, DialogSafeCaller.Timeout);
        context.Settle();
    }

    /// <summary>
    /// Opens the control's context menu, reads and pictures it and closes it again with nothing invoked; the caller
    /// disposes the picture. A menu that cannot be read or pictured is closed before the action fails, and the action
    /// fails when the menu stays on screen after it was closed.
    /// </summary>
    public ShownMenu ShowMenu(ActionContext context, string control)
    {
        IContextMenu menu = access.OpenContextMenu(context, control);
        ShownMenu shown;
        try
        {
            shown = menu.Read();
        }
        catch
        {
            menu.Close();
            throw;
        }

        try
        {
            menu.Close();
            context.Settle();
            if (!menu.WaitUntilClosed())
            {
                throw new ActionFailedException(
                    ActionFailureKind.Other, $"The context menu of '{control}' is still on screen after Escape was pressed to close it.");
            }
        }
        catch
        {
            shown.Picture.Dispose();
            throw;
        }

        return shown;
    }

    /// <summary>
    /// Opens the menus along <paramref name="path"/>, from the menu strip <paramref name="control"/> or from the context menu
    /// of that control, reads and pictures every open menu, outermost first, and closes them again with nothing invoked;
    /// the caller disposes the pictures. The last item of the path must open a drop-down. A text that names no item or
    /// several of its menu, an item that is disabled or off screen and a menu that does not open fail the action; whatever
    /// was opened is closed first, and the action fails when something stays open.
    /// </summary>
    public IReadOnlyList<ShownMenu> OpenMenu(ActionContext context, string control, string path)
    {
        IMenuStrip? strip = access.FindMenuStrip(context, control);
        OpenMenus menus = new(context, strip);
        List<ShownMenu> shown = [];
        try
        {
            Descend(context, control, MenuPath.Parts(path), strip, menus);
            foreach (IContextMenu menu in menus.Menus)
            {
                shown.Add(menu.Read());
            }
        }
        catch
        {
            shown.ForEach(menu => menu.Picture.Dispose());
            menus.Close();
            throw;
        }

        try
        {
            EnsureClosed(menus, control, path);
        }
        catch
        {
            shown.ForEach(menu => menu.Picture.Dispose());
            throw;
        }

        return shown;
    }

    /// <summary>
    /// Opens the menus along <paramref name="path"/> as <see cref="OpenMenu"/> does and invokes its last item, which must
    /// open no drop-down. On a menu strip the path has at least two parts: an item right on the strip is not invoked. A menu
    /// the item leaves open is closed, unless another window has become active. While the same window is active, the action
    /// fails when the item opened a drop-down instead of being clicked, or a window that no capture would show.
    /// </summary>
    public void InvokeMenu(ActionContext context, string control, string path)
    {
        IReadOnlyList<string> parts = MenuPath.Parts(path);
        IMenuStrip? strip = access.FindMenuStrip(context, control);
        if (strip is not null && parts.Count < 2)
        {
            throw new ActionFailedException(
                ActionFailureKind.WrongType, $"'{path}' names an item right on the menu strip '{control}'; only an item of a drop-down is invoked.");
        }

        OpenMenus menus = new(context, strip);
        try
        {
            IReadOnlyList<PathItem> level = Descend(context, control, parts.SkipLast(1), strip, menus);
            PathItem item = Find(level, parts[^1], control);
            if (item.Open is not null)
            {
                throw new ActionFailedException(
                    ActionFailureKind.WrongType, $"'{item.Name}' in the menu of '{control}' opens a drop-down; openMenu opens it.");
            }

            Action invoke = item.Invoke
                ?? throw new ActionFailedException(ActionFailureKind.WrongType, $"'{item.Name}' in the menu of '{control}' cannot be invoked.");
            Func<OpenedSince> watch = access.WatchWindows(context);
            context.Caller.Run($"invokeMenu:{control}={path}", invoke, context.CurrentWindow, DialogSafeCaller.Timeout);
            context.Settle();
            OpenedSince opened = menus.WindowStillActive ? watch() : new(null, null);
            if (opened.Menu is { } dropDown)
            {
                menus.Add(dropDown);
                throw new ActionFailedException(
                    ActionFailureKind.WrongType, $"'{item.Name}' in the menu of '{control}' opened a drop-down instead of being clicked.");
            }

            if (opened.Window is { } title)
            {
                throw new ActionFailedException(
                    ActionFailureKind.Other,
                    $"'{item.Name}' in the menu of '{control}' opened the window '{title}', which takes no input from the app's window, so no capture shows it.");
            }
        }
        catch
        {
            menus.Close();
            throw;
        }

        if (menus.WindowStillActive)
        {
            EnsureClosed(menus, control, path);
        }
    }

    /// <summary>
    /// Opens the drop-down of each item <paramref name="parts"/> name, starting at the strip's items, or else at those of
    /// the control's context menu, which is opened first; returns the items of the last menu.
    /// </summary>
    private IReadOnlyList<PathItem> Descend(ActionContext context, string control, IEnumerable<string> parts, IMenuStrip? strip, OpenMenus menus)
    {
        IReadOnlyList<PathItem> level = strip?.Items ?? menus.Add(access.OpenContextMenu(context, control)).Items;
        foreach (string part in parts)
        {
            PathItem item = Find(level, part, control);
            Func<IContextMenu> open = item.Open
                ?? throw new ActionFailedException(ActionFailureKind.WrongType, $"'{part}' in the menu of '{control}' has no drop-down to open.");
            level = menus.Add(open()).Items;
        }

        return level;
    }

    /// <summary>The only item of a menu with the text, which is enabled and on screen.</summary>
    private static PathItem Find(IReadOnlyList<PathItem> level, string text, string control)
    {
        List<PathItem> named = level.Where(item => string.Equals(item.Name, text, StringComparison.Ordinal)).ToList();
        if (named.Count != 1)
        {
            // A recent file's item is a path on this machine, which no message repeats.
            string names = string.Join(", ", level.Select(item => item.Name.Contains(Path.DirectorySeparatorChar, StringComparison.Ordinal) ? "a file" : $"'{item.Name}'"));
            throw new ActionFailedException(
                ActionFailureKind.NoItem,
                $"A menu of '{control}' has {(named.Count == 0 ? "no item" : $"{named.Count} items")} '{text}'; " +
                $"it has {(names.Length == 0 ? "no items" : names)}.");
        }

        PathItem found = named[0];
        return found.Enabled && found.OnScreen
            ? found
            : throw new ActionFailedException(
                ActionFailureKind.NotFound, $"'{text}' in a menu of '{control}' is {(found.Enabled ? "off screen" : "disabled")}.");
    }

    private static void EnsureClosed(OpenMenus menus, string control, string path)
    {
        if (!menus.Close())
        {
            throw new ActionFailedException(
                ActionFailureKind.Other,
                $"A menu of '{control}' or a selected item of it is still on screen after Escape was pressed to close '{path}'.");
        }
    }

    /// <summary>
    /// Presses the button with the role <paramref name="button"/> of the message box that is the active window. A window
    /// that is no message box, or a message box without that button, is left open and the action fails.
    /// </summary>
    public void AnswerMessageBox(ActionContext context, MessageBoxButtonRole button)
    {
        Action press = access.FindMessageBoxButton(context.ActiveWindow(), button);
        context.Caller.Run($"answerMessageBox:{button}", press, context.CurrentWindow, DialogSafeCaller.Timeout);
        context.Settle();
    }
}
