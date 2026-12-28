namespace Parity.Cases;

/// <summary>Where a fixture file, which is XML, says the mode it was saved in.</summary>
/// <param name="Root">The name of the file's root element.</param>
/// <param name="Element">The name of the element directly below it that says the mode.</param>
/// <param name="Modes">The mode each text of that element stands for.</param>
public sealed record SavedMode(string Root, string Element, IReadOnlyDictionary<string, string> Modes);
