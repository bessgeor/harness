namespace Parity.Cases;

/// <summary>Opens the menus along a path of a menu strip or of a control's context menu and invokes the last item of the path.</summary>
public sealed record InvokeMenuAction(string Control, string Item) : ParityAction
{
    public override string Describe() => $"invokeMenu:{Control}={Item}";
}
