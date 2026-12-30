namespace Parity.Cases;

/// <summary>One character fixture with the expanded actions to run on it.</summary>
public sealed record ParityCase(
    string Name,
    string CharacterFile,
    string CharacterPath,
    string Mode,
    IReadOnlyList<ParityAction> Actions)
{
    /// <summary>
    /// Whether the case acts on the app (edits, clicks, selects, presses a mouse button or a key, shows or opens a menu or
    /// invokes an item of one, answers a message box, closes a dialog or saves), so that it may change the character and each
    /// side needs its own copy of the fixture.
    /// </summary>
    public bool Acts => Actions.Any(action => action is SetValueAction or ClickAction or SelectItemAction or ContextMenuAction
        or ShowContextMenuAction or OpenMenuAction or InvokeMenuAction or AnswerMessageBoxAction or SaveReloadAction
        or PointerClickAction or DoubleClickAction or PressKeyAction or CloseDialogAction);
}
