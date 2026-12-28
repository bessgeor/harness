namespace Parity.Cases;

/// <summary>
/// Presses the primary mouse button once on a control of the active window: on the node with this text of a tree view, or
/// without an item on the middle of a picture.
/// </summary>
public sealed record PointerClickAction(string Control, string? Item = null) : ParityAction
{
    public override string Describe() => Item is null ? $"pointerClick:{Control}" : $"pointerClick:{Control}={Item}";
}
