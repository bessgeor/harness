using System.Text.Json;
using Parity.Capture.Cache;
using Parity.Capture.Run;
using Parity.Cases;

namespace Parity.Tests;

/// <summary>What <c>workflow/adapter.json</c> says of the app under test, as the workflow passes it to the runner.</summary>
internal static class AppUnderTest
{
    private static readonly JsonElement Adapter = Read();

    public static string FileName { get; } = Adapter.GetProperty("executable").GetString()!;

    public static OriginalApp Original { get; } = new(
        Path.Combine(RepositoryPaths.Project, Adapter.GetProperty("originalFolder").GetString()!, FileName),
        Adapter.GetProperty("originalSha256").GetString()!,
        Names(Adapter.GetProperty("supportFiles")));

    public static AppRegistryOptions Registry { get; } = new(
        Adapter.GetProperty("registryOptions").GetProperty("key").GetString()!,
        Names(Adapter.GetProperty("registryOptions").GetProperty("ignored")));

    /// <summary>Where a character file says its mode.</summary>
    public static SavedMode? SavedMode { get; } = Saved();

    /// <summary>The runner's options that say what the app is.</summary>
    public static IReadOnlyList<string> Options { get; } = OptionsFor(Original);

    /// <summary>The same options for another original.</summary>
    public static IReadOnlyList<string> OptionsFor(OriginalApp original) =>
    [
        "--canonical-exe", original.Executable,
        "--canonical-sha256", original.Sha256,
        "--support-files", string.Join(',', original.SupportFiles),
        "--app-registry-key", Registry.Key,
        "--app-registry-ignored", string.Join(',', Registry.NotOptions),
        .. SavedMode is null
            ? (IEnumerable<string>)[]
            :
            [
                "--saved-mode", $"{SavedMode.Root}/{SavedMode.Element}",
                "--saved-modes", string.Join(',', SavedMode.Modes.Select(mode => $"{mode.Key}={mode.Value}")),
            ],
    ];

    private static string[] Names(JsonElement list) => [.. list.EnumerateArray().Select(name => name.GetString()!)];

    private static SavedMode? Saved() =>
        Adapter.TryGetProperty("savedMode", out JsonElement saved)
            ? new SavedMode(
                saved.GetProperty("root").GetString()!,
                saved.GetProperty("element").GetString()!,
                saved.GetProperty("modes").EnumerateObject().ToDictionary(mode => mode.Name, mode => mode.Value.GetString()!))
            : null;

    private static JsonElement Read()
    {
        using JsonDocument document = JsonDocument.Parse(File.ReadAllText(Path.Combine(RepositoryPaths.Project, "workflow", "adapter.json")));
        return document.RootElement.Clone();
    }
}
