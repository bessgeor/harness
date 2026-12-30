using Parity.Cases;

namespace Parity.Capture.Ui;

/// <summary>A running app with one character open, driven one action at a time.</summary>
internal interface IAppSession : IDisposable
{
    /// <summary>Brings the app's active window to the foreground, after raising the failure of an earlier action's call; throws <see cref="WindowActivationException"/>.</summary>
    void Activate();

    /// <summary>Selects a tab and waits until it is selected; throws <see cref="TabNotFoundException"/> if no tab has the name.</summary>
    void SelectTab(string tabName);

    void WaitForLabel(string label);

    void Wait(int milliseconds);

    /// <summary>Types a value into a control of the active window and leaves it; fails unless the control then holds exactly that value and held another before.</summary>
    void SetValue(string control, string value);

    /// <summary>Presses a button, toggles a check box or selects a radio button of the active window.</summary>
    void Click(string control);

    /// <summary>Selects an item of a list box, combo box or tree view of the active window; fails unless the selection changes to it.</summary>
    void SelectItem(string control, string item);

    /// <summary>Opens the context menu of a control of the active window and invokes one of its items.</summary>
    void ContextMenu(string control, string item);

    /// <summary>
    /// Opens the context menu of a control of the active window and closes it with nothing invoked; fails when none opens.
    /// The next capture shows the menu, and any other action but a wait forgets it.
    /// </summary>
    void ContextMenu(string control);

    /// <summary>
    /// Opens the menus along a path of a menu strip or of a control's context menu in the active window and closes them with
    /// nothing invoked; fails when one does not open. The next capture shows them, and any other action but a wait forgets them.
    /// </summary>
    void OpenMenu(string control, string path);

    /// <summary>Opens the menus along such a path and invokes its last item.</summary>
    void InvokeMenu(string control, string path);

    /// <summary>Presses the button with this role of the message box that is the active window; fails, leaving it open, when there is none.</summary>
    void AnswerMessageBox(MessageBoxButtonRole button);

    /// <summary>Saves the character with the app's Save command, closes the app and opens the saved file in a new process.</summary>
    void SaveReload();

    /// <summary>
    /// Rests the pointer on a control of the active window, for a tree view on its selected node, until its tooltip shows;
    /// fails when none does. The next capture shows the tooltip, and any other action but a wait takes the pointer back.
    /// </summary>
    void Hover(string control);

    /// <summary>
    /// Presses the primary mouse button once on the node <paramref name="item"/> of a tree view of the active window, which
    /// must not be selected before and must be after; without an item on the middle of a picture, after which another window
    /// must be active. The pointer goes back.
    /// </summary>
    void PointerClick(string control, string? item);

    /// <summary>Double-clicks a node or row of a tree view, list box or list view, after which another window must be active.</summary>
    void DoubleClick(string control, string item);

    /// <summary>
    /// Gives a control of the active window the keyboard focus and presses one key once: <c>Delete</c> or <c>Space</c> on a
    /// tree view, <c>Up</c>, <c>Down</c> or <c>Escape</c> on an edit box; fails unless the key has its effect.
    /// </summary>
    void PressKey(string control, string key);

    /// <summary>
    /// Closes the active dialog without pressing a button, as Alt+F4 does; fails when the active window is the main window or a
    /// message box, or when the dialog stays active.
    /// </summary>
    void CloseDialog();

    Bitmap Capture();

    /// <summary>Moves the focus as a capture does, without taking one; the app can open a window when a control loses it.</summary>
    void LeaveControl();

    /// <summary>Ends the app at once, from any thread, so that a call into it that waits for it returns.</summary>
    void Abort();

    /// <summary>The UI Automation tree of the active window as it is on screen, depth first with parent indexes.</summary>
    IReadOnlyList<Parity.Contracts.UiTree.UiNode> DescribeTree();
}
