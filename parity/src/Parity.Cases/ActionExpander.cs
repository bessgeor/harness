using Parity.Contracts.ParityCases;

namespace Parity.Cases;

/// <summary>
/// Expands <c>include</c> actions and maps contract actions to the domain model, enforcing the
/// per-type fields that the schema cannot express.
/// </summary>
public sealed class ActionExpander
{
    public IReadOnlyList<ParityAction> Expand(
        IReadOnlyList<CaseAction> actions,
        IReadOnlyDictionary<string, List<CaseAction>> sequences,
        string context)
    {
        List<ParityAction> expanded = [];
        Append(actions, sequences, context, [], expanded);
        return expanded;
    }

    private static void Append(
        IReadOnlyList<CaseAction> actions,
        IReadOnlyDictionary<string, List<CaseAction>> sequences,
        string context,
        List<string> includeStack,
        List<ParityAction> expanded)
    {
        for (int index = 0; index < actions.Count; index++)
        {
            CaseAction action = actions[index];
            string location = $"{context}[{index}]";
            if (action.Type != CaseActionType.Include)
            {
                expanded.Add(Map(action, location));
                continue;
            }

            Allow(action, location, name: true);
            string sequenceName = action.Name!;
            if (includeStack.Contains(sequenceName, StringComparer.Ordinal))
            {
                throw new InvalidDataException(
                    $"{location}: sequence '{sequenceName}' includes itself ({string.Join(" -> ", includeStack)} -> {sequenceName}).");
            }

            if (!sequences.TryGetValue(sequenceName, out List<CaseAction>? sequence))
            {
                throw new InvalidDataException($"{location}: unknown sequence '{sequenceName}'.");
            }

            includeStack.Add(sequenceName);
            Append(sequence, sequences, $"sequences.{sequenceName}", includeStack, expanded);
            includeStack.RemoveAt(includeStack.Count - 1);
        }
    }

    private static ParityAction Map(CaseAction action, string location)
    {
        switch (action.Type)
        {
            case CaseActionType.SelectTab:
                Allow(action, location, name: true, optional: true);
                return new SelectTabAction(action.Name!, action.Optional ?? false);
            case CaseActionType.WaitFor:
                Allow(action, location, label: true);
                return new WaitForAction(action.Label!);
            case CaseActionType.Wait:
                Allow(action, location, milliseconds: true);
                long milliseconds = action.Milliseconds!.Value;
                if (milliseconds is < 0 or > int.MaxValue)
                {
                    throw new InvalidDataException($"{location}: milliseconds {milliseconds} is outside 0..{int.MaxValue}.");
                }

                return new WaitAction((int)milliseconds);
            case CaseActionType.Capture:
                Allow(action, location, name: true);
                return new CaptureAction(action.Name!);
            case CaseActionType.SetValue:
                Allow(action, location, control: true, value: true);
                return new SetValueAction(action.Control!, action.Value!);
            case CaseActionType.Click:
                Allow(action, location, control: true);
                return new ClickAction(action.Control!);
            case CaseActionType.SelectItem:
                Allow(action, location, control: true, item: true);
                return new SelectItemAction(action.Control!, action.Item!);
            case CaseActionType.ContextMenu:
                // Without an item the menu is only opened and shown.
                Allow(action, location, control: true, item: action.Item is not null);
                return action.Item is null ? new ShowContextMenuAction(action.Control!) : new ContextMenuAction(action.Control!, action.Item);
            case CaseActionType.OpenMenu:
                AllowPath(action, location);
                return new OpenMenuAction(action.Control!, action.Item!);
            case CaseActionType.InvokeMenu:
                AllowPath(action, location);
                return new InvokeMenuAction(action.Control!, action.Item!);
            case CaseActionType.AnswerMessageBox:
                Allow(action, location, button: true);
                return new AnswerMessageBoxAction(Role(action.Button!.Value));
            case CaseActionType.SaveReload:
                Allow(action, location);
                return new SaveReloadAction();
            case CaseActionType.CloseDialog:
                Allow(action, location);
                return new CloseDialogAction();
            case CaseActionType.Hover:
                Allow(action, location, control: true);
                return new HoverAction(action.Control!);
            case CaseActionType.PointerClick:
                // Without an item the press is on the middle of a picture.
                AllowPointer(action, location, item: action.Item is not null);
                return new PointerClickAction(action.Control!, action.Item);
            case CaseActionType.DoubleClick:
                AllowPointer(action, location, item: true);
                return new DoubleClickAction(action.Control!, action.Item!);
            case CaseActionType.PressKey:
                AllowPointer(action, location, item: true);
                if (!PressKeyAction.Names.Contains(action.Item!, StringComparer.Ordinal))
                {
                    throw new InvalidDataException(
                        $"{location}: 'pressKey' presses only {string.Join(", ", PressKeyAction.Names)}, not '{action.Item}'.");
                }

                return new PressKeyAction(action.Control!, action.Item!);
            default:
                throw new InvalidDataException($"{location}: action type {action.Type} cannot be mapped.");
        }
    }

