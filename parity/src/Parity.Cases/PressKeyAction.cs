namespace Parity.Cases;

/// <summary>
/// Presses one key on a control of the active window, which has the keyboard focus for it: <see cref="Delete"/> or
/// <see cref="Space"/> on a tree view, <see cref="Up"/>, <see cref="Down"/> or <see cref="Escape"/> on an edit box.
/// </summary>
public sealed record PressKeyAction(string Control, string Key) : ParityAction
{
    public const string Delete = "Delete";
    public const string Up = "Up";
    public const string Down = "Down";
    public const string Escape = "Escape";
    public const string Space = "Space";

    /// <summary>The only keys a case can press, by the names it states them with.</summary>
    public static IReadOnlyList<string> Names { get; } = [Delete, Up, Down, Escape, Space];

    public override string Describe() => $"pressKey:{Control}={Key}";
}
