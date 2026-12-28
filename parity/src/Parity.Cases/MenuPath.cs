namespace Parity.Cases;

/// <summary>
/// The way to an item of a menu: the texts of the items on the way and of the item itself, without accelerator ampersands,
/// joined by " > ".
/// </summary>
public static class MenuPath
{
    public const string Separator = " > ";

    public static IReadOnlyList<string> Parts(string path) => path.Split(Separator);
}