    /// <summary>
    /// Requires a control and a path of item texts. No part of the path may be blank, and neither field may hold '=', which
    /// parts them where an action is named.
    /// </summary>
    private static void AllowPath(CaseAction action, string location)
    {
        Allow(action, location, control: true, item: true);
        if (action.Control!.Contains('=') || action.Item!.Contains('='))
        {
            throw new InvalidDataException($"{location}: '{Wire(action.Type)}' takes no '=' in 'control' or 'item'.");
        }

        if (MenuPath.Parts(action.Item).Any(string.IsNullOrWhiteSpace))
        {
            throw new InvalidDataException(
                $"{location}: '{Wire(action.Type)}' takes a path of item texts joined by '{MenuPath.Separator}', none of them empty: '{action.Item}'.");
        }
    }

    /// <summary>
    /// The rule of a press of the mouse or of a key: requires a control, and an item where the action takes one. Neither may
    /// be blank, and the control may not hold '=', which parts it from the item where an action is named; an item may hold one.
    /// </summary>
    private static void AllowPointer(CaseAction action, string location, bool item)
    {
        Allow(action, location, control: true, item: item);
        if (action.Control!.Contains('=') || string.IsNullOrWhiteSpace(action.Control) || (item && string.IsNullOrWhiteSpace(action.Item)))
        {
            throw new InvalidDataException(
                $"{location}: '{Wire(action.Type)}' takes no '=' in 'control', and neither 'control' nor 'item' may be blank.");
        }
    }

    /// <summary>Requires exactly the listed fields; <c>optional</c> is allowed where listed, never required.</summary>
    private static void Allow(
        CaseAction action,
        string location,
        bool name = false,
        bool label = false,
        bool milliseconds = false,
        bool optional = false,
        bool control = false,
        bool value = false,
        bool item = false,
        bool button = false)
    {
        Check(location, action.Type, "name", name, action.Name is not null);
        Check(location, action.Type, "label", label, action.Label is not null);
        Check(location, action.Type, "milliseconds", milliseconds, action.Milliseconds is not null);
        Check(location, action.Type, "control", control, action.Control is not null);
        Check(location, action.Type, "value", value, action.Value is not null);
        Check(location, action.Type, "item", item, action.Item is not null);
        Check(location, action.Type, "button", button, action.Button is not null);
        if (!optional && action.Optional is not null)
        {
            throw new InvalidDataException($"{location}: '{Wire(action.Type)}' does not take 'optional'.");
        }
    }

    private static void Check(string location, CaseActionType type, string field, bool expected, bool present)
    {
        if (expected && !present)
        {
            throw new InvalidDataException($"{location}: '{Wire(type)}' requires '{field}'.");
        }

        if (!expected && present)
        {
            throw new InvalidDataException($"{location}: '{Wire(type)}' does not take '{field}'.");
        }
    }

    private static MessageBoxButtonRole Role(MessageBoxButton button) => button switch
    {
        MessageBoxButton.Ok => MessageBoxButtonRole.OK,
        MessageBoxButton.Cancel => MessageBoxButtonRole.Cancel,
        MessageBoxButton.Abort => MessageBoxButtonRole.Abort,
        MessageBoxButton.Retry => MessageBoxButtonRole.Retry,
        MessageBoxButton.Ignore => MessageBoxButtonRole.Ignore,
        MessageBoxButton.Yes => MessageBoxButtonRole.Yes,
        MessageBoxButton.No => MessageBoxButtonRole.No,
        _ => throw new InvalidDataException($"button {button} cannot be mapped."),
    };

    private static string Wire(CaseActionType type) => type switch
    {
        CaseActionType.SelectTab => "selectTab",
        CaseActionType.WaitFor => "waitFor",
        CaseActionType.Wait => "wait",
        CaseActionType.Capture => "capture",
        CaseActionType.Include => "include",
        CaseActionType.SetValue => "setValue",
        CaseActionType.Click => "click",
        CaseActionType.SelectItem => "selectItem",
        CaseActionType.ContextMenu => "contextMenu",
        CaseActionType.OpenMenu => "openMenu",
        CaseActionType.InvokeMenu => "invokeMenu",
        CaseActionType.AnswerMessageBox => "answerMessageBox",
        CaseActionType.SaveReload => "saveReload",
        CaseActionType.Hover => "hover",
        CaseActionType.PointerClick => "pointerClick",
        CaseActionType.DoubleClick => "doubleClick",
        CaseActionType.PressKey => "pressKey",
        CaseActionType.CloseDialog => "closeDialog",
        _ => type.ToString(),
    };
}
