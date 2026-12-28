namespace Parity.Cases;

/// <summary>
/// Opens the menus along a path of a menu strip or of a control's context menu, for the next capture to show. No item is
/// invoked.
/// </summary>
public sealed record OpenMenuAction(string Control, string Item) : ParityAction
{
    public override string Describe() => $"openMenu:{Control}={Item}";
}
