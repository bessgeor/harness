namespace Parity.Cases;

/// <summary>Double-clicks the node of a tree view, or the row of a list box or list view, with this text in the active window.</summary>
public sealed record DoubleClickAction(string Control, string Item) : ParityAction
{
    public override string Describe() => $"doubleClick:{Control}={Item}";
}
